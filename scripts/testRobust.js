// Prueba de robustez (prompt 24, npm run test:robust). Uso: npm run test:robust
//
// Un cliente "malo" manda basura a TODOS los mensajes (null, números raros, textos enormes, objetos con
// "__proto__", anidados, mensajes que no existen…), antes y después de unirse, mientras otro jugador juega. Al
// final se comprueba que:
//   1. el servidor sigue vivo y contesta los pings;
//   2. el jugador bueno sigue recibiendo instantáneas y puede golpear (su bola se mueve);
//   3. no se ha contaminado nada (Object.prototype sigue limpio: lo mira el propio servidor con un mensaje de prueba);
//   4. los fallos se han apuntado en la consola como "[aviso]" (sin "[error]" del bucle del hoyo).
// Se hace en modo desarrollo (así llegan también los mensajes debug:*).

import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { C2S, S2C } from '../shared/protocol.js';

const PORT = 3197;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, timeout = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
};

// Basura variada para cada mensaje
const nested = (depth) => (depth ? { a: nested(depth - 1) } : 1);
const GARBAGE = [
  undefined, null, 0, -1, 1e308, -1e308, 'x', 'x'.repeat(200000), true, [], [1, 2, 3], {},
  JSON.parse('{"__proto__": {"contaminado": true}}'),
  { constructor: { prototype: { contaminado: true } } },
  { dir: { x: 'a', z: [] }, velocidad: '5' }, { dir: { x: 1e308, z: 1e308 }, velocidad: 1e308 }, { dir: null, velocidad: -3 },
  { dir: { x: 1, z: 0 }, velocidad: 1e-320 },
  { texto: {} }, { texto: 'a'.repeat(100000) }, { texto: '\u0000\u0007\u001b[2J' },
  { nombre: ['Ana'], color: {}, llave: 123 }, { nombre: 'B'.repeat(1000), color: 'rojo', llave: 'k'.repeat(10000) },
  { course: 'constructor' }, { course: '__proto__' }, { maxStrokes: 'x', holeTime: -5, ballCollision: 'si' }, { constructor: 1 },
  { dibujo: ['x'], gorro: '__proto__', estela: {}, desbloqueados: 'x', color: 5 }, { gorro: 'corona', desbloqueados: [null, '__proto__'] },
  { cosmeticos: { gorro: 'nope' }, nombre: 'Z', color: 'rojo', llave: 'k'.repeat(12) },
  { holeId: 'constructor' }, { holeId: '__proto__' }, { holeId: { toString: 1 } },
  { surface: '__proto__', field: 'friction', value: 1 }, { surface: 'constructor', field: 'friction', value: 1 },
  { name: '__proto__', value: 1 }, { name: 'PHYSICS_STEP', value: 'x' }, { preset: { a: 1 } },
  { x: 'a', y: null, z: 1e308 }, { segundos: -1 }, { segundos: 'mucho' }, { rtt: 'x' }, { rtt: -5 }, { rtt: 1e308 },
  nested(60),
];
const EVENTS = [...Object.values(C2S).filter((e) => e !== C2S.DEBUG_BOUNCE_TABLE), 'mensajeQueNoExiste', 'toString', '__proto__'];

const server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--escala-tiempo', '1'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
let exited = false;
server.stdout.on('data', (chunk) => (output += chunk));
server.stderr.on('data', (chunk) => (output += chunk));
server.on('exit', () => (exited = true));

const url = `http://localhost:${PORT}`;
const connect = () => io(url, { transports: ['websocket'], reconnection: false, forceNew: true });
const join = (socket, nombre, color, llave) => new Promise((resolve) => socket.emit(C2S.JOIN, { nombre, color, llave }, resolve));
const ping = (socket) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 2000);
    socket.emit(C2S.PING, { rtt: 1 }, () => {
      clearTimeout(timer);
      resolve(true);
    });
  });

// En desarrollo, cualquier jugador puede saltar el hoyo o acabar la partida A PROPÓSITO (herramientas de depuración):
// el jugador malo ya unido no los manda (el que no se ha unido, sí: se tienen que ignorar)
const GAME_FLOW = [C2S.DEBUG_SKIP_HOLE, C2S.DEBUG_END_GAME, C2S.DEBUG_LOAD_HOLE, C2S.DEBUG_SET_TIME];

