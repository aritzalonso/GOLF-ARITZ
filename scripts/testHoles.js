// Pruebas de TODOS los hoyos: ¿se puede embocar de verdad? Uso: npm run test:holes
//
// Para cada hoyo de cada recorrido (y los sueltos de shared/holes/, como el laboratorio):
//   A. Putts: desde 8 direcciones alrededor de la copa, a 0,5, 1 y 2 m, con 3 velocidades suaves,
//      con la física Y las reglas (como en el servidor). La mayoría tienen que entrar, y ninguno
//      puede acabar "fuera" estando ya dentro de la copa.
//   B. La copa es alcanzable: nada tapa el agujero ni se mete en él (terreno, paredes,
//      obstáculos) y el sensor está en el fondo.
//   C. Red de seguridad: una bola parada con el centro dentro del radio de la copa se emboca.
// Y además:
//   D. El flujo real de la partida (servidor + cliente falso): en cada hoyo del recorrido, uno
//      detrás de otro, se coloca la bola cerca de la copa y se emboca con un putt de verdad.

import { spawn } from 'node:child_process';
import RAPIER from '@dimforge/rapier3d-compat';
import { io } from 'socket.io-client';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { HOLES, getHole } from '../shared/holes/index.js';
import { COURSES } from '../shared/courses/index.js';
import { C2S, S2C } from '../shared/protocol.js';
import { BALL_RADIUS, CUP_RADIUS, CUP_DEPTH } from '../shared/constants.js';

const DISTANCES = [0.5, 1, 2];
const SPEED_FACTORS = [1.6, 2, 2.4]; // velocidad = factor × √distancia (m/s): de "llega justo" a "con alegría"
const DIRECTIONS = 8;
const MIN_HOLED = 0.7; // al menos el 70 % de los putts válidos entran…
const MIN_HOLED_CLOSE = 0.9; // …y el 90 % de los de 0,5 m
const TERRAIN_GAP = 0.05; // el terreno, al menos 5 cm por debajo del fondo de la copa

await RAPIER.init();

// Hoyos a probar: los de los recorridos, en orden, y después los sueltos
const courseHoles = [...new Set(Object.values(COURSES).flatMap((c) => c.hoyos))];
const holeIds = [...courseHoles, ...Object.keys(HOLES).filter((id) => !courseHoles.includes(id))];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

// --- A. Putts ---

// Simula un hoyo con física + reglas, como el servidor
function createHoleSim(holeId) {
  const data = getHole(holeId);
  const course = buildCourse(data);
  const physics = createPhysics(RAPIER, course);
  const rules = createHoleRules(physics, course, data, { maxStrokes: 999, resetPenalty: false });
  rules.addPlayer('p1');
  rules.drainEvents();
  const dt = physics.params.PHYSICS_STEP;
  const sim = { data, course, physics, rules, lastPosition: null };
  sim.ball = () => physics.getBallState('p1');
  // Avanza hasta `seconds` (o hasta que stopWhen diga basta) y devuelve los eventos de las reglas.
  // lastPosition: dónde estaba la bola en el último paso en que existía (al salir "fuera", las
  // reglas la quitan de la física)
  sim.run = (seconds, stopWhen = () => false) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      const before = sim.ball()?.position;
      if (before) sim.lastPosition = { x: before.x, y: before.y, z: before.z };
      rules.step(dt);
      events.push(...rules.drainEvents());
      if (stopWhen(events)) break;
    }
    return events;
  };
  return sim;
}

const horizontal = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ¿Vale esta salida? Tiene que quedarse parada sobre el suelo, a la altura de la copa, y el camino
// recto hasta la copa no puede chocar con nada (pared, seta…). Devuelve null si vale, o el motivo.
function invalidStart(sim, start) {
  const { physics, rules, run, ball } = sim;
  const cup = sim.course.hole.position;
  // Cada salida empieza limpia, sin restos del putt anterior (embocada, reapareciendo…)
  rules.removePlayer('p1');
  rules.addPlayer('p1');
  physics.placeBall('p1', start);
  run(0.6);
  rules.drainEvents();
  const b = ball();
  if (!b) return 'fuera';
  if (!b.stopped || b.surface !== 'suelo') return `no se para en el suelo (${b.surface}, ${b.stopped ? 'parada' : 'moviéndose'})`;
  if (horizontal(b.position, start) > 0.05 || Math.abs(b.position.y - (cup.y + BALL_RADIUS)) > 0.05) return 'otra altura';
  const distance = horizontal(b.position, cup);
  const dir = { x: (cup.x - b.position.x) / distance, y: 0, z: (cup.z - b.position.z) / distance };
  // Bola un poco más pequeña y elevada: no roza el suelo, pero sí choca con paredes y obstáculos
  const hit = physics.query.castBall({ x: b.position.x, y: b.position.y + 0.03, z: b.position.z }, dir, distance, BALL_RADIUS - 0.02);
  if (hit && hit.tag !== 'suelo' && hit.tag !== 'copa') return `camino tapado (${hit.obstacle ? 'obstáculo' : hit.tag})`;
  return null;
}

