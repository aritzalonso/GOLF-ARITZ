// Pruebas de la sala (en Node, sin navegador). Uso: npm run test:lobby
//
// Arranca el servidor en un puerto de prueba con un tiempo de reconexión corto (400 ms), conecta
// varios clientes con socket.io-client y comprueba, con OK o FALLO:
//   1. nombre repetido → "Ana (2)"; color ocupado → rechazado;
//   2. la primera es anfitriona; un no-anfitrión no puede cambiar ajustes ni empezar; ajustes
//      fuera de rango → rechazados; los válidos llegan a todos;
//   3. chat: llega a todos, recortado a 120 caracteres, y respeta el límite de mensajes;
//   4. empezar → todos juegan; reconexión con la misma llave → mismo jugador, color y golpes;
//   5. la anfitriona se va → pasado el tiempo de reconexión, el siguiente es el anfitrión;
//   6. el noveno jugador → "La sala está llena";
//   7. el catálogo de recorridos: metadatos válidos, Pradera primero y disponible, los vacíos no.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { C2S, S2C } from '../shared/protocol.js';
import { CHAT_MAX, CHAT_BURST } from '../shared/players.js';
import { COURSES, COURSE_THEMES, courseStats, isCourseAvailable } from '../shared/courses/index.js';
import { defaultLobbySettings } from '../shared/lobbySettings.js';

const PORT = 3198;
// Un recorrido que aún no tiene hoyos ("próximamente"): elegirlo tiene que fallar (desde el 23a, ninguno)
const EMPTY_COURSE = Object.values(COURSES).find((course) => !isCourseAvailable(course))?.id;
const RECONNECT_MS = 400;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(condition, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

const results = [];
function check(name, problems, detail = '') {
  const ok = problems.length === 0;
  results.push(ok);
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
  for (const problem of problems) console.log(`         - ${problem}`);
}

// --- Servidor ---
const server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--reconexion', String(RECONNECT_MS), '--escala-tiempo', '0.2'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOutput = '';
server.stdout.on('data', (chunk) => (serverOutput += chunk));
server.stderr.on('data', (chunk) => (serverOutput += chunk));
const clients = [];
function finish() {
  for (const client of clients) client.socket.disconnect();
  server.kill();
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} de ${results.length} pruebas OK\n`);
  process.exit(failed === 0 ? 0 : 1);
}
console.log();
if (!(await waitFor(() => serverOutput.includes('Servidor listo'), 20000))) {
  console.log('No se ha podido arrancar el servidor:\n', serverOutput);
  check('arrancar el servidor', ['no arranca']);
  finish();
}

// --- Clientes ---
let keys = 0;
function connect() {
  const socket = io(`http://localhost:${PORT}`, { transports: ['websocket'], forceNew: true, reconnection: false });
  const client = { socket, lobby: null, game: null, chat: [], welcome: null, players: [], llave: `llave-de-prueba-${++keys}` };
  socket.on(S2C.GAME, (game) => (client.game = game));
  socket.on(S2C.LOBBY, (state) => (client.lobby = state));
  socket.on(S2C.CHAT, (message) => client.chat.push(message));
  socket.on(S2C.WELCOME, (welcome) => {
    client.welcome = welcome;
    socket.emit(C2S.READY); // "ya he construido el hoyo"
  });
  socket.on(S2C.PLAYERS, (players) => (client.players = players));
  clients.push(client);
  return client;
}
const join = (client, nombre, color) => new Promise((resolve) => client.socket.emit(C2S.JOIN, { nombre, color, llave: client.llave }, resolve));
const request = (client, type, data) => new Promise((resolve) => client.socket.emit(type, data, resolve));

// 1. Nombres y colores
const A = connect();
const B = connect();
const C = connect();
const joinA = await join(A, 'Ana', 'rojo');
const joinB = await join(B, 'ana', 'azul');
const joinC1 = await join(C, 'Carla', 'rojo');
const joinC2 = await join(C, 'Carla', 'verde');
{
  const problems = [];
  if (!joinA.ok) problems.push(`Ana no ha podido entrar: ${joinA.detail}`);
  if (joinB.nombre !== 'ana (2)') problems.push(`el segundo "ana" se llama "${joinB.nombre}"`);
  if (joinC1.ok || joinC1.error !== 'color') problems.push('se ha aceptado un color ocupado');
  if (!joinC2.ok) problems.push(`Carla con color libre no ha podido entrar: ${joinC2.detail}`);
  check('1. Nombre repetido → "Nombre (2)"; color ocupado → rechazado', problems, `"${joinB.nombre}"; color ocupado: "${joinC1.detail}"`);
}

