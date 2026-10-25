// Reglas de un hoyo. Envuelven la física y llevan la cuenta de cada jugador.
// Igual que la física, no dependen ni del navegador ni de Node: ahora las usa el cliente y en
// el prompt 6 las usará el servidor sin reescribirlas.
//
// Uso:
//   const rules = createHoleRules(physics, course, holeData, { maxStrokes: 15, resetPenalty: false });
//   rules.addPlayer(id) / removePlayer(id)
//   rules.hit(id, { x, z }, velocidad)   // true si se ha golpeado
//   rules.resetBall(id)                  // tecla R: vuelve al sitio del último golpe
//   const alpha = rules.step(dt)         // avanza física + reglas (alpha sirve para interpolar)
//   rules.getPlayers()                   // [{ id, strokes, status, respawning, … }]
//   rules.drainEvents()                  // [{ type, id, … }] (ver abajo)
//   rules.restartPlayer(id)              // ese jugador a la salida, con 0 golpes
//   rules.restartHole()                  // todos a la salida, con 0 golpes
//
// Estados del jugador: 'jugando' | 'embocado' | 'maximo'
// Eventos:
//   { type: 'golpe', id, strokes }
//   { type: 'fuera', id, reason, penalty }   reason: 'caida' | 'pared' | 'atascada' | 'agua' | etiqueta
//   { type: 'reaparecida', id, cause, penalty }   cause: 'fuera' | 'reinicio'
//   { type: 'embocada', id, strokes, par, term }
//   { type: 'maximo', id, strokes }
//   { type: 'obstaculo', tipo, obstaculo, id, accion, position, t }  (un obstáculo ha actuado)

import {
  DEFAULT_MAX_STROKES,
  MAX_ROLL_TIME,
  REAPPEAR_DELAY,
  RESET_COOLDOWN,
  OUT_OF_BOUNDS_SURFACES,
} from '../constants.js';
import { scoreTerm } from './scoreTerms.js';

const copy = (v) => ({ x: v.x, y: v.y, z: v.z });