// Un putt hacia la copa: 'E' embocada, 'F' fuera (con motivo), '.' no entra
function putt(sim, speed) {
  const { rules, run, ball } = sim;
  const cup = sim.course.hole.position;
  const b = ball();
  const distance = horizontal(b.position, cup);
  rules.hit('p1', { x: (cup.x - b.position.x) / distance, z: (cup.z - b.position.z) / distance }, speed);
  const events = run(8, (evs) => evs.some((e) => e.type === 'embocada' || e.type === 'fuera') || (ball()?.stopped ?? true));
  if (events.some((e) => e.type === 'embocada')) return { code: 'E' };
  const out = events.find((e) => e.type === 'fuera');
  if (out) {
    const at = sim.lastPosition;
    const insideCup = horizontal(at, cup) < CUP_RADIUS + BALL_RADIUS && at.y < cup.y;
    run(1.2); // que reaparezca
    return { code: 'F', reason: out.reason, insideCup };
  }
  return { code: '.' };
}

function testPutts(holeId) {
  const sim = createHoleSim(holeId);
  const cup = sim.course.hole.position;
  const problems = [];
  const table = [];
  const count = { valid: 0, holed: 0, closeValid: 0, closeHoled: 0 };
  const outInCup = new Map(); // motivo → veces que una bola dentro de la copa acabó "fuera"
  const skipped = new Map(); // motivo → salidas no válidas
  let goodShot = null; // un putt que entra, para la prueba del flujo real
  for (const distance of DISTANCES) {
    const cells = [];
    for (let k = 0; k < DIRECTIONS; k++) {
      const angle = (k / DIRECTIONS) * Math.PI * 2; // 0 = norte, en sentido horario
      const start = { x: cup.x + Math.sin(angle) * distance, y: cup.y + BALL_RADIUS + 0.01, z: cup.z - Math.cos(angle) * distance };
      const invalid = invalidStart(sim, start);
      if (invalid) {
        skipped.set(invalid, (skipped.get(invalid) ?? 0) + 1);
        cells.push(' –  ');
        continue;
      }
      let cell = '';
      for (const factor of SPEED_FACTORS) {
        if (invalidStart(sim, start)) {
          cell += '–';
          continue;
        }
        const speed = factor * Math.sqrt(distance);
        const result = putt(sim, speed);
        cell += result.code;
        count.valid++;
        if (distance === DISTANCES[0]) count.closeValid++;
        if (result.code === 'E') {
          count.holed++;
          if (distance === DISTANCES[0]) count.closeHoled++;
          goodShot ??= { start, speed };
        }
        if (result.insideCup) outInCup.set(result.reason, (outInCup.get(result.reason) ?? 0) + 1);
      }
      cells.push(cell.padEnd(4));
    }
    table.push(`      ${String(distance).padStart(3)} m │ ${cells.join(' ')}`);
  }
  if (skipped.size) table.push(`      no válidas: ${[...skipped].map(([reason, n]) => `${n} × ${reason}`).join(', ')}`);
  sim.physics.dispose();

  const ratio = count.valid ? count.holed / count.valid : 0;
  const closeRatio = count.closeValid ? count.closeHoled / count.closeValid : 0;
  if (count.valid === 0) problems.push('no hay ninguna salida válida alrededor de la copa');
  if (ratio < MIN_HOLED) problems.push(`solo entran ${count.holed} de ${count.valid} putts (${pct(ratio)}; mínimo ${pct(MIN_HOLED)})`);
  if (closeRatio < MIN_HOLED_CLOSE) problems.push(`a 0,5 m solo entran ${count.closeHoled} de ${count.closeValid} (mínimo ${pct(MIN_HOLED_CLOSE)})`);
  for (const [reason, times] of outInCup) problems.push(`${times} putts acabaron "fuera" por '${reason}' estando ya dentro de la copa`);
  return { problems, table, info: `${count.holed}/${count.valid} embocados (${pct(ratio)})`, goodShot };
}
const pct = (r) => `${Math.round(r * 100)} %`;

// --- B. La copa es alcanzable ---

