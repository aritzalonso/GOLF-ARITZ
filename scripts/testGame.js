// Pruebas de la partida completa (en Node, sin navegador). Uso: npm run test:game
//
// Cada prueba arranca su propio servidor con los tiempos muy cortos (--escala-tiempo 0.02: un
// hoyo de 3 min dura 3,6 s) y clientes falsos que se unen, avisan 'listo' y juegan.
// Para embocar sin apuntar: un golpe flojito y luego dejar caer la bola en la copa (debug:soltar).
// Comprueba, con OK o FALLO:
//   1. todos embocan → resultados → siguiente hoyo → … → final;
//   2. se acaba el tiempo → quien no ha embocado tiene golpes máximos + 2 (estado 'tiempo');
//   3. golpes máximos → 'maximo' y el hoyo sigue para los demás;
//   4. desconexión y vuelta antes del final → mantiene sus golpes; sin volver → máximo + 2;
//   5. un jugador nuevo a mitad → espectador, juega el siguiente, y el perdido cuenta con marca;
//   6. clasificación con empates;
//   7. "Jugar otra vez" lo pone todo a cero;
//   8. el anfitrión termina el hoyo → los que no han acabado, máximo + 2 (un no-anfitrión, no puede).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { buildCourse } from '../shared/course/buildCourse.js';
import { getHole } from '../shared/holes/index.js';
import { C2S, S2C } from '../shared/protocol.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

// --- Servidor de prueba ---
let nextPort = 3210; // rango propio (3210+): 3190-3199 los usan otras pruebas que ahora corren a la vez (prompt 27)
async function startServer({ reconnectMs = 5000 } = {}) {
  const port = nextPort++;
  const server = spawn(process.execPath, ['server/index.js', '--port', String(port), '--silencioso', '--reconexion', String(reconnectMs), '--escala-tiempo', '0.02'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  server.stdout.on('data', (chunk) => (output += chunk));
  server.stderr.on('data', (chunk) => (output += chunk));
  if (!(await waitFor(() => output.includes('Servidor listo'), 20000))) throw new Error(`El servidor no arranca:\n${output}`);
  return { port, stop: () => server.kill() };
}

// --- Clientes falsos ---
let keys = 0;
function connect(server, llave = `llave-de-prueba-${++keys}`) {
  const socket = io(`http://localhost:${server.port}`, { transports: ['websocket'], forceNew: true, reconnection: false });
  const client = { socket, llave, game: null, states: [], players: [], welcome: null, you: null, events: [] };
  socket.on(S2C.GAME, (game) => {
    client.game = game;
    if (client.states.at(-1) !== game.estado) client.states.push(game.estado);
  });
  socket.on(S2C.WELCOME, (welcome) => {
    client.welcome = welcome;
    client.players = welcome.players;
    socket.emit(C2S.READY);
  });
  socket.on(S2C.PLAYERS, (players) => (client.players = players));
  socket.on(S2C.EVENT, (event) => client.events.push(event));
  return client;
}
const COLORS = ['rojo', 'azul', 'verde', 'amarillo', 'morado', 'rosa', 'naranja', 'cian'];
async function join(client, nombre, color) {
  const reply = await new Promise((resolve) => client.socket.emit(C2S.JOIN, { nombre, color, llave: client.llave }, resolve));
  client.you = reply.you;
  return reply;
}
const request = (client, type, data) => new Promise((resolve) => client.socket.emit(type, data, resolve));

const me = (client) => client.players.find((p) => p.id === client.you);
const row = (client, id) => client.game?.marcador.find((r) => r.id === id)?.golpes ?? [];
const waitState = (client, estado, hoyo = undefined, timeout = 12000) =>
  waitFor(() => client.game?.estado === estado && (hoyo === undefined || client.game.hoyo === hoyo), timeout);

// Un golpe flojito y esperar a que la bola se pare (para que cuente un golpe)
async function tinyShot(client) {
  const before = me(client)?.strokes ?? 0;
  client.socket.emit(C2S.SHOT, { dir: { x: 0.3, z: -1 }, velocidad: 0.3 });
  await waitFor(() => (me(client)?.strokes ?? 0) > before, 3000);
  await sleep(700); // que se pare
}

// Embocar: un golpe flojito y dejar caer la bola en la copa del hoyo actual
async function holeOut(client) {
  await tinyShot(client);
  const hole = buildCourse(getHole(client.game.holeId)).hole.position;
  client.socket.emit(C2S.DEBUG_DROP, { x: hole.x, y: hole.y + 0.35, z: hole.z });
  await waitFor(() => me(client)?.status === 'embocado', 4000);
}

// Prepara una partida con estos jugadores (el primero es el anfitrión) y la empieza
async function newGame(server, names, settings = {}) {
  const clients = names.map(() => connect(server));
  for (let i = 0; i < names.length; i++) await join(clients[i], names[i], COLORS[i]);
  if (Object.keys(settings).length) await request(clients[0], C2S.SETTINGS, settings);
  await sleep(100);
  clients[0].socket.emit(C2S.START);
  await waitState(clients[0], 'jugando', 0);
  return clients;
}

// --- Pruebas ---
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('1. Todos embocan → resultados → siguiente hoyo → … → final', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea']);
  const problems = [];
  for (let hole = 0; hole < 3; hole++) {
    if (!(await waitState(A, 'jugando', hole))) {
      problems.push(`no ha empezado el hoyo ${hole + 1}`);
      break;
    }
    await Promise.all([holeOut(A), holeOut(B)]);
    if (!(await waitFor(() => A.game.estado !== 'jugando' || A.game.hoyo !== hole, 4000))) problems.push(`el hoyo ${hole + 1} no termina con todos embocados`);
    else if (A.game.motivoFin !== 'todos' && A.game.estado === 'resultados') problems.push(`motivo del fin: ${A.game.motivoFin}`);
  }
  await waitState(A, 'final');
  const expected = ['cargando', 'jugando', 'resultados', 'cargando', 'jugando', 'resultados', 'cargando', 'jugando', 'resultados', 'final'];
  const seen = A.states.slice(A.states.indexOf('cargando'));
  if (seen.join(',') !== expected.join(',')) problems.push(`estados: ${seen.join(' → ')}`);
  if (row(A, A.you).some((cell) => cell?.estado !== 'embocado' || cell.golpes !== 1)) problems.push(`marcador de Ana: ${JSON.stringify(row(A, A.you))}`);
  return { problems, info: seen.join(' → ') };
});

test('2. Se acaba el tiempo → quien no ha embocado: golpes máximos + 2 ("tiempo")', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea']);
  await holeOut(A);
  const problems = [];
  if (!(await waitState(A, 'resultados', 0, 8000))) problems.push('el hoyo no termina al acabarse el tiempo');
  const cell = row(A, B.you)[0];
  if (A.game.motivoFin !== 'tiempo') problems.push(`motivo del fin: ${A.game.motivoFin}`);
  if (cell?.golpes !== 17 || cell?.estado !== 'tiempo') problems.push(`Bea tiene ${JSON.stringify(cell)} (se esperaba 15 + 2 = 17, "tiempo")`);
  return { problems, info: `Bea: ${cell?.golpes} golpes (${cell?.estado})` };
});

