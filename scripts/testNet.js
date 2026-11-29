// Prueba automática del multijugador en red (en Node, sin navegador).
// Uso: npm run test:net
//
// Arranca el servidor en un puerto de prueba, conecta dos clientes (A y B) con socket.io-client,
// los une a la sala (A es el anfitrión y empieza la partida) y comprueba, con OK o FALLO:
//   1. los dos reciben la bienvenida y las instantáneas;
//   2. los dos ven moverse la bola de A cuando A golpea;
//   3. la posición final de A coincide con una simulación local del mismo golpe (determinismo);
//   4. golpear con la bola en movimiento se ignora;
//   5. al desconectar A, su bola desaparece para B (pasado el tiempo de reconexión, que aquí es
//      de 300 ms).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { C2S, S2C } from '../shared/protocol.js';
import { PHYSICS_STEP } from '../shared/constants.js';

const PORT = 3199;
const RECONNECT_MS = 300; // tiempo de reconexión corto para la prueba 5
const SHOT_DIRECTION = { x: 0, z: -1 }; // hacia el norte
const SHOT_SPEED = 6.5; // en el hole01: salta el primer hueco y se para en la explanada (prompt 12)
const TOLERANCE = 0.0015; // la instantánea redondea a milímetros

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Espera a que condition() sea cierta (o hasta timeout ms). Devuelve si se cumplió
async function waitFor(condition, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
}

// --- Arrancar el servidor ---

const server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--reconexion', String(RECONNECT_MS), '--escala-tiempo', '0.2'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOutput = '';
server.stdout.on('data', (chunk) => (serverOutput += chunk));
server.stderr.on('data', (chunk) => (serverOutput += chunk));

function finish() {
  server.kill();
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} de ${results.length} comprobaciones OK\n`);
  process.exit(failed === 0 ? 0 : 1);
}

console.log();
if (!(await waitFor(() => serverOutput.includes('Servidor listo'), 20000))) {
  console.log('No se ha podido arrancar el servidor:\n', serverOutput);
  check('arrancar el servidor', false);
  finish();
}

// --- Clientes de prueba ---

function connectClient(name) {
  const socket = io(`http://localhost:${PORT}`, { transports: ['websocket'], forceNew: true, reconnection: false });
  const client = { name, socket, welcome: null, game: null, snapshots: [], events: [], players: [] };
  socket.on(S2C.WELCOME, (welcome) => {
    client.welcome = welcome;
    socket.emit(C2S.READY); // "ya he construido el hoyo"
  });
  socket.on(S2C.GAME, (game) => (client.game = game));
  socket.on(S2C.SNAPSHOT, (snapshot) => {
    client.snapshots.push(snapshot);
    if (client.snapshots.length > 3000) client.snapshots.shift();
  });
  socket.on(S2C.EVENT, (event) => client.events.push(event));
  socket.on(S2C.PLAYERS, (players) => (client.players = players));
  return client;
}

const ballOf = (snapshot, id) => snapshot.bolas.find((b) => b.id === id);
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// Unirse a la sala con nombre, color y una llave aleatoria; devuelve la respuesta del servidor
const join = (client, nombre, color) =>
  new Promise((resolve) => client.socket.emit(C2S.JOIN, { nombre, color, llave: `prueba-${nombre}-${Math.random()}` }, resolve));

const A = connectClient('A');
const B = connectClient('B');
await join(A, 'Ana', 'rojo');
await join(B, 'Bea', 'azul');
A.socket.emit(C2S.START); // A es la anfitriona: empieza la partida
await waitFor(() => A.welcome && B.welcome);
await waitFor(() => A.game?.estado === 'jugando', 8000); // tras la presentación del hoyo
await waitFor(() => A.snapshots.length > 5 && B.snapshots.length > 5);

// 1. Bienvenida e instantáneas
check(
  '1. Los dos clientes reciben bienvenida e instantáneas',
  Boolean(A.welcome && B.welcome && A.snapshots.length > 5 && B.snapshots.length > 5),
  `A: ${A.snapshots.length} instantáneas, B: ${B.snapshots.length}`,
);
if (!A.welcome || !B.welcome) finish();
const idA = A.welcome.you;
const startA = ballOf(A.snapshots.at(-1), idA).p;

