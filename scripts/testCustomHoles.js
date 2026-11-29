// Pruebas de los hoyos PROPIOS y del editor en el servidor (prompt 26a, npm run test:customholes).
//
// Parte A (sin red): el validador (shared/holes/validateHole.js) acepta los 36 hoyos del juego copiados como propios y
//   rechaza con un mensaje claro los hoyos raros (JSON roto, tipos que no existen, enormes, sin salida…).
// (con --rapida solo se hace la parte A)
// Parte B (servidor de verdad, carpeta temporal): abrir el editor (solo el anfitrión), guardar, recargar, importar,
//   duplicar, renombrar y borrar; "completado" solo si la ruta emboca al repetirla; los datos persisten al reiniciar el
//   servidor; un amigo recibe el hoyo por la red y lo juega igual; la prueba del editor solo la ve el anfitrión; la
//   reconexión a mitad de un hoyo propio; los hoyos del juego no se pueden pisar ni borrar.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import { io } from 'socket.io-client';
import { C2S, S2C } from '../shared/protocol.js';
import { HOLES, getHole } from '../shared/holes/index.js';
import { validateHole, LIMITS } from '../shared/holes/validateHole.js';
import { playShotsWith, aimShot } from '../shared/holes/playRoute.js';
import { buildCourse } from '../shared/course/buildCourse.js';
import { MAX_SHOT_SPEED } from '../shared/constants.js';

await RAPIER.init();
const PORT = 3194;
const RECONNECT_MS = 600;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, timeout = 8000) {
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
const quiet = (fn) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = warn;
  }
};

// Un hoyo del juego copiado como propio
const asCustom = (id, name = 'Copia') => ({ ...JSON.parse(JSON.stringify(HOLES[id])), id: `propio-${id}-copia`, nombre: name });

// ---------------- A. El validador ----------------
console.log('— A. El validador —');
let valid = 0;
const problems = [];
for (const hole of Object.values(HOLES)) {
  const result = quiet(() => validateHole(asCustom(hole.id)));
  if (result.ok && result.jugable) valid++;
  else problems.push(`${hole.id}: ${result.errores[0] ?? result.avisos[0]}`);
}
check('Los 36 hoyos del juego, copiados como propios, son válidos y jugables', valid === Object.keys(HOLES).length, problems.slice(0, 3).join(' | ') || `${valid} hoyos`);

