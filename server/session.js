// Sesión de juego: el hoyo que se está jugando ahora mismo, con su física y sus reglas.
// No sabe nada de sockets ni de la sala: game.js le dice qué jugadores (por id) juegan, y room.js
// le da las funciones para enviar mensajes.
//
// - start(holeId, ids, config): carga el hoyo y pone a esos jugadores en la salida.
// - Bucle: unas SERVER_LOOP_RATE veces por segundo se mide el tiempo REAL transcurrido y se le
//   pasa a las reglas (la física ya convierte ese tiempo en pasos fijos de 1/120 s).
// - Instantáneas: unas SNAPSHOT_RATE por segundo, a todos, sin garantía de entrega ("volatile").
// - Eventos de las reglas (golpe, fuera, embocada…): a todos, con garantía de entrega.
// - Todo lo que pide un cliente se valida; si no es válido, se ignora.

import { performance } from 'node:perf_hooks';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { PHYSICS_PARAM_NAMES, SURFACE_FIELDS } from '../shared/physics/params.js';
import { applyBouncePreset } from '../shared/physics/bouncePresets.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { S2C } from '../shared/protocol.js';
import { SNAPSHOT_RATE, SERVER_LOOP_RATE } from '../shared/constants.js';
import { buildSnapshot } from './snapshot.js';

const MAX_LOOP_DT = 0.25; // si el servidor se queda parado, no intentamos recuperar más de esto