test('3. Golpes máximos → "maximo" y el hoyo sigue para los demás', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea'], { maxStrokes: 5, holeTime: 300 });
  const problems = [];
  for (let i = 0; i < 5; i++) await tinyShot(B);
  await waitFor(() => me(B)?.status === 'maximo', 3000);
  if (me(B)?.status !== 'maximo') problems.push(`Bea está "${me(B)?.status}" con ${me(B)?.strokes} golpes`);
  await sleep(300);
  if (A.game.estado !== 'jugando') problems.push(`el hoyo no sigue para Ana (estado "${A.game.estado}")`);
  await holeOut(A);
  await waitState(A, 'resultados', 0);
  const cell = row(A, B.you)[0];
  if (cell?.golpes !== 5 || cell?.estado !== 'maximo') problems.push(`Bea en el marcador: ${JSON.stringify(cell)}`);
  return { problems, info: `Bea: ${cell?.golpes} golpes (${cell?.estado}); Ana siguió y embocó` };
});

test('4. Desconexión: vuelve antes del final → mantiene sus golpes; sin volver → máximo + 2', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea']);
  const problems = [];
  await tinyShot(B);
  await tinyShot(B);
  B.socket.disconnect();
  await sleep(300);
  const B2 = connect(server, B.llave);
  await join(B2, 'Bea', 'azul');
  await waitFor(() => B2.welcome);
  const back = B2.welcome?.players.find((p) => p.id === B.you);
  if (back?.strokes !== 2 || back?.status !== 'jugando') problems.push(`al volver tiene ${JSON.stringify(back)}`);
  // Se vuelve a ir y ya no vuelve; Ana emboca y el hoyo termina
  B2.socket.disconnect();
  await sleep(200);
  await holeOut(A);
  await waitState(A, 'resultados', 0);
  const cell = row(A, B.you)[0];
  if (cell?.golpes !== 17 || cell?.estado !== 'ausente') problems.push(`sin volver, Bea tiene ${JSON.stringify(cell)}`);
  return { problems, info: `al volver: ${back?.strokes} golpes; sin volver: ${cell?.golpes} (${cell?.estado})` };
});