const base = asCustom('hole01');
const modify = (fn) => {
  const copy = JSON.parse(JSON.stringify(base));
  fn(copy);
  return copy;
};
const nested = (depth) => {
  let node = { x: 1 };
  for (let i = 0; i < depth; i++) node = { a: node };
  return node;
};
const bad = [
  ['JSON roto', '{"id": "propio-x", '],
  ['No es un objeto', '[1, 2, 3]'],
  ['null', null],
  ['Un número', 42],
  ['Sin id', modify((h) => delete h.id)],
  ['Id de un hoyo del juego', modify((h) => (h.id = 'hole01'))],
  ['Id con ../', modify((h) => (h.id = 'propio-../../etc'))],
  ['Id con mayúsculas', modify((h) => (h.id = 'propio-ABC'))],
  ['Sin nombre', modify((h) => (h.nombre = '   '))],
  ['Par 0', modify((h) => (h.par = 0))],
  ['Par 11', modify((h) => (h.par = 11))],
  ['Tema que no existe', modify((h) => (h.tema = 'espacio'))],
  ['Pieza de un tipo que no existe', modify((h) => (h.piezas[2].tipo = 'cohete'))],
  ['Pieza con tipo "__proto__"', modify((h) => (h.piezas[2].tipo = '__proto__'))],
  ['Pieza con tipo "constructor"', modify((h) => (h.piezas[2].tipo = 'constructor'))],
  ['rot 45', modify((h) => (h.piezas[2].rot = 45))],
  ['x decimal', modify((h) => (h.piezas[2].x = 1.5))],
  ['x enorme', modify((h) => (h.piezas[2].x = 5000))],
  ['x NaN en texto', modify((h) => (h.piezas[2].x = 'uno'))],
  ['Nivel enorme', modify((h) => (h.piezas[2].nivel = 99))],
  ['Dos piezas en la misma casilla', modify((h) => h.piezas.push({ ...h.piezas[2] }))],
  ['Sin salida', modify((h) => (h.piezas = h.piezas.filter((p) => p.tipo !== 'salida')))],
  ['Dos salidas', modify((h) => h.piezas.push({ tipo: 'salida', x: 90, z: 90 }))],
  ['Sin hoyo', modify((h) => (h.piezas = h.piezas.filter((p) => p.tipo !== 'hoyo')))],
  ['Dos hoyos', modify((h) => h.piezas.push({ tipo: 'hoyo', x: -90, z: 90 }))],
  ['Material que no existe', modify((h) => (h.piezas[2].material = 'chocolate'))],
  ['Campo desconocido en una pieza', modify((h) => (h.piezas[2].poder = 9))],
  ['Clave __proto__ dentro de una pieza', JSON.parse(JSON.stringify(base).replace('"tipo":"suelo"', '"__proto__":{"a":1},"tipo":"suelo"'))],
  ['10.000 piezas', modify((h) => (h.piezas = Array.from({ length: 10000 }, (_, i) => ({ tipo: 'suelo', x: i % 100, z: Math.floor(i / 100) }))))],
  ['Recorrido de 300 casillas de largo', modify((h) => h.piezas.push({ tipo: 'suelo', x: 100, z: 0 }, { tipo: 'suelo', x: -100, z: 0 }))],
  ['Anidado 60 niveles', modify((h) => (h.extra = nested(60)))],
  ['Decoración enorme', modify((h) => (h.decoracion = Array.from({ length: 5000 }, () => ({ tipo: 'roca', x: 1, z: 1 }))))],
  ['Decoración de un tipo que no existe', modify((h) => (h.decoracion = [{ tipo: 'ovni', x: 0, z: 0 }]))],
  ['Obstáculo de un tipo que no existe', modify((h) => (h.obstaculos = [{ tipo: 'rayo', x: 0, z: 0 }]))],
  ['Obstáculo con un parámetro fuera de rango', modify((h) => (h.obstaculos = [{ tipo: 'molino', x: 0, z: 0, velocidad: 99 }]))],
  ['Obstáculo con un campo desconocido', modify((h) => (h.obstaculos = [{ tipo: 'molino', x: 0, z: 0, poder: 1 }]))],
  ['Demasiados obstáculos', modify((h) => (h.obstaculos = Array.from({ length: 500 }, () => ({ tipo: 'seta', x: 0, z: 0 }))))],
  ['Ruta con velocidad enorme', modify((h) => (h.rutaPrueba = [{ angulo: 0, velocidad: 500 }]))],
  ['Ruta con 1000 golpes', modify((h) => (h.rutaPrueba = Array.from({ length: 1000 }, () => ({ angulo: 0, velocidad: 1 }))))],
  ['Texto de 5 MB', 'x'.repeat(5_000_000)],
];
let accepted = [];
for (const [name, value] of bad) {
  const result = quiet(() => validateHole(value));
  if (result.ok || result.errores.length === 0 || result.errores.some((e) => typeof e !== 'string' || e.length === 0)) accepted.push(name);
}
check('Hoyos raros rechazados, cada uno con su mensaje', accepted.length === 0, accepted.length ? `se aceptaron: ${accepted.join(', ')}` : `${bad.length} casos`);
const polluted = quiet(() => validateHole(JSON.parse(`{"__proto__": {"contaminado": true}, "constructor": 1, ${JSON.stringify(base).slice(1)}`)));
check('Un "__proto__" suelto en el hoyo no contamina nada', ({}).contaminado === undefined && !('__proto__' in (polluted.hole ?? {}) && Object.hasOwn(polluted.hole ?? {}, '__proto__')));
const cleaned = quiet(() => validateHole({ ...base, poder: 'x', laboratorio: { a: 1 }, semilla: 'otro' }));
check('Los campos que no son de un hoyo se tiran en la copia limpia', cleaned.ok && !('poder' in cleaned.hole) && !('laboratorio' in cleaned.hole) && !('semilla' in cleaned.hole));
check('Los textos largos se recortan', quiet(() => validateHole({ ...base, nombre: 'ñ'.repeat(500) })).hole.nombre.length === LIMITS.texto);