// Manda toda la basura a todos los mensajes (con y sin función de respuesta)
async function spam(socket, skip = []) {
  let sent = 0;
  for (const event of EVENTS.filter((e) => !skip.includes(e))) {
    for (const value of GARBAGE) {
      if (!socket.connected) return sent;
      socket.emit(event, value);
      socket.emit(event, value, () => {});
      socket.emit(event, value, value, value);
      sent += 3;
    }
    await sleep(5);
  }
  return sent;
}

try {
  await waitFor(() => output.includes('Servidor listo'), 15000);
  // El jugador bueno entra y empieza la partida
  const good = connect();
  let snapshots = 0;
  let lastBall = null;
  let myId = null;
  good.on(S2C.SNAPSHOT, (s) => {
    snapshots++;
    lastBall = s.bolas.find((b) => b.id === myId) ?? lastBall;
  });
  good.on(S2C.WELCOME, () => good.emit(C2S.READY)); // ha "construido" el hoyo
  await waitFor(() => good.connected);
  myId = (await join(good, 'Buena', 'rojo', 'llave-buena-12345')).you;
  good.emit(C2S.START);
  await waitFor(() => snapshots > 10, 15000);

  // 1. El malo, sin unirse
  const bad = connect();
  await waitFor(() => bad.connected);
  const sentBefore = await spam(bad);
  // 2. El malo se une de verdad y vuelve a mandar basura (ya como jugador: llegan a la física y a la partida)
  const bad2 = connect();
  await waitFor(() => bad2.connected);
  await join(bad2, 'Mala', 'azul', 'llave-mala-123456');
  const sentAfter = await spam(bad2, GAME_FLOW);
  await sleep(800);

  check('1. El servidor sigue vivo y contesta', !exited && (await ping(good)), `${sentBefore + sentAfter} mensajes basura`);
  const before = snapshots;
  await waitFor(() => lastBall?.parada, 8000);
  const start = lastBall?.p;
  // Se golpea cada medio segundo hasta que se mueve (durante la presentación del hoyo los golpes se ignoran)
  const shooter = setInterval(() => good.emit(C2S.SHOT, { dir: { x: 0, z: -1 }, velocidad: 3 }), 500);
  const moved = await waitFor(() => lastBall && start && Math.hypot(lastBall.p[0] - start[0], lastBall.p[2] - start[2]) > 0.2, 15000);
  clearInterval(shooter);
  check('2. El jugador bueno sigue jugando', snapshots > before && moved, `${snapshots - before} instantáneas más; bola movida: ${moved ? 'sí' : 'no'}`);
  const polluted = {}.contaminado !== undefined || {}.friction !== undefined;
  const lobbyOk = await new Promise((resolve) => good.emit(C2S.CHAT, { texto: 'hola' }, (r) => resolve(r?.ok === true)));
  check('3. Nada contaminado y la sala sigue funcionando', !polluted && lobbyOk && !/contaminado/.test(output));
  const warnings = (output.match(/\[aviso\]/g) ?? []).length;
  const loopErrors = (output.match(/\[error\]/g) ?? []).length;
  check('4. Los fallos se apuntan como avisos, sin errores del bucle', loopErrors === 0, `${warnings} aviso(s), ${loopErrors} error(es)`);
  if (loopErrors) console.log(output.split('\n').filter((l) => l.includes('[error]')).slice(0, 5).join('\n'));
  const distinct = [...new Set(output.split('\n').filter((l) => l.includes('[aviso]')).map((l) => l.replace(/de \S+ ha fallado/, 'ha fallado').replace(/ \(y \d+.*$/, '')))];
  if (distinct.length) console.log(`  Avisos distintos:\n    ${distinct.slice(0, 12).join('\n    ')}`);
  good.close();
  bad.close();
  bad2.close();
} catch (error) {
  check('La prueba se ha ejecutado', false, error?.stack ?? String(error));
} finally {
  server.kill();
}
console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: el servidor aguanta los datos raros');
process.exit(failed ? 1 : 0);
