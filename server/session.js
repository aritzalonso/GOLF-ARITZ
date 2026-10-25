// Sesión de juego: el hoyo que se está jugando ahora mismo, con su física y sus reglas.
// Por ahora todos los conectados juegan el mismo hoyo a la vez (la sala y la sucesión de hoyos
// llegan en los prompts 8 y 9).
//
// - Al conectarse alguien: se añade su bola en la salida y se le envía la "bienvenida".
// - Bucle: unas SERVER_LOOP_RATE veces por segundo se mide el tiempo REAL transcurrido y se le
//   pasa a las reglas (la física ya convierte ese tiempo en pasos fijos de 1/120 s).
// - Instantáneas: unas SNAPSHOT_RATE por segundo, a todos, sin garantía de entrega ("volatile").
// - Eventos de las reglas (golpe, fuera, embocada…): a todos, con garantía de entrega.
// - Todo lo que pide un cliente se valida; si no es válido, se ignora.

import { performance } from 'node:perf_hooks';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { PHYSICS_PARAM_NAMES } from '../shared/physics/params.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { C2S, S2C } from '../shared/protocol.js';
import { SNAPSHOT_RATE, SERVER_LOOP_RATE } from '../shared/constants.js';
import { buildSnapshot } from './snapshot.js';

const MAX_LOOP_DT = 0.25; // si el servidor se queda parado, no intentamos recuperar más de esto

export function createSession({ RAPIER, io, holeId, devMode, log = console.log }) {
  const holeData = getHole(holeId);
  if (!holeData) throw new Error(`No existe el hoyo "${holeId}"`);
  const course = buildCourse(holeData);
  const physics = createPhysics(RAPIER, course);
  const rules = createHoleRules(physics, course, holeData);
  const numbers = new Map(); // id → número de jugador ("Jugador 1", "Jugador 2"…)

  // --- Jugadores ---

  function nextFreeNumber() {
    const used = new Set(numbers.values());
    let n = 1;
    while (used.has(n)) n++;
    return n;
  }

  function playersState() {
    return rules.getPlayers().map((p) => ({
      id: p.id,
      number: numbers.get(p.id),
      strokes: p.strokes,
      maxStrokes: p.maxStrokes,
      status: p.status,
      respawning: p.respawning,
    }));
  }

  const broadcastPlayers = () => io.emit(S2C.PLAYERS, playersState());
  const snapshot = () => buildSnapshot(physics, rules, performance.now());

  // Envía a todos los eventos pendientes de las reglas, marcados con el paso de física actual
  function flushEvents() {
    const events = rules.drainEvents();
    if (events.length === 0) return;
    for (const event of events) io.emit(S2C.EVENT, { ...event, tick: physics.stepCount });
    broadcastPlayers(); // los golpes, estados… han podido cambiar
  }

  // --- Validación de lo que mandan los clientes ---

  const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

  function isValidShot(data) {
    const dir = data?.dir;
    const speed = data?.velocidad;
    return (
      isNumber(dir?.x) &&
      isNumber(dir?.z) &&
      Math.hypot(dir.x, dir.z) > 1e-6 &&
      isNumber(speed) &&
      speed >= 0 &&
      speed <= physics.params.MAX_SHOT_SPEED + 1e-9
    );
  }

  const isValidPosition = (p) => [p?.x, p?.y, p?.z].every((v) => isNumber(v) && Math.abs(v) < 1000);

  // --- Conexiones ---

  function onConnection(socket) {
    const id = socket.id;
    numbers.set(id, nextFreeNumber());
    rules.addPlayer(id);
    log(`Jugador ${numbers.get(id)} conectado (${socket.handshake.address}). Ahora hay ${numbers.size}.`);

    socket.emit(S2C.WELCOME, {
      you: id,
      holeId,
      config: { ...rules.config },
      players: playersState(),
      snapshot: snapshot(),
      tick: physics.stepCount,
      devParams: devMode ? { ...physics.params } : null,
    });
    socket.broadcast.emit(S2C.PLAYERS, playersState());

    socket.on(C2S.SHOT, (data) => {
      if (!isValidShot(data)) return;
      rules.hit(id, data.dir, data.velocidad);
      flushEvents(); // así el evento 'golpe' lleva el paso exacto en que se golpeó
    });

    socket.on(C2S.RESET, () => {
      rules.resetBall(id);
      flushEvents();
    });

    socket.on(C2S.REPLAY_HOLE, () => {
      if (rules.restartPlayer(id)) broadcastPlayers();
    });

    // Reloj compartido: el cliente pregunta y el servidor contesta con su hora
    socket.on(C2S.PING, (_data, reply) => {
      if (typeof reply === 'function') reply(performance.now());
    });

    // Herramientas de depuración: solo en desarrollo
    if (devMode) {
      socket.on(C2S.DEBUG_PLACE, (position) => {
        if (isValidPosition(position)) physics.placeBall(id, position);
      });
      socket.on(C2S.DEBUG_PHYSICS, (data) => {
        if (!PHYSICS_PARAM_NAMES.includes(data?.name) || !isNumber(data?.value)) return;
        physics.params[data.name] = data.value;
        physics.applyParams();
      });
      socket.on(C2S.DEBUG_RULES, (data) => {
        if (Number.isInteger(data?.maxStrokes) && data.maxStrokes >= 1 && data.maxStrokes <= 99) {
          rules.config.maxStrokes = data.maxStrokes;
        }
        if (typeof data?.resetPenalty === 'boolean') rules.config.resetPenalty = data.resetPenalty;
        broadcastPlayers();
      });
    }

    socket.on('disconnect', () => {
      log(`Jugador ${numbers.get(id)} desconectado.`);
      rules.removePlayer(id);
      numbers.delete(id);
      broadcastPlayers();
    });
  }

  // --- Bucle de juego ---

  let last = performance.now();
  let snapshotTimer = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    // Tiempo REAL transcurrido: el intervalo nunca es exacto (y en Windows menos)
    const dt = Math.min((now - last) / 1000, MAX_LOOP_DT);
    last = now;

    rules.step(dt);
    flushEvents();

    snapshotTimer += dt;
    if (snapshotTimer >= 1 / SNAPSHOT_RATE) {
      snapshotTimer %= 1 / SNAPSHOT_RATE;
      if (numbers.size > 0) io.volatile.emit(S2C.SNAPSHOT, snapshot());
    }
  }, 1000 / SERVER_LOOP_RATE);

  return {
    onConnection,
    close() {
      clearInterval(loop);
      physics.dispose();
    },
  };
}