// emit(tipo, datos): a todos los jugadores; emitVolatile: igual, sin garantía de entrega;
// sendTo(id, tipo, datos): a un jugador
export function createSession({ RAPIER, devMode, log = console.log, emit: emitAll, emitVolatile: emitVolatileAll, sendTo, sendToVolatile = sendTo }) {
  // Prompt 26a: normalmente todo va a todos los jugadores; al probar un hoyo en el editor, solo a quien lo prueba
  let audience = null; // null = todos; si no, la lista de ids
  const emit = (type, data) => (audience ? audience.forEach((id) => sendTo(id, type, data)) : emitAll(type, data));
  const emitVolatile = (type, data) => (audience ? audience.forEach((id) => sendToVolatile(id, type, data)) : emitVolatileAll(type, data));
  // Prompt 26a: el editor se entera de los golpes (con el tiempo exacto del hoyo), las caídas con R y los eventos
  let listener = null; // { shot(id, { dir, velocidad, en }), reset(id), event(event) }
  const pendingStats = new Set(); // ids con un golpe o caída en marcha (laboratorio, desarrollo)
  let hole = null; // { holeId, course, physics, rules }
  let devParams = null; // ajustes de física del panel F1 (desarrollo): se conservan entre hoyos

  // --- Hoyo ---

  // Carga el hoyo y mete a los jugadores en la salida (en ese orden).
  // config: { maxStrokes, resetPenalty, removeFinished } (ver holeRules.js) y ballCollision (prompt 20)
  function start(holeId, ids, config) {
    const holeData = getHole(holeId);
    if (!holeData) throw new Error(`No existe el hoyo "${holeId}"`);
    stop();
    const course = buildCourse(holeData);
    const physics = createPhysics(RAPIER, course);
    if (devParams) {
      Object.assign(physics.params, structuredClone(devParams));
      physics.applyParams();
    }
    physics.setBallCollision(config?.ballCollision ?? false); // colisión entre bolas (ajuste de la sala)
    const rules = createHoleRules(physics, course, holeData, config);
    hole = { holeId, course, physics, rules };
    for (const id of ids) rules.addPlayer(id);
    log(`Hoyo "${holeId}" con ${ids.length} jugador(es).`);
  }

  function stop() {
    if (!hole) return;
    hole.physics.dispose();
    hole = null;
    pendingStats.clear();
  }

  // --- Jugadores ---

  const hasPlayer = (id) => Boolean(hole?.rules.getPlayers().some((p) => p.id === id));
  // Datos del jugador en el hoyo ({ strokes, status, … }) o null si no juega este hoyo
  const player = (id) => hole?.rules.getPlayers().find((p) => p.id === id) ?? null;

  function addPlayer(id) {
    if (!hole || hasPlayer(id)) return;
    hole.rules.addPlayer(id);
    broadcastPlayers();
  }

  function removePlayer(id) {
    if (!hasPlayer(id)) return;
    hole.rules.removePlayer(id);
    pendingStats.delete(id);
    broadcastPlayers();
  }

  function playersState() {
    return hole.rules.getPlayers().map((p) => ({
      id: p.id,
      strokes: p.strokes,
      maxStrokes: p.maxStrokes,
      status: p.status,
      respawning: p.respawning,
    }));
  }

  const broadcastPlayers = () => hole && emit(S2C.PLAYERS, playersState());
  const snapshot = () => buildSnapshot(hole.physics, hole.rules, performance.now());

  function sendWelcome(id) {
    if (!hole) return;
    sendTo(id, S2C.WELCOME, {
      you: id,
      holeId: hole.holeId,
      holeData: hole.holeId.startsWith('propio-') ? getHole(hole.holeId) : undefined, // los propios no vienen en el paquete
      config: { ...hole.rules.config },
      players: playersState(),
      snapshot: snapshot(),
      tick: hole.physics.stepCount,
      devParams: devMode ? structuredClone(hole.physics.params) : null,
    });
  }

  // Envía a todos los eventos pendientes de las reglas, marcados con el paso de física actual
  function flushEvents() {
    const events = hole.rules.drainEvents();
    if (events.length === 0) return;
    for (const event of events) {
      emit(S2C.EVENT, { ...event, tick: hole.physics.stepCount });
      listener?.event?.(event);
    }
    broadcastPlayers(); // los golpes, estados… han podido cambiar
  }

  // Desarrollo: cuando acaba un golpe (o una caída), su dueño recibe las medidas
  function flushShotStats() {
    for (const id of pendingStats) {
      const stats = hole.physics.getShotStats(id);
      if (!stats?.end) continue;
      sendTo(id, S2C.DEBUG_SHOT_STATS, stats);
      pendingStats.delete(id);
    }
  }

  // --- Lo que piden los jugadores (todo se valida) ---

  const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
  const isValidPosition = (p) => [p?.x, p?.y, p?.z].every((v) => isNumber(v) && Math.abs(v) < 1000);

  function isValidShot(data) {
    const dir = data?.dir;
    const speed = data?.velocidad;
    return (
      isNumber(dir?.x) &&
      isNumber(dir?.z) &&
      Math.hypot(dir.x, dir.z) > 1e-6 &&
      isNumber(speed) &&
      speed >= 0 &&
      speed <= hole.physics.params.MAX_SHOT_SPEED + 1e-9
    );
  }

  function shot(id, data) {
    if (!hasPlayer(id) || !isValidShot(data)) return;
    const en = hole.physics.time; // instante exacto del hoyo en que se golpea (para repetir el golpe igual)
    if (hole.rules.hit(id, data.dir, data.velocidad)) {
      pendingStats.add(id);
      listener?.shot?.(id, { dir: { x: data.dir.x, z: data.dir.z }, velocidad: data.velocidad, en });
    }
    flushEvents(); // así el evento 'golpe' lleva el paso exacto en que se golpeó
  }

  function reset(id) {
    if (!hasPlayer(id)) return;
    hole.rules.resetBall(id);
    listener?.reset?.(id);
    flushEvents();
  }

  // Se acabó el tiempo para este jugador (máximo + 2)
  function forceTimeout(id) {
    if (!hasPlayer(id)) return;
    hole.rules.forceTimeout(id);
    flushEvents();
  }

  // Herramientas de depuración (room.js solo las llama en desarrollo)
  const debug = {
    place(id, position) {
      if (hasPlayer(id) && isValidPosition(position)) hole.physics.placeBall(id, position);
    },
    drop(id, position) {
      if (hasPlayer(id) && isValidPosition(position) && hole.physics.dropBall(id, position)) pendingStats.add(id);
    },
    // { name, value } o { surface, field, value }
    physics(data) {
      if (!hole || !isNumber(data?.value)) return;
      const params = hole.physics.params;
      if (PHYSICS_PARAM_NAMES.includes(data.name)) params[data.name] = data.value;
      else if (typeof data.surface === 'string' && Object.hasOwn(params.SURFACES, data.surface) && SURFACE_FIELDS.includes(data.field)) params.SURFACES[data.surface][data.field] = data.value;
      else return;
      hole.physics.applyParams();
      devParams = structuredClone(params);
    },
    // Prompt 20b: preset de rebote para todos, al momento (y se conserva al cambiar de hoyo)
    bouncePreset(name) {
      if (!hole || !applyBouncePreset(hole.physics.params, name)) return false;
      hole.physics.applyParams();
      devParams = structuredClone(hole.physics.params);
      emit(S2C.DEBUG_PARAMS, devParams);
      return true;
    },
    // Parámetros de la física en juego (para medir la tabla del rebote)
    params: () => structuredClone(hole?.physics.params ?? null),
    rules(data) {
      if (!hole) return;
      const config = hole.rules.config;
      if (Number.isInteger(data?.maxStrokes) && data.maxStrokes >= 1 && data.maxStrokes <= 99) config.maxStrokes = data.maxStrokes;
      if (typeof data?.resetPenalty === 'boolean') config.resetPenalty = data.resetPenalty;
      broadcastPlayers();
    },
  };

  // --- Bucle de juego ---

  let last = performance.now();
  let snapshotTimer = 0;
  let lastLoopError = -Infinity;
  const loop = setInterval(() => {
    const now = performance.now();
    // Tiempo REAL transcurrido: el intervalo nunca es exacto (y en Windows menos)
    const dt = Math.min((now - last) / 1000, MAX_LOOP_DT);
    last = now;
    if (!hole) return;

    // Robustez (prompt 24): si un paso falla, se apunta (como mucho una vez cada 5 s) y se sigue con el siguiente
    try {
      hole.rules.step(dt);
      flushEvents();
      if (devMode) flushShotStats();

      snapshotTimer += dt;
      if (snapshotTimer >= 1 / SNAPSHOT_RATE) {
        snapshotTimer %= 1 / SNAPSHOT_RATE;
        emitVolatile(S2C.SNAPSHOT, snapshot());
      }
    } catch (error) {
      if (now - lastLoopError > 5000) {
        log(`[error] Fallo en el bucle del hoyo (se sigue): ${error?.stack ?? error}`);
        lastLoopError = now;
      }
    }
  }, 1000 / SERVER_LOOP_RATE);

  return {
    start,
    stop,
    addPlayer,
    removePlayer,
    hasPlayer,
    player,
    status: (id) => player(id)?.status ?? null,
    forceTimeout,
    sendWelcome,
    shot,
    reset,
    debug,
    setAudience(ids) {
      audience = Array.isArray(ids) ? [...ids] : null;
    },
    setListener(next) {
      listener = next ?? null;
    },
    get active() {
      return Boolean(hole);
    },
    get holeId() {
      return hole?.holeId ?? null;
    },
    close() {
      clearInterval(loop);
      stop();
    },
  };
}