// A golpea
A.socket.emit(C2S.SHOT, { dir: SHOT_DIRECTION, velocidad: SHOT_SPEED });
await waitFor(() => A.events.some((e) => e.type === 'golpe' && e.id === idA));
const shotEvent = A.events.find((e) => e.type === 'golpe' && e.id === idA);

// 4. (primera parte) Un segundo golpe con la bola en movimiento
await sleep(150);
A.socket.emit(C2S.SHOT, { dir: SHOT_DIRECTION, velocidad: SHOT_SPEED });

// Esperamos a que la bola de A vuelva a estar parada
const stoppedAfterShot = (snapshot) => snapshot.tick > shotEvent.tick + 10 && ballOf(snapshot, idA)?.parada;
await waitFor(() => A.snapshots.some(stoppedAfterShot), 20000);
await sleep(200);
const finalSnapshot = A.snapshots.find(stoppedAfterShot);

// 2. Los dos ven moverse la bola de A
const maxMove = (client) => Math.max(...client.snapshots.map((s) => (ballOf(s, idA) ? distance(ballOf(s, idA).p, startA) : 0)));
const moveA = maxMove(A);
const moveB = maxMove(B);
check('2. Los dos ven moverse la bola de A', moveA > 1 && moveB > 1, `A la ve moverse ${moveA.toFixed(2)} m, B ${moveB.toFixed(2)} m`);
const span = (B.snapshots.at(-1).t - B.snapshots[0].t) / 1000;
console.log(`       (B ha recibido ${((B.snapshots.length - 1) / span).toFixed(1)} instantáneas por segundo)`);

// 3. Determinismo: repetimos exactamente lo mismo en local, paso a paso
await RAPIER.init();
const holeData = getHole(A.welcome.holeId);
const course = buildCourse(holeData);
const physics = createPhysics(RAPIER, course);
const rules = createHoleRules(physics, course, holeData);
const stepTo = (tick) => {
  while (physics.stepCount < tick) rules.step(PHYSICS_STEP); // un paso fijo cada vez
};
stepTo(A.welcome.tick);
rules.addPlayer(idA);
stepTo(B.welcome.tick);
rules.addPlayer(B.welcome.you);
stepTo(shotEvent.tick);
rules.hit(idA, SHOT_DIRECTION, SHOT_SPEED);
const limit = physics.stepCount + 20 * 120;
do rules.step(PHYSICS_STEP);
while (!physics.getBallState(idA).stopped && physics.stepCount < limit);
const local = physics.getBallState(idA).position;
const remote = finalSnapshot ? ballOf(finalSnapshot, idA).p : null;
const gap = remote ? distance(remote, [local.x, local.y, local.z]) : Infinity;
check(
  '3. Posición final de A: servidor = simulación local',
  gap <= TOLERANCE,
  remote
    ? `servidor (${remote.map((v) => v.toFixed(3)).join(', ')}), local (${[local.x, local.y, local.z].map((v) => v.toFixed(3)).join(', ')})`
    : 'la bola de A no se ha parado',
);
physics.dispose();

// 4. El segundo golpe (con la bola moviéndose) se ha ignorado
const shotsA = A.events.filter((e) => e.type === 'golpe' && e.id === idA).length;
const strokesA = A.players.find((p) => p.id === idA)?.strokes;
check('4. Golpear con la bola en movimiento se ignora', shotsA === 1 && strokesA === 1, `eventos de golpe: ${shotsA}, golpes: ${strokesA}`);

// 5. Al desconectar A, su bola desaparece para B
A.socket.disconnect();
const disconnectedAt = Date.now();
await sleep(RECONNECT_MS + 900);
const recent = B.snapshots.slice(-5);
const gone = recent.length > 0 && recent.every((s) => !ballOf(s, idA)) && !B.players.some((p) => p.id === idA);
check('5. Al desconectar A, su bola desaparece para B', gone, `${Date.now() - disconnectedAt} ms después`);

B.socket.disconnect();
finish();