export function createHoleRules(physics, course, holeData, config = {}) {
  // Objeto modificable: el panel de ajustes puede cambiarlo en vivo
  const settings = { maxStrokes: DEFAULT_MAX_STROKES, resetPenalty: false, ...config };
  const players = new Map();
  const events = [];
  let time = 0; // reloj de las reglas (segundos), para los temporizadores

  function newPlayer(id) {
    return {
      id,
      strokes: 0,
      status: 'jugando',
      lastShotPosition: copy(course.spawn),
      // Si el último golpe fue desde un obstáculo móvil (una plataforma), el punto de ese
      // obstáculo: al reiniciar o reaparecer, la bola vuelve ahí, esté donde esté ahora
      lastShotAnchor: null,
      respawning: false,
      respawnAt: 0,
      movingTime: 0,
      lastResetTime: -Infinity,
    };
  }

  function addPlayer(id) {
    physics.addBall(id, course.spawn);
    players.set(id, newPlayer(id));
  }

  function removePlayer(id) {
    physics.removeBall(id);
    players.delete(id);
  }

  function hit(id, direction, speed) {
    const player = players.get(id);
    if (!player || player.status !== 'jugando' || player.respawning) return false;
    const ball = physics.getBallState(id);
    if (!ball || !ball.stopped) return false;

    const position = copy(ball.position);
    const anchor = physics.anchorOf(id); // antes de golpear: todavía está apoyada
    if (!physics.hit(id, direction, speed)) return false;
    player.lastShotPosition = position;
    player.lastShotAnchor = anchor;
    player.strokes++;
    player.movingTime = 0;
    events.push({ type: 'golpe', id, strokes: player.strokes });
    return true;
  }

  // R: devuelve la bola al sitio del último golpe, aunque se esté moviendo (como en Golf It!)
  function resetBall(id) {
    const player = players.get(id);
    if (!player || player.status !== 'jugando' || player.respawning) return false;
    if (time - player.lastResetTime < RESET_COOLDOWN) return false;

    player.lastResetTime = time;
    physics.placeBall(id, shotPosition(player));
    player.movingTime = 0;
    const penalty = settings.resetPenalty;
    if (penalty) player.strokes++;
    events.push({ type: 'reaparecida', id, cause: 'reinicio', penalty });
    return true;
  }

  // Sitio del último golpe AHORA: si estaba anclado a un obstáculo móvil, donde esté ese punto
  // del obstáculo en este momento (un pelo más arriba, para no aparecer metida en él)
  function shotPosition(player) {
    const moving = player.lastShotAnchor && physics.anchorToWorld(player.lastShotAnchor);
    return moving ? { x: moving.x, y: moving.y + 0.003, z: moving.z } : player.lastShotPosition;
  }

  // Fuera de límites: la bola desaparece y reaparecerá en el sitio del último golpe
  function goOut(player, reason) {
    physics.removeBall(player.id);
    player.respawning = true;
    player.respawnAt = time + REAPPEAR_DELAY;
    player.movingTime = 0;
    const penalty = settings.resetPenalty;
    if (penalty) player.strokes++;
    events.push({ type: 'fuera', id: player.id, reason, penalty });
  }

  function step(dt) {
    time += dt;
    const alpha = physics.step(dt);

    // 1. Lo que ha pasado en la física
    for (const event of physics.drainEvents()) {
      // Un obstáculo ha actuado (o salpicadura en el agua): se reenvía tal cual a los clientes
      if (event.type === 'obstaculo') {
        events.push(event);
        continue;
      }
      const player = players.get(event.id);
      if (!player || player.status !== 'jugando' || player.respawning) continue;

      if (event.type === 'embocada') {
        player.status = 'embocado';
        events.push({
          type: 'embocada',
          id: player.id,
          strokes: player.strokes,
          par: holeData.par,
          term: scoreTerm(player.strokes, holeData.par),
        });
      } else if (event.type === 'hundida') {
        goOut(player, 'agua'); // se ha hundido en el agua ("¡Al agua!")
      } else if (event.type === 'parada' && physics.getBallState(player.id)?.surface === 'pared') {
        goOut(player, 'pared'); // se ha quedado parada encima de una pared
      }
    }

    // 2. Revisión de cada jugador
    for (const player of players.values()) {
      if (player.respawning) {
        if (time >= player.respawnAt) {
          physics.addBall(player.id, shotPosition(player)); // nace parada
          player.respawning = false;
          events.push({ type: 'reaparecida', id: player.id, cause: 'fuera', penalty: settings.resetPenalty });
        }
        continue;
      }
      if (player.status !== 'jugando') continue;
      const ball = physics.getBallState(player.id);
      if (!ball) continue;

      if (ball.position.y < course.killY) {
        goOut(player, 'caida');
        continue;
      }
      // Toca (o tiene justo debajo) una superficie de fuera de límites: terreno, agua…
      const outTag = [...ball.contacts, ball.surface].find((tag) => OUT_OF_BOUNDS_SURFACES.includes(tag));
      if (outTag) {
        goOut(player, outTag);
        continue;
      }
      player.movingTime = ball.stopped ? 0 : player.movingTime + dt;
      if (player.movingTime > MAX_ROLL_TIME) {
        goOut(player, 'atascada');
        continue;
      }
      // Golpes máximos: cuando la bola se para sin haber embocado
      if (ball.stopped && player.strokes >= settings.maxStrokes) {
        player.status = 'maximo';
        events.push({ type: 'maximo', id: player.id, strokes: player.strokes });
      }
    }

    return alpha;
  }

  // Un jugador vuelve a la salida con 0 golpes (los demás siguen como estaban)
  function restartPlayer(id) {
    if (!players.has(id)) return false;
    if (physics.getBallState(id)) physics.placeBall(id, course.spawn);
    else physics.addBall(id, course.spawn);
    players.set(id, newPlayer(id));
    return true;
  }

  // Todos a la salida, con 0 golpes
  function restartHole() {
    for (const id of players.keys()) restartPlayer(id);
  }

  function getPlayers() {
    return [...players.values()].map((p) => ({
      id: p.id,
      strokes: p.strokes,
      maxStrokes: settings.maxStrokes,
      status: p.status,
      respawning: p.respawning,
      lastShotPosition: copy(shotPosition(p)),
    }));
  }

  return {
    config: settings,
    addPlayer,
    removePlayer,
    hit,
    resetBall,
    step,
    restartPlayer,
    restartHole,
    getPlayers,
    drainEvents: () => events.splice(0),
  };
}