// 2. Anfitrión y ajustes
await waitFor(() => C.lobby?.jugadores.length === 3);
{
  const problems = [];
  if (A.lobby.anfitrion !== joinA.you) problems.push('Ana (la primera) no es la anfitriona');
  const notHost = await request(B, C2S.SETTINGS, { maxStrokes: 10 });
  if (notHost.ok) problems.push('un no-anfitrión ha cambiado los ajustes');
  B.socket.emit(C2S.START);
  await sleep(300);
  if (B.lobby.estado !== 'sala') problems.push('un no-anfitrión ha empezado la partida');
  for (const bad of [{ maxStrokes: 50 }, { maxStrokes: 4 }, { holeTime: 61 }, { resetPenalty: 'sí' }, { course: 'lab' }, ...(EMPTY_COURSE ? [{ course: EMPTY_COURSE }] : []), { trampa: 1 }]) {
    const result = await request(A, C2S.SETTINGS, bad);
    if (result.ok) problems.push(`se ha aceptado un ajuste no válido: ${JSON.stringify(bad)}`);
  }
  // Desde el 23a ya no queda ningún recorrido vacío: solo se prueba si lo hay
  const soon = EMPTY_COURSE ? await request(A, C2S.SETTINGS, { course: EMPTY_COURSE }) : null;
  if (soon && (soon.ok || !String(soon.error).includes('no está disponible'))) problems.push(`un recorrido vacío debería dar "aún no está disponible" y dio ${JSON.stringify(soon)}`);
  const good = await request(A, C2S.SETTINGS, { maxStrokes: 10, resetPenalty: true });
  if (!good.ok) problems.push(`no se ha aceptado un ajuste válido: ${good.error}`);
  await waitFor(() => B.lobby?.ajustes.maxStrokes === 10);
  if (B.lobby.ajustes.maxStrokes !== 10 || !C.lobby.ajustes.resetPenalty) problems.push('los demás no ven los ajustes nuevos');
  check('2. Anfitrión: solo él cambia ajustes y empieza; ajustes no válidos rechazados', problems, 'los demás ven golpes máximos = 10');
}

// 3. Chat
{
  const problems = [];
  await sleep(1600); // que el "cubo" de mensajes de B esté lleno
  const long = 'x'.repeat(200);
  const before = C.chat.length;
  await request(B, C2S.CHAT, { texto: long });
  await waitFor(() => C.chat.length > before);
  const received = C.chat.at(-1);
  if (!received || received.texto.length !== CHAT_MAX) problems.push(`el mensaje largo llega con ${received?.texto.length} caracteres`);
  if (received?.nombre !== joinB.nombre || received?.sistema) problems.push('el mensaje no lleva el nombre de quien lo envía');
  if (!A.chat.some((m) => m.texto === received?.texto)) problems.push('no le ha llegado a todos');
  await sleep(1600);
  const countBefore = A.chat.filter((m) => m.id === joinB.you).length;
  const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => request(B, C2S.CHAT, { texto: `hola ${i}` })));
  await sleep(300);
  const accepted = replies.filter((r) => r.ok).length;
  const delivered = A.chat.filter((m) => m.id === joinB.you).length - countBefore;
  if (accepted !== CHAT_BURST || delivered !== CHAT_BURST) problems.push(`de 10 mensajes seguidos se han aceptado ${accepted} y llegado ${delivered} (se esperaban ${CHAT_BURST})`);
  check('3. Chat: llega a todos, recortado a 120 y con límite de mensajes', problems, `${received?.texto.length} caracteres; de 10 seguidos pasan ${delivered}`);
}

// 4. Empezar y reconexión
{
  const problems = [];
  A.socket.emit(C2S.START);
  await waitFor(() => A.welcome && B.welcome && C.welcome);
  await waitFor(() => A.game?.estado === 'jugando', 8000); // tras la presentación del hoyo
  if (A.lobby.estado !== 'jugando') problems.push('la partida no ha pasado a "jugando"');
  if (!A.welcome || !B.welcome || !C.welcome) problems.push('no todos han recibido la bienvenida al hoyo');
  if (C.welcome?.config.maxStrokes !== 10) problems.push('las reglas del hoyo no usan los golpes máximos de la sala');
  // Carla golpea y se desconecta
  C.socket.emit(C2S.SHOT, { dir: { x: 0, z: -1 }, velocidad: 2 });
  await waitFor(() => C.players.find((p) => p.id === joinC2.you)?.strokes === 1);
  C.socket.disconnect();
  await sleep(100);
  // Vuelve con la misma llave (antes de que pase el tiempo de reconexión)
  const C2 = connect();
  C2.llave = C.llave;
  const back = await join(C2, 'Otro nombre', 'rosa');
  await waitFor(() => C2.welcome);
  const strokes = C2.welcome?.players.find((p) => p.id === back.you)?.strokes;
  if (!back.ok || !back.resumed) problems.push('no ha recuperado su jugador');
  if (back.you !== joinC2.you || back.color !== 'verde' || back.nombre !== 'Carla') problems.push(`vuelve como ${back.you} "${back.nombre}" ${back.color}`);
  if (strokes !== 1) problems.push(`tiene ${strokes} golpes, se esperaba 1`);
  check('4. Empezar → todos juegan; reconexión con la misma llave → mismo jugador', problems, `vuelve como "${back.nombre}" (${back.color}) con ${strokes} golpe`);
}