// ---------------- B. El servidor ----------------
if (process.argv.includes('--rapida')) {
  // npm test: solo el validador (la parte del servidor tarda ~1 minuto y va en npm run test:full)
  console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: validador de hoyos propios (sin la parte del servidor)');
  process.exit(failed ? 1 : 0);
}
console.log('— B. El servidor —');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'golf-propios-'));
let server = null;
let output = '';
async function startServer() {
  output = '';
  server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--reconexion', String(RECONNECT_MS), '--escala-tiempo', '0.2', '--hoyos', dir], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (c) => (output += c));
  server.stderr.on('data', (c) => (output += c));
  await waitFor(() => output.includes('Servidor listo'), 15000);
}
const stopServer = async () => {
  server.kill();
  await sleep(500);
};

const connect = () => {
  const socket = io(`http://localhost:${PORT}`, { transports: ['websocket'], reconnection: false, forceNew: true });
  socket.lobby = null;
  socket.game = null;
  socket.snapshots = 0;
  socket.ball = null;
  socket.welcomes = [];
  socket.events = [];
  socket.customHoles = [];
  socket.testResult = null;
  socket.on(S2C.LOBBY, (state) => (socket.lobby = state));
  socket.on(S2C.GAME, (state) => (socket.game = state));
  socket.on(S2C.SNAPSHOT, (s) => {
    socket.snapshots++;
    socket.ball = s.bolas.find((b) => b.id === socket.id_) ?? socket.ball;
  });
  socket.on(S2C.WELCOME, (w) => {
    socket.welcomes.push(w);
    socket.emit(C2S.READY);
  });
  socket.on(S2C.EVENT, (e) => socket.events.push(e));
  socket.on(S2C.CUSTOM_HOLES, (d) => socket.customHoles.push(...d.hoyos));
  socket.on(S2C.EDITOR_TEST_RESULT, (r) => (socket.testResult = r));
  return socket;
};
const emit = (socket, event, data) => new Promise((resolve) => socket.emit(event, data, resolve));
const join = async (socket, nombre, color, llave) => {
  await waitFor(() => socket.connected && socket.lobby);
  const reply = await emit(socket, C2S.JOIN, { nombre, color, llave });
  socket.id_ = reply.you;
  return reply;
};
const state = (socket) => socket.lobby?.estado;

// Juega una ruta por la red con un cliente (como un jugador: espera a que la bola pare entre golpes)
async function playRouteOverNet(socket, holeData, route) {
  const course = buildCourse(holeData);
  let strokes = 0;
  for (const golpe of route) {
    await waitFor(() => socket.ball?.parada);
    const p = socket.ball.p; // metros (con 3 decimales)
    const aimed = aimShot(golpe, { x: p[0], y: p[1], z: p[2] }, course);
    const rad = (aimed.angulo * Math.PI) / 180;
    socket.emit(C2S.SHOT, { dir: { x: Math.sin(rad), z: -Math.cos(rad) }, velocidad: Math.min(aimed.velocidad, MAX_SHOT_SPEED) });
    strokes++;
    await sleep(300);
    if (socket.events.some((e) => e.type === 'embocada' && e.id === socket.id_)) break;
  }
  await waitFor(() => socket.events.some((e) => e.type === 'embocada' && e.id === socket.id_), 15000);
  return { strokes, holed: socket.events.find((e) => e.type === 'embocada' && e.id === socket.id_) };
}

const original = HOLES.hole01;
const localPlayed = playShotsWith(RAPIER, quiet(() => asCustom('hole01')), original.rutaPrueba);