function testCupReachable(holeId) {
  const data = getHole(holeId);
  const course = buildCourse(data);
  const physics = createPhysics(RAPIER, course);
  const cup = course.hole.position;
  const bottom = cup.y - CUP_DEPTH;
  const problems = [];
  const dt = physics.params.PHYSICS_STEP;
  physics.step(dt); // Rapier prepara las consultas (rayos, formas) en el primer paso
  // Los obstáculos se mueven: se mira en varios momentos (cada medio segundo durante 8 s)
  for (let sample = 0; sample < 16; sample++) {
    // Rayos verticales dentro del agujero: lo primero que tocan tiene que ser la copa
    for (const r of [0, 0.08, CUP_RADIUS - 0.03]) {
      for (let k = 0; k < (r ? 8 : 1); k++) {
        const angle = (k / 8) * Math.PI * 2;
        const x = cup.x + Math.cos(angle) * r;
        const z = cup.z + Math.sin(angle) * r;
        const hit = physics.query.ray({ x, y: cup.y + 2, z }, { x: 0, y: -1, z: 0 }, 3);
        if (!hit || hit.tag !== 'copa' || hit.obstacle) {
          problems.push(`t=${(sample * 0.5).toFixed(1)} s: un rayo en (${x.toFixed(2)}, ${z.toFixed(2)}) toca ${hit ? `'${hit.tag}'${hit.obstacle ? ' (obstáculo)' : ''}` : 'nada'} en vez de la copa`);
        }
        // Debajo del fondo de la copa: el terreno, a una distancia prudente
        const below = physics.query.ray({ x, y: bottom - 0.001, z }, { x: 0, y: -1, z: 0 }, TERRAIN_GAP);
        if (below) problems.push(`'${below.tag}' a menos de ${TERRAIN_GAP * 100} cm por debajo del fondo de la copa (en (${x.toFixed(2)}, ${z.toFixed(2)}))`);
      }
    }
    // Nada se mete en el agujero ni justo encima (hasta 40 cm), salvo la propia copa
    const intruders = physics.query
      .inCylinder({ x: cup.x, y: cup.y + 0.2, z: cup.z }, CUP_RADIUS - 0.01, 0.19)
      .filter((c) => c.tag !== 'copa' && c.tag !== 'suelo');
    const intrudersBelow = physics.query
      .inCylinder({ x: cup.x, y: bottom + CUP_DEPTH / 2, z: cup.z }, CUP_RADIUS - 0.01, CUP_DEPTH / 2 - 0.01)
      .filter((c) => c.tag !== 'copa');
    for (const c of [...intruders, ...intrudersBelow]) problems.push(`t=${(sample * 0.5).toFixed(1)} s: '${c.tag}'${c.obstacle ? ' (obstáculo)' : ''} se mete en el agujero`);
    for (let i = 0; i < 60; i++) physics.step(dt);
  }
  // El sensor tiene que estar en el fondo: una bola dejada caer en el centro se emboca
  physics.addBall('b', { x: cup.x, y: cup.y + 0.3, z: cup.z });
  physics.dropBall('b', { x: cup.x, y: cup.y + 0.3, z: cup.z });
  let holed = false;
  for (let i = 0; i < 240 && !holed; i++) {
    physics.step(dt);
    holed = physics.drainEvents().some((e) => e.type === 'embocada');
  }
  if (!holed) problems.push('una bola dejada caer en el centro de la copa no se emboca (¿sensor?)');
  physics.dispose();
  return { problems: [...new Set(problems)].slice(0, 6), info: holed ? 'copa despejada, sensor en el fondo' : '' };
}

// --- C. Red de seguridad: parada en el borde, con el centro dentro de la copa ---

function testLipSafetyNet(holeId) {
  const data = getHole(holeId);
  const course = buildCourse(data);
  const physics = createPhysics(RAPIER, course);
  const cup = course.hole.position;
  // Sin gravedad, la bola se queda flotando "parada" sobre el agujero, a la altura del césped:
  // la única forma de embocar es la red de seguridad
  physics.params.GRAVITY = 0;
  physics.applyParams();
  physics.addBall('b', { x: cup.x + CUP_RADIUS - 0.04, y: cup.y + BALL_RADIUS, z: cup.z });
  let holed = false;
  for (let i = 0; i < 120 && !holed; i++) {
    physics.step(physics.params.PHYSICS_STEP);
    holed = physics.drainEvents().some((e) => e.type === 'embocada');
  }
  physics.dispose();
  return { problems: holed ? [] : ['una bola parada con el centro dentro de la copa no se emboca'], info: holed ? 'embocada' : '' };
}

// --- D. Flujo real de la partida ---

