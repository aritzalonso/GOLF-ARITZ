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
// - En desarrollo se puede cambiar de hoyo (por ejemplo al laboratorio, 'lab'): se rehacen el
//   recorrido, la física y las reglas, y todos reciben una nueva bienvenida.

import { performance } from 'node:perf_hooks';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { PHYSICS_PARAM_NAMES, SURFACE_FIELDS } from '../shared/physics/params.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { C2S, S2C } from '../shared/protocol.js';
import { SNAPSHOT_RATE, SERVER_LOOP_RATE } from '../shared/constants.js';
import { buildSnapshot } from './snapshot.js';

const MAX_LOOP_DT = 0.25; // si el servidor se queda parado, no intentamos recuperar más de esto

export function createSession({ RAPIER, io, holeId: firstHoleId, devMode, log = console.log }) {
  const sockets = new Map(); // id → socket de los conectados
  const numbers = new Map(); // id → número de jugador ("Jugador 1", "Jugador 2"…)
  const pendingStats = new Set(); // ids con un golpe o caída en marcha (laboratorio, desarrollo)
  let hole = null; // { holeId, course, physics, rules }

  // --- Hoyo ---

  // Crea recorrido, física y reglas del hoyo y mete a todos los conectados en la salida.
  // Mantiene los ajustes de reglas y de física (los del panel F1) del hoyo anterior.
  function loadHole(holeId) {
    const holeData = getHole(holeId);
    if (!holeData) throw new Error(`No existe el hoyo "${holeId}"`);
    const course = buildCourse(holeData);
    const physics = createPhysics(RAPIER, course);
    const rules = createHoleRules(physics, course, holeData);
    if (hole) {
      Object.assign(physics.params, structuredClone(hole.physics.params));
      physics.applyParams();
      Object.assign(rules.config, hole.rules.config);
      hole.physics.dispose();
    }
    hole = { holeId, course, physics, rules };
    pendingStats.clear();
    for (const id of sockets.keys()) rules.addPlayer(id);
  }

  // --- Jugadores ---

  function nextFreeNumber() {
    const used = new Set(numbers.values());
    let n = 1;
    while (used.has(n)) n++;
    return n;
  }

  function playersState() {
    return hole.rules.getPlayers().map((p) => ({
      id: p.id,
      number: numbers.get(p.id),
      strokes: p.strokes,
      maxStrokes: p.maxStrokes,
      status: p.status,
      respawning: p.respawning,
    }));
  }

  const broadcastPlayers = () => io.emit(S2C.PLAYERS, playersState());
  const snapshot = () => buildSnapshot(hole.physics, hole.rules, performance.now());

  function sendWelcome(socket) {
    socket.emit(S2C.WELCOME, {
      you: socket.id,
      holeId: hole.holeId,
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
    for (const event of events) io.emit(S2C.EVENT, { ...event, tick: hole.physics.stepCount });
    broadcastPlayers(); // los golpes, estados… han podido cambiar
  }

  // Desarrollo: cuando acaba un golpe (o una caída), su dueño recibe las medidas
  function flushShotStats() {
    for (const id of pendingStats) {
      const stats = hole.physics.getShotStats(id);
      if (!stats?.end) continue;
      sockets.get(id)?.emit(S2C.DEBUG_SHOT_STATS, stats);
      pendingStats.delete(id);
    }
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
      speed <= hole.physics.params.MAX_SHOT_SPEED + 1e-9
    );
  }

  const isValidPosition = (p) => [p?.x, p?.y, p?.z].every((v) => isNumber(v) && Math.abs(v) < 1000);

  // Cambio de un parámetro de física desde el panel: { name, value } o { surface, field, value }
  function setPhysicsParam(data) {
    if (!isNumber(data?.value)) return;
    const params = hole.physics.params;
    if (PHYSICS_PARAM_NAMES.includes(data.name)) params[data.name] = data.value;
    else if (params.SURFACES[data?.surface] && SURFACE_FIELDS.includes(data.field)) params.SURFACES[data.surface][data.field] = data.value;
    else return;
    hole.physics.applyParams();
  }

  // --- Conexiones ---

  function onConnection(socket) {
    const id = socket.id;
    sockets.set(id, socket);
    numbers.set(id, nextFreeNumber());
    hole.rules.addPlayer(id);
    log(`Jugador ${numbers.get(id)} conectado (${socket.handshake.address}). Ahora hay ${numbers.size}.`);

    sendWelcome(socket);
    socket.broadcast.emit(S2C.PLAYERS, playersState());

    socket.on(C2S.SHOT, (data) => {
      if (!isValidShot(data)) return;
      if (hole.rules.hit(id, data.dir, data.velocidad)) pendingStats.add(id);
      flushEvents(); // así el evento 'golpe' lleva el paso exacto en que se golpeó
    });

    socket.on(C2S.RESET, () => {
      hole.rules.resetBall(id);
      flushEvents();
    });

    socket.on(C2S.REPLAY_HOLE, () => {
      if (hole.rules.restartPlayer(id)) broadcastPlayers();
    });

    // Reloj compartido: el cliente pregunta y el servidor contesta con su hora
    socket.on(C2S.PING, (_data, reply) => {
      if (typeof reply === 'function') reply(performance.now());
    });

    // Herramientas de depuración: solo en desarrollo
    if (devMode) {
      socket.on(C2S.DEBUG_PLACE, (position) => {
        if (isValidPosition(position)) hole.physics.placeBall(id, position);
      });
      socket.on(C2S.DEBUG_DROP, (position) => {
        if (isValidPosition(position) && hole.physics.dropBall(id, position)) pendingStats.add(id);
      });
      socket.on(C2S.DEBUG_PHYSICS, setPhysicsParam);
      socket.on(C2S.DEBUG_RULES, (data) => {
        const config = hole.rules.config;
        if (Number.isInteger(data?.maxStrokes) && data.maxStrokes >= 1 && data.maxStrokes <= 99) {
          config.maxStrokes = data.maxStrokes;
        }
        if (typeof data?.resetPenalty === 'boolean') config.resetPenalty = data.resetPenalty;
        broadcastPlayers();
      });
      socket.on(C2S.DEBUG_LOAD_HOLE, (data) => {
        if (!getHole(data?.holeId)) return;
        log(`Cambio de hoyo: "${data.holeId}" (pedido por el jugador ${numbers.get(id)}).`);
        loadHole(data.holeId);
        for (const other of sockets.values()) sendWelcome(other);
      });
    }

    socket.on('disconnect', () => {
      log(`Jugador ${numbers.get(id)} desconectado.`);
      hole.rules.removePlayer(id);
      sockets.delete(id);
      numbers.delete(id);
      pendingStats.delete(id);
      broadcastPlayers();
    });
  }

  // --- Bucle de juego ---

  loadHole(firstHoleId);
  let last = performance.now();
  let snapshotTimer = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    // Tiempo REAL transcurrido: el intervalo nunca es exacto (y en Windows menos)
    const dt = Math.min((now - last) / 1000, MAX_LOOP_DT);
    last = now;

    hole.rules.step(dt);
    flushEvents();
    if (devMode) flushShotStats();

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
      hole.physics.dispose();
    },
  };
}