try {
  await startServer();
  const host = connect();
  const friend = connect();
  await join(host, 'Ana', 'rojo', 'llave-prop-host-12345');
  await join(friend, 'Beto', 'azul', 'llave-prop-friend-12345');

  // 1. Solo el anfitrión, y solo desde la sala
  const notHost = await emit(friend, C2S.EDITOR_OPEN);
  check('Quien no es anfitrión no puede abrir el editor', !notHost.ok && state(host) === 'sala', notHost.errores?.[0]);
  const noEditor = await emit(host, C2S.HOLES_LIST);
  check('Con la sala sin editor, los mensajes del editor se rechazan', !noEditor.ok, noEditor.errores?.[0]);
  const opened = await emit(host, C2S.EDITOR_OPEN);
  await waitFor(() => state(friend) === 'editor');
  check('El anfitrión abre el editor y todos lo ven en el estado de la sala', opened.ok && state(friend) === 'editor' && state(host) === 'editor');
  const startInEditor = await emit(friend, C2S.SETTINGS, { maxStrokes: 5 });
  check('Con el editor abierto no se cambian los ajustes', !startInEditor.ok);
  const friendSave = await emit(friend, C2S.HOLE_SAVE, { hoyo: asCustom('hole01') });
  check('Un jugador que no es anfitrión no puede guardar', !friendSave.ok);

  // 2. Guardar: sin ruta (sin probar) y con ruta (completado)
  const draft = asCustom('hole01', 'Mi primer hoyo');
  delete draft.rutaPrueba;
  delete draft.rutaAtajo;
  delete draft.rutaAlternativa;
  const savedDraft = await emit(host, C2S.HOLE_SAVE, { hoyo: draft });
  check('Un hoyo sin ruta de prueba se guarda como "sin probar"', savedDraft.ok && savedDraft.completado === false && savedDraft.jugable, JSON.stringify(savedDraft.errores ?? savedDraft.id));
  const files = fs.readdirSync(dir);
  check('Se escribe un archivo JSON con el id como nombre', files.includes(`${draft.id}.json`), files.join(', '));
  await sleep(150);
  check('Sin completar, el recorrido "Hoyos propios" sigue vacío', host.lobby.propios.length === 0);

  const full = asCustom('hole01', 'Hoyo probado');
  full.id = 'propio-probado';
  const savedFull = await emit(host, C2S.HOLE_SAVE, { hoyo: full });
  await waitFor(() => host.lobby.propios.length === 1);
  check('Con una ruta que emboca, el servidor la repite y lo marca "completado"', savedFull.ok && savedFull.completado === true, JSON.stringify(savedFull.errores ?? ''));
  check('Aparece en el recorrido "Hoyos propios" de la sala (con su par)', host.lobby.propios[0]?.id === 'propio-probado' && host.lobby.propios[0].par === original.par);

  const liar = { ...asCustom('hole01', 'Mentiroso'), id: 'propio-mentiroso', rutaPrueba: [{ angulo: 90, velocidad: 1 }], propio: { completado: true, creado: 1, modificado: 1 } };
  const savedLiar = await emit(host, C2S.HOLE_SAVE, { hoyo: liar });
  check('Decir que está completado no basta: una ruta que no emboca lo deja "sin probar"', savedLiar.ok && savedLiar.completado === false);

  // 3. Lista, recargar y comparar la ruta con el hoyo del juego
  const list = await emit(host, C2S.HOLES_LIST);
  check('La lista trae los hoyos guardados', list.ok && list.hoyos.length === 3 && list.hoyos.some((h) => h.id === 'propio-probado' && h.completado));
  const loaded = await emit(host, C2S.HOLE_LOAD, { id: 'propio-probado' });
  const cleanFull = quiet(() => validateHole(full).hole); // lo que el servidor guarda: la copia limpia
  check('Recargar un hoyo da lo mismo que se guardó (piezas y ruta)', loaded.ok && JSON.stringify(loaded.hoyo.piezas) === JSON.stringify(cleanFull.piezas) && JSON.stringify(loaded.hoyo.rutaPrueba) === JSON.stringify(cleanFull.rutaPrueba));
  const replay = playShotsWith(RAPIER, quiet(() => validateHole(loaded.hoyo).hole), loaded.hoyo.rutaPrueba);
  check('La ruta de un hoyo propio recargado da EXACTAMENTE lo mismo que la del hoyo del juego', replay.holedAt === localPlayed.holedAt && replay.strokes === localPlayed.strokes && JSON.stringify(replay.shots.map((s) => s.end)) === JSON.stringify(localPlayed.shots.map((s) => s.end)), `${replay.strokes} golpes, par ${original.par}`);

  // 4. Importar / exportar
  const text = JSON.stringify(loaded.hoyo);
  const imported = await emit(host, C2S.HOLE_IMPORT, { texto: text });
  await sleep(550);
  check('Importar un archivo crea un hoyo NUEVO (otro id) y lo deja completado', imported.ok && imported.id !== 'propio-probado' && imported.completado === true, JSON.stringify(imported.errores ?? imported.id));
  const importedLoaded = await emit(host, C2S.HOLE_LOAD, { id: imported.id });
  const replayImported = playShotsWith(RAPIER, quiet(() => validateHole(importedLoaded.hoyo).hole), importedLoaded.hoyo.rutaPrueba);
  check('La ruta del hoyo importado da lo mismo', replayImported.holedAt === localPlayed.holedAt && JSON.stringify(replayImported.shots.map((s) => s.end)) === JSON.stringify(localPlayed.shots.map((s) => s.end)));
  await sleep(550);
  const brokenImport = await emit(host, C2S.HOLE_IMPORT, { texto: '{"id": "propio-x", ' });
  await sleep(550);
  const hugeImport = await emit(host, C2S.HOLE_IMPORT, { texto: 'x'.repeat(400_000) });
  await sleep(550);
  const noSalida = await emit(host, C2S.HOLE_IMPORT, { texto: JSON.stringify({ ...full, piezas: full.piezas.filter((p) => p.tipo !== 'salida') }) });
  check('Importar JSON roto, enorme o sin salida → rechazado con un mensaje', [brokenImport, hugeImport, noSalida].every((r) => !r.ok && r.errores?.length > 0), [brokenImport, noSalida].map((r) => r.errores?.[0]).join(' | '));
  await sleep(550);

  // Un mensaje de varios MB corta SOLO esa conexión (límite de Socket.IO) y el servidor sigue
  const flood = connect();
  await join(flood, 'Pesado', 'verde', 'llave-prop-flood-12345');
  flood.emit(C2S.HOLE_IMPORT, { texto: 'x'.repeat(3_000_000) });
  await waitFor(() => !flood.connected, 5000);
  check('Un mensaje de varios MB corta esa conexión y el servidor sigue', !flood.connected && server.exitCode === null && (await emit(host, C2S.HOLES_LIST)).ok);
  await sleep(550);

  // 5. Duplicar, renombrar, borrar
  const dup = await emit(host, C2S.HOLE_DUPLICATE, { id: 'propio-probado' });
  await sleep(550);
  check('Duplicar crea una copia con otro id y otro nombre', dup.ok && dup.id !== 'propio-probado' && dup.completado === true);
  const renamed = await emit(host, C2S.HOLE_RENAME, { id: dup.id, nombre: 'Nombre nuevo' });
  await sleep(550);
  const afterRename = await emit(host, C2S.HOLE_LOAD, { id: dup.id });
  check('Renombrar cambia el nombre', renamed.ok && afterRename.hoyo.nombre === 'Nombre nuevo');
  await sleep(550);
  const removed = await emit(host, C2S.HOLE_DELETE, { id: dup.id });
  await sleep(550);
  check('Borrar quita el hoyo y su archivo', removed.ok && !fs.existsSync(path.join(dir, `${dup.id}.json`)) && !(await emit(host, C2S.HOLE_LOAD, { id: dup.id })).ok);
  await sleep(550);
  const gameHole = await emit(host, C2S.HOLE_DELETE, { id: 'hole01' });
  await sleep(550);
  const gameHoleSave = await emit(host, C2S.HOLE_SAVE, { hoyo: { ...asCustom('hole01'), id: 'hole01', nombre: 'Pisado' } });
  await sleep(550);
  const traversal = await emit(host, C2S.HOLE_DELETE, { id: '../package' });
  check('No se pueden borrar ni pisar los hoyos del juego, ni salir de la carpeta', !gameHole.ok && !traversal.ok && getHole('hole01').nombre === original.nombre && gameHoleSave.id !== 'hole01' && fs.existsSync('package.json'));
  await sleep(1500);

  // 6. Editar un hoyo completado y romper su ruta → vuelve a "sin probar"
  const broken = JSON.parse(JSON.stringify(loaded.hoyo));
  broken.piezas.forEach((p) => p.tipo === 'suelo' && (p.material = 'hielo')); // otra física: la ruta ya no vale
  const savedBroken = await emit(host, C2S.HOLE_SAVE, { hoyo: broken });
  check('Si se edita el hoyo y la ruta ya no emboca, vuelve a "sin probar" (o no es jugable)', savedBroken.ok ? savedBroken.completado === false : true, savedBroken.errores?.[0] ?? `jugable: ${savedBroken.jugable}`);
  // Se deja de nuevo bueno para lo que sigue
  await sleep(550);
  const resaved = await emit(host, C2S.HOLE_SAVE, { hoyo: loaded.hoyo });
  check('Y al arreglarlo y guardar otra vez, vuelve a completarse', resaved.ok && resaved.completado === true);

  // 7. Persistencia: se reinicia el servidor y todo sigue ahí
  host.close();
  friend.close();
  await stopServer();
  fs.writeFileSync(path.join(dir, 'propio-roto.json'), '{esto no es un JSON');
  fs.writeFileSync(path.join(dir, 'propio-otro-nombre.json'), JSON.stringify({ ...asCustom('hole01'), id: 'propio-distinto' }));
  await startServer();
  const host2 = connect();
  await join(host2, 'Ana', 'rojo', 'llave-prop-host2-12345');
  await emit(host2, C2S.EDITOR_OPEN);
  const list2 = await emit(host2, C2S.HOLES_LIST);
  const done2 = host2.lobby.propios.map((h) => h.id);
  check('Al reiniciar el servidor, los hoyos guardados siguen ahí y los completados siguen completados (se vuelve a comprobar su ruta)', list2.ok && list2.hoyos.length >= 3 && done2.includes('propio-probado'), `${list2.hoyos?.length} hoyos, ${done2.length} completados`);
  check('Un archivo roto o con el id cambiado en la carpeta no tumba el arranque: se ignora y se avisa', output.includes('propio-roto.json') && output.includes('propio-otro-nombre.json') && !list2.hoyos.some((h) => h.id === 'propio-distinto'), output.split(String.fromCharCode(10)).filter((l) => l.includes('[aviso]')).length + ' avisos');

  // 8. La prueba del editor: solo la ve el anfitrión; si emboca se obtiene la ruta
  const friend2 = connect();
  await join(friend2, 'Beto', 'azul', 'llave-prop-friend2-12345');
  await waitFor(() => state(friend2) === 'editor');
  const snapsBefore = friend2.snapshots;
  const testSetup = quiet(() => asCustom('hole01', 'A probar'));
  testSetup.id = 'propio-a-probar';
  delete testSetup.rutaPrueba;
  const testStart = await emit(host2, C2S.EDITOR_TEST, { hoyo: testSetup });
  await waitFor(() => state(host2) === 'prueba' && host2.welcomes.length > 0);
  check('"Probar" pone la sala en "prueba" y el anfitrión recibe el hoyo (bienvenida con sus datos)', testStart.ok && state(host2) === 'prueba' && host2.welcomes.at(-1).holeData?.id === 'propio-a-probar', JSON.stringify(testStart.errores ?? ''));
  const result = await playRouteOverNet(host2, quiet(() => validateHole(testSetup).hole), original.rutaPrueba);
  await waitFor(() => host2.testResult, 8000);
  if (!host2.testResult) console.log('DEBUG', JSON.stringify({ result, ball: host2.ball, ev: host2.events.map((e) => e.type), snaps: host2.snapshots }));
  check('Al embocar, el servidor repite los golpes y manda la ruta comprobada', host2.testResult?.ok === true && host2.testResult.golpes === result.strokes && host2.testResult.rutaPrueba?.length === result.strokes, JSON.stringify(host2.testResult)?.slice(0, 150));
  check('Los demás NO reciben instantáneas ni la bola de la prueba', friend2.snapshots === snapsBefore && friend2.welcomes.length === 0, `${friend2.snapshots - snapsBefore} instantáneas`);
  check('Y la ruta grabada, guardada, deja el hoyo "completado"', (await emit(host2, C2S.EDITOR_BACK)).ok && (await emit(host2, C2S.HOLE_SAVE, { hoyo: { ...testSetup, rutaPrueba: host2.testResult.rutaPrueba } })).completado === true);
  const closeEditor = await emit(host2, C2S.EDITOR_CLOSE);
  await waitFor(() => state(friend2) === 'sala');
  check('Cerrar el editor devuelve la sala a todos', closeEditor.ok && state(friend2) === 'sala');

  // 9. Los amigos reciben el hoyo y lo juegan igual
  const ajustes = await emit(host2, C2S.SETTINGS, { course: 'propios' });
  check('El recorrido "Hoyos propios" se puede elegir cuando hay completados', ajustes.ok, ajustes.error);
  friend2.customHoles.length = 0;
  friend2.events.length = 0;
  host2.events.length = 0;
  host2.welcomes.length = 0;
  friend2.welcomes.length = 0;
  host2.emit(C2S.START);
  await waitFor(() => friend2.welcomes.length > 0 && state(friend2) === 'cargando');
  const received = friend2.welcomes.at(-1);
  check('El amigo recibe los datos del hoyo propio por la red (bienvenida y mensaje de hoyos propios)', Boolean(received.holeData) && friend2.customHoles.length >= 1);
  const same = buildCourse(quiet(() => validateHole(received.holeData).hole));
  const mine = buildCourse(quiet(() => validateHole(host2.welcomes.at(-1).holeData).hole));
  check('Los dos construyen exactamente el mismo hoyo', same.parts.length === mine.parts.length && same.parts.every((p, i) => p.tag === mine.parts[i].tag && p.geometry.attributes.position.count === mine.parts[i].geometry.attributes.position.count) && JSON.stringify(same.spawn) === JSON.stringify(mine.spawn));
  await waitFor(() => state(friend2) === 'jugando', 20000);
  const played = await playRouteOverNet(friend2, received.holeData, received.holeData.rutaPrueba);
  check('El amigo juega la ruta por la red y emboca igual', played.holed?.strokes === localPlayed.strokes, `${played.holed?.strokes} golpes (en local: ${localPlayed.strokes})`);

  // 10. Reconexión a mitad de un hoyo propio
  host2.emit(C2S.BACK_TO_LOBBY);
  await waitFor(() => state(friend2) === 'sala');
  host2.emit(C2S.START);
  await waitFor(() => state(friend2) === 'jugando', 20000);
  friend2.close();
  await sleep(150);
  const friend3 = connect();
  await waitFor(() => friend3.connected && friend3.lobby);
  const back = await emit(friend3, C2S.JOIN, { nombre: 'Beto', color: 'azul', llave: 'llave-prop-friend2-12345' });
  await waitFor(() => friend3.welcomes.length > 0);
  check('Quien vuelve a mitad de un hoyo propio recibe sus datos otra vez', back.ok && back.resumed && Boolean(friend3.welcomes.at(-1).holeData) && friend3.customHoles.length >= 1);
  const lateJoin = connect();
  await waitFor(() => lateJoin.connected && lateJoin.lobby);
  await emit(lateJoin, C2S.JOIN, { nombre: 'Carla', color: 'verde', llave: 'llave-prop-late-12345' });
  await waitFor(() => lateJoin.welcomes.length > 0);
  check('Y quien entra más tarde (espectador) también', Boolean(lateJoin.welcomes.at(-1).holeData));
  for (const s of [host2, friend3, lateJoin]) s.close();

  check('El servidor sigue vivo y sin errores', !/\[error\]/.test(output) && server.exitCode === null, output.split('\n').filter((l) => /\[(error|aviso)\]/.test(l)).slice(0, 2).join(' | '));
} catch (error) {
  check('La prueba se ha ejecutado', false, error?.stack ?? String(error));
} finally {
  if (failed && output) console.log(output.split(String.fromCharCode(10)).filter((l) => /\[(error|aviso)\]|Error|at /.test(l)).slice(0, 12).join(String.fromCharCode(10)));
  server?.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: hoyos propios y editor');
process.exit(failed ? 1 : 0);
