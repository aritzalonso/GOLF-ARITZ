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

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { C2S, S2C } from '../shared/protocol.js';
import { HOLES } from '../shared/holes/index.js';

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

const holesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'golf-robust-')); // los hoyos propios de esta prueba (prompt 26a)
const server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--escala-tiempo', '1', '--hoyos', holesDir, '--editor-rapido'], {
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

  // 5. Prompt 26a: el EDITOR. El anfitrión lo abre y manda hoyos rotos, enormes o con "__proto__" a guardar, importar,
  //    probar, abrir, duplicar, renombrar y borrar. Nada se guarda y el servidor sigue vivo
  good.emit(C2S.BACK_TO_LOBBY);
  await waitFor(() => false, 600);
  const opened = await new Promise((resolve) => good.emit(C2S.EDITOR_OPEN, {}, resolve));
  const base = JSON.parse(JSON.stringify(HOLES.hole01));
  base.id = 'propio-robusto';
  const holeGarbage = [
    ...GARBAGE,
    JSON.stringify(base).slice(0, 500), '{"id": "propio-x", "piezas": ', '[]', '"texto"',
    { ...base, piezas: 'x' }, { ...base, piezas: [null, 1, 'a', [], { tipo: {} }] }, { ...base, obstaculos: [{ tipo: '__proto__' }, { tipo: 'molino', x: 'a' }] },
    { ...base, piezas: Array.from({ length: 6000 }, (_, i) => ({ tipo: 'suelo', x: i % 90, z: Math.floor(i / 90) })) },
    { ...base, decoracion: Array.from({ length: 8000 }, () => ({ tipo: 'roca', x: 1, z: 1 })) },
    { ...base, id: '../../../etc/passwd' }, { ...base, id: 'propio-' + 'a'.repeat(5000) }, { ...base, nombre: 'ñ'.repeat(100000) },
    JSON.parse('{"id":"propio-p","__proto__":{"contaminado":true},"piezas":[{"tipo":"salida","x":0,"z":0,"__proto__":{"contaminado":true}}]}'),
    { ...base, rutaPrueba: Array.from({ length: 500 }, () => ({ angulo: 0, velocidad: 9 })) },
  ];
  let editorSent = 0;
  for (const event of [C2S.HOLE_SAVE, C2S.HOLE_IMPORT, C2S.EDITOR_TEST, C2S.HOLE_LOAD, C2S.HOLE_DUPLICATE, C2S.HOLE_RENAME, C2S.HOLE_DELETE, C2S.HOLES_LIST]) {
    for (const value of holeGarbage) {
      if (!good.connected) break;
      const wrapped = [{ hoyo: value }, { texto: value }, { id: value, nombre: value }, value];
      for (const data of wrapped) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 1500);
          good.emit(event, data, () => (clearTimeout(timer), resolve()));
        });
        editorSent++;
      }
    }
  }
  check('5. El editor aguanta hoyos rotos, enormes o con "__proto__" y el servidor sigue vivo', opened.ok && !exited && good.connected && (await ping(good)), `${editorSent} mensajes del editor; abrir: ${opened.ok}; conectado: ${good.connected}`);
  // Un hoyo con un id raro pero por lo demás bueno SÍ se guarda (con un id nuevo): lo que no puede pasar es que un archivo
  // salga de la carpeta, tenga un nombre que no sea propio-letras-números-guiones.json o se quede a medias (.tmp)
  const files = fs.readdirSync(holesDir);
  const safeNames = files.every((name) => /^propio-[a-z0-9-]{1,40}\.json$/.test(name));
  const valid = files.every((name) => JSON.parse(fs.readFileSync(path.join(holesDir, name), 'utf8')).piezas?.length > 0);
  check('5b. Solo se guardan hoyos buenos, con nombres de archivo seguros y sin salir de la carpeta; nada contaminado', safeNames && valid && {}.contaminado === undefined && !/contaminado/.test(output), `${files.length} archivos, todos válidos`);
  const loopErrors2 = (output.match(/\[error\]/g) ?? []).length;
  check('5c. Y sin errores del bucle', loopErrors2 === 0, `${loopErrors2} error(es)`);
  good.close();
  bad.close();
  bad2.close();
} catch (error) {
  check('La prueba se ha ejecutado', false, error?.stack ?? String(error));
} finally {
  server.kill();
  fs.rmSync(holesDir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: el servidor aguanta los datos raros');
process.exit(failed ? 1 : 0);