// 5. La anfitriona se va
{
  const problems = [];
  A.socket.disconnect();
  await sleep(150);
  if (B.lobby.anfitrion !== joinA.you) problems.push('ha cambiado de anfitrión antes de tiempo');
  if (!B.lobby.jugadores.find((p) => p.id === joinA.you && !p.conectado)) problems.push('Ana no aparece como desconectada');
  await waitFor(() => B.lobby.anfitrion === joinB.you, RECONNECT_MS + 2000);
  if (B.lobby.anfitrion !== joinB.you) problems.push('el siguiente más antiguo no es el nuevo anfitrión');
  if (B.lobby.jugadores.some((p) => p.id === joinA.you)) problems.push('Ana sigue en la sala');
  if (!B.chat.some((m) => m.sistema && m.texto.includes('nuevo anfitrión'))) problems.push('no ha llegado el aviso del sistema');
  check('5. La anfitriona se va → pasado el tiempo, el siguiente es el anfitrión', problems, `nuevo anfitrión: "${joinB.nombre}"`);
}

// 6. Sala llena: ahora hay 2 (ana (2) y Carla); entran 6 más y el noveno no cabe
{
  const problems = [];
  const colors = ['rojo', 'naranja', 'amarillo', 'cian', 'morado', 'rosa'];
  for (let i = 0; i < 6; i++) {
    const result = await join(connect(), `Jugador${i}`, colors[i]);
    if (!result.ok) problems.push(`el jugador ${i + 3} no ha podido entrar: ${result.detail}`);
  }
  const ninth = await join(connect(), 'Noveno', 'azul');
  if (ninth.ok || ninth.error !== 'llena') problems.push(`el noveno ha recibido ${JSON.stringify(ninth)}`);
  check('6. El noveno jugador → "La sala está llena"', problems, `"${ninth.detail}"`);
}

// 7. Catálogo de recorridos
{
  const problems = [];
  const list = Object.values(COURSES);
  if (list[0].id !== 'pradera') problems.push(`el primero es "${list[0].id}", tiene que ser pradera`);
  if (defaultLobbySettings().course !== 'pradera' || !isCourseAvailable(COURSES.pradera)) problems.push('pradera no es el recorrido por defecto o no está disponible');
  for (const course of list) {
    if (COURSES[course.id] !== course) problems.push(`"${course.id}" no coincide con su clave`);
    if (!course.nombre || !course.descripcion) problems.push(`"${course.id}" sin nombre o descripción`);
    if (!COURSE_THEMES.includes(course.tema)) problems.push(`"${course.id}": tema "${course.tema}" desconocido`);
    if (!Number.isInteger(course.dificultad) || course.dificultad < 1 || course.dificultad > 5) problems.push(`"${course.id}": dificultad ${course.dificultad} fuera de 1-5`);
    if (!Array.isArray(course.hoyos)) problems.push(`"${course.id}": hoyos no es una lista`);
    // Un recorrido con hoyos tiene que tenerlos todos bien (par > 0); uno vacío no es jugable
    const stats = courseStats(course);
    if (course.hoyos.length > 0 && (!isCourseAvailable(course) || stats.par <= 0)) problems.push(`"${course.id}" tiene un hoyo que no existe`);
    if (course.hoyos.length === 0 && isCourseAvailable(course)) problems.push(`"${course.id}" está vacío pero figura como disponible`);
  }
  const stats = courseStats(COURSES.pradera);
  const empty = list.filter((course) => !isCourseAvailable(course)).length;
  check('7. Catálogo de recorridos: metadatos válidos; Pradera disponible; los vacíos, "próximamente"', problems, `pradera: ${stats.hoyos} hoyos, par ${stats.par}; ${empty} próximamente`);
}

finish();