test('5. Jugador nuevo a mitad → espectador, juega el siguiente; el perdido cuenta con marca', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea']);
  const C = connect(server);
  await join(C, 'Carla', 'verde');
  const problems = [];
  await waitFor(() => C.welcome && C.game);
  if (!C.game.espectadores.includes(C.you)) problems.push('Carla no es espectadora en el hoyo 1');
  if (C.welcome.players.some((p) => p.id === C.you)) problems.push('Carla tiene bola en el hoyo 1');
  C.socket.emit(C2S.SHOT, { dir: { x: 0, z: -1 }, velocidad: 2 });
  await Promise.all([holeOut(A), holeOut(B)]);
  await waitState(C, 'jugando', 1);
  if (!C.players.some((p) => p.id === C.you)) problems.push('Carla no juega el hoyo 2');
  if (C.game.espectadores.includes(C.you)) problems.push('Carla sigue de espectadora en el hoyo 2');
  const cell = row(C, C.you)[0];
  if (cell?.golpes !== 17 || !cell?.perdido) problems.push(`hoyo 1 de Carla: ${JSON.stringify(cell)}`);
  return { problems, info: `hoyo 1 de Carla: ${cell?.golpes} golpes, perdido = ${cell?.perdido}` };
});

test('6. Clasificación final correcta, con empates', async (server) => {
  const [A, B, C] = await newGame(server, ['Ana', 'Bea', 'Carla']);
  await Promise.all([holeOut(A), holeOut(B)]); // Carla no emboca: máximo + 2 al acabarse el tiempo
  await waitState(A, 'resultados', 0, 8000);
  A.socket.emit(C2S.DEBUG_END_GAME);
  await waitState(A, 'final');
  const ranking = A.game.clasificacion ?? [];
  const position = (id) => ranking.find((r) => r.id === id)?.posicion;
  const problems = [];
  if (position(A.you) !== 1 || position(B.you) !== 1 || position(C.you) !== 3) {
    problems.push(`puestos: Ana ${position(A.you)}, Bea ${position(B.you)}, Carla ${position(C.you)} (se esperaba 1, 1, 3)`);
  }
  const total = ranking.find((r) => r.id === C.you)?.total;
  if (total !== 17) problems.push(`total de Carla: ${total}`);
  return { problems, info: ranking.map((r) => `${r.posicion}º ${r.total}`).join(', ') };
});

test('7. "Jugar otra vez" pone todo a cero y empieza de nuevo', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea']);
  await Promise.all([holeOut(A), holeOut(B)]);
  await waitState(A, 'resultados', 0);
  A.socket.emit(C2S.DEBUG_END_GAME);
  await waitState(A, 'final');
  B.socket.emit(C2S.PLAY_AGAIN); // Bea no es la anfitriona: no debe hacer nada
  await sleep(300);
  const problems = [];
  if (A.game.estado !== 'final') problems.push('una no-anfitriona ha empezado otra vez');
  A.socket.emit(C2S.PLAY_AGAIN);
  await waitState(A, 'jugando', 0);
  if (A.game.hoyo !== 0) problems.push(`empieza en el hoyo ${A.game.hoyo + 1}`);
  if (A.game.marcador.some((r) => r.golpes.some((cell) => cell !== null))) problems.push('el marcador no está a cero');
  if (me(A)?.strokes !== 0) problems.push(`Ana empieza con ${me(A)?.strokes} golpes`);
  return { problems, info: `de nuevo en el hoyo 1 con el marcador a cero` };
});

test('8. El anfitrión termina el hoyo → máximo + 2 a los que no han acabado', async (server) => {
  const [A, B] = await newGame(server, ['Ana', 'Bea'], { holeTime: 300 });
  await holeOut(A);
  const problems = [];
  B.socket.emit(C2S.END_HOLE); // Bea no es la anfitriona: se ignora
  await sleep(300);
  if (A.game.estado !== 'jugando') problems.push('una no-anfitriona ha terminado el hoyo');
  A.socket.emit(C2S.END_HOLE);
  if (!(await waitState(A, 'resultados', 0, 3000))) problems.push('el hoyo no termina');
  if (A.game.motivoFin !== 'anfitrion') problems.push(`motivo del fin: ${A.game.motivoFin}`);
  const ana = row(A, A.you)[0];
  const bea = row(A, B.you)[0];
  if (ana?.estado !== 'embocado' || ana.golpes !== 1) problems.push(`Ana tiene ${JSON.stringify(ana)} (había embocado de 1)`);
  if (bea?.golpes !== 17 || bea?.estado !== 'tiempo') problems.push(`Bea tiene ${JSON.stringify(bea)} (se esperaba 15 + 2 = 17, "tiempo")`);
  return { problems, info: `Ana ${ana?.golpes} (${ana?.estado}), Bea ${bea?.golpes} (${bea?.estado})` };
});

// --- Ejecutar ---
let failures = 0;
console.log();
for (const { name, fn } of tests) {
  const server = await startServer();
  let result;
  try {
    result = await fn(server);
  } catch (error) {
    result = { problems: [`error: ${error.stack}`] };
  }
  server.stop();
  const ok = result.problems.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${result.info ? `  (${result.info})` : ''}`);
  for (const problem of result.problems) console.log(`         - ${problem}`);
}
console.log(`\n${tests.length - failures} de ${tests.length} pruebas OK\n`);
process.exit(failures ? 1 : 0);