async function testRealFlow(goodShots) {
  const port = 3180;
  const server = spawn(process.execPath, ['server/index.js', '--port', String(port), '--silencioso', '--escala-tiempo', '0.2'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  server.stdout.on('data', (chunk) => (output += chunk));
  server.stderr.on('data', (chunk) => (output += chunk));
  const problems = [];
  const done = [];
  try {
    if (!(await waitFor(() => output.includes('Servidor listo'), 20000))) throw new Error(`el servidor no arranca:\n${output}`);
    const socket = io(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false });
    const client = { game: null, events: [], players: [] };
    socket.on(S2C.GAME, (game) => (client.game = game));
    socket.on(S2C.WELCOME, (welcome) => {
      client.players = welcome.players;
      socket.emit(C2S.READY);
    });
    socket.on(S2C.PLAYERS, (players) => (client.players = players));
    socket.on(S2C.EVENT, (event) => client.events.push(event));
    const reply = await new Promise((resolve) => socket.emit(C2S.JOIN, { nombre: 'Prueba', color: 'rojo', llave: 'llave-test-holes' }, resolve));
    socket.emit(C2S.START);
    const holes = COURSES[client.game?.recorrido]?.hoyos ?? Object.values(COURSES)[0].hoyos;
    for (let index = 0; index < holes.length; index++) {
      if (!(await waitFor(() => client.game?.estado === 'jugando' && client.game.hoyo === index, 15000))) {
        problems.push(`no empieza el hoyo ${index + 1}`);
        break;
      }
      const holeId = client.game.holeId;
      const shot = goodShots.get(holeId);
      if (!shot) {
        problems.push(`${holeId}: no hay ningún putt que entre en la prueba A`);
        break;
      }
      const cup = buildCourse(getHole(holeId)).hole.position;
      socket.emit(C2S.DEBUG_PLACE, shot.start);
      await sleep(600); // que se asiente
      const distance = horizontal(shot.start, cup);
      client.events.length = 0;
      socket.emit(C2S.SHOT, { dir: { x: (cup.x - shot.start.x) / distance, z: (cup.z - shot.start.z) / distance }, velocidad: shot.speed });
      const holed = await waitFor(() => client.events.some((e) => e.type === 'embocada' && e.id === reply.you), 8000);
      if (!holed) {
        const seen = client.events.map((e) => e.type + (e.reason ? `:${e.reason}` : '')).join(', ');
        problems.push(`hoyo ${index + 1} (${holeId}): el putt no entra en la partida (eventos: ${seen || 'ninguno'})`);
      } else done.push(holeId);
      if (!(await waitFor(() => client.game?.estado === 'resultados', 8000))) {
        problems.push(`hoyo ${index + 1}: no se pasa a resultados`);
        break;
      }
      socket.emit(C2S.NEXT);
    }
    socket.close();
  } catch (error) {
    problems.push(`error: ${error.message}`);
  }
  server.kill();
  return { problems, info: done.length ? `embocado en ${done.join(' → ')}` : '' };
}

// --- Ejecutar ---

let failures = 0;
let total = 0;
const report = (name, result) => {
  total++;
  const ok = result.problems.length === 0;
  if (!ok) failures++;
  console.log(`  ${ok ? 'OK   ' : 'FALLO'}  ${name}${result.info ? `  (${result.info})` : ''}`);
  for (const problem of result.problems) console.log(`           - ${problem}`);
};

console.log(`\nPutts: ${DIRECTIONS} direcciones (empezando por el norte, en sentido horario) × ${DISTANCES.join(' / ')} m × velocidades ${SPEED_FACTORS.map((f) => `${f}·√d`).join(', ')} m/s`);
console.log('E = embocada, . = no entra, F = fuera, – = salida no válida (fuera del suelo o camino tapado)');
const goodShots = new Map();
for (const holeId of holeIds) {
  const data = getHole(holeId);
  console.log(`\n${holeId} · ${data.nombre} (par ${data.par})`);
  const putts = testPutts(holeId);
  for (const line of putts.table) console.log(line);
  if (putts.goodShot) goodShots.set(holeId, putts.goodShot);
  report('A. Putts alrededor de la copa', putts);
  report('B. La copa es alcanzable', testCupReachable(holeId));
  report('C. Red de seguridad (parada en el borde)', testLipSafetyNet(holeId));
}
console.log('\nFlujo real de la partida');
report('D. Embocar en cada hoyo del recorrido, uno detrás de otro', await testRealFlow(goodShots));

console.log(`\n${total - failures} de ${total} pruebas OK\n`);
process.exit(failures ? 1 : 0);
