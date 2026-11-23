// Pruebas de TODOS los hoyos: ¿se puede embocar de verdad? Uso:
//   npm run test:holes                    → todo (tarda unos minutos)
//   npm run test:holes -- hole01          → solo las pruebas A–G de ese hoyo (o de varios)
//   npm run test:holes -- --solo-flujo    → solo la prueba D (el flujo real de la partida)
//   npm run test:holes -- --ventanas      → además, la J en todos (lenta; con un hoyo elegido va sola)
//
// Para cada hoyo de cada recorrido (y los sueltos de shared/holes/, como el laboratorio):
//   A. Putts: desde 8 direcciones alrededor de la copa, a 0,5, 1 y 2 m, con 3 velocidades suaves,
//      con la física Y las reglas (como en el servidor). La mayoría tienen que entrar, y ninguno
//      puede acabar "fuera" estando ya dentro de la copa.
//   B. La copa es alcanzable: nada tapa el agujero ni se mete en él (terreno, paredes,
//      obstáculos) y el sensor está en el fondo.
//   C. Red de seguridad: una bola parada con el centro dentro del radio de la copa se emboca.
//   E. Ruta de prueba (rutaPrueba del hoyo, y rutaAlternativa y rutaAtajo si las hay): jugada desde la salida, cada
//      golpe cuando la bola se para, tiene que embocar en par golpes o menos. En los hoyos con
//      obstáculos móviles, también esperando 0,3 s y 1 s antes de cada golpe (la fase de los
//      obstáculos cambia: una ruta que solo sale a la primera es de chiripa). En los demás ya no
//      hace falta: el reposo es idéntico (prueba I).
//   I. Reposo idéntico (hoyos sin obstáculos móviles): los golpes de la ruta dados 0,1 s, 1 s y
//      10 s después de pararse la bola acaban EXACTAMENTE en el mismo sitio (bit a bit).
//   F. Ventana de fuerza de cada salto de esas rutas ("62 %–78 % de fuerza"); AVISO si mide
//      menos del 5 % o más del 40 %.
//   G. Atajos: 400 golpes al azar desde la salida; AVISO si alguno emboca de un golpe sin ser un
//      atajo declarado en el hoyo (atajos: [{ nombre, angulo: [a, b], fuerza: [f1, f2] }]).
//   H. (laboratorio) Uniones limpias: la bola rueda a 3 y 4 m/s por los carriles de la joroba, la
//      curva peraltada, la pasarela, el medio tubo y el tubo sin dar ni un bote.
//   J. (con un hoyo elegido o con --ventanas) Ventanas del camino seguro: la de FUERZA de cada golpe
//      (prompt 16b; AVISO si < 15 %) y la de TIEMPO de cada golpe con momento (prompt 17b: se golpea
//      en 40 instantes del ciclo; FALLO si el tramo seguido bueno mide < 25 % del ciclo). Prompt 18a:
//      también para la ruta alternativa (rutaAlternativa), que es otro camino seguro.
// Y además:
//   D. El flujo real de la partida (servidor + cliente falso), en los hoyos del recorrido uno
//      detrás de otro: si el hoyo tiene ruta de prueba, se juega entera (cada golpe al ver la bola
//      parada en las instantáneas) y tiene que embocar en par o menos; si no, se coloca la bola
//      cerca de la copa y se emboca con un putt de verdad.

import { spawn } from 'node:child_process';
import RAPIER from '@dimforge/rapier3d-compat';
import { io } from 'socket.io-client';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { HOLES, getHole } from '../shared/holes/index.js';
import { COURSES, isCourseAvailable } from '../shared/courses/index.js';
import { C2S, S2C } from '../shared/protocol.js';
import { BALL_RADIUS, CUP_RADIUS, CUP_DEPTH } from '../shared/constants.js';
import { playShots, describeShot, jumpWindow, randomHoleInOnes, directionOf, aimShot, rollingBounces, hasMovingObstacles, inMoment } from './holeRoutes.js';

const DISTANCES = [0.5, 1, 2];
const SPEED_FACTORS = [1.6, 2, 2.4]; // velocidad = factor × √distancia (m/s): de "llega justo" a "con alegría"
const DIRECTIONS = 8;
const MIN_HOLED = 0.7; // al menos el 70 % de los putts válidos entran…
const MIN_HOLED_CLOSE = 0.9; // …y el 90 % de los de 0,5 m
const TERRAIN_GAP = 0.05; // el terreno, al menos 5 cm por debajo del fondo de la copa

await RAPIER.init();

// Hoyos a probar: los de los recorridos, en orden, y después los sueltos
const courseHoles = [...new Set(Object.values(COURSES).flatMap((c) => c.hoyos))];
const allHoleIds = [...courseHoles, ...Object.keys(HOLES).filter((id) => !courseHoles.includes(id))];
const args = process.argv.slice(2);
const onlyFlow = args.includes('--solo-flujo');
const chosen = args.filter((a) => !a.startsWith('--'));
const holeIds = chosen.length ? allHoleIds.filter((id) => chosen.includes(id)) : allHoleIds;
const runFlow = onlyFlow || chosen.length === 0;
// J (ventanas de cada golpe del camino seguro) es lenta: solo con un hoyo elegido o con --ventanas
const runShotWindows = !onlyFlow && (chosen.length > 0 || args.includes('--ventanas'));
const SAFE_WINDOW = 15; // regla del prompt 16b: cada golpe del camino seguro, ventana ≥ 15 %
const SAFE_TIME = 25; // regla del prompt 17b: con momento, ventana de tiempo ≥ 25 % del ciclo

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

// --- E, F y G. Rutas de prueba, ventanas de los saltos y atajos ---

const ROUTES = [
  ['rutaPrueba', 'ruta de prueba'],
  ['rutaAlternativa', 'ruta alternativa'], // prompt 18a: otro camino seguro (la noria de valle3)
  ['rutaAtajo', 'ruta del atajo'],
];
const ROUTE_WAITS = [0.3, 1]; // s de espera de más antes de cada golpe
const WINDOW_MIN = 5;
const WINDOW_MAX = 40;

function testRoutes(holeId) {
  const data = getHole(holeId);
  const results = [];
  for (const [field, label] of ROUTES) {
    if (!data[field]) continue;
    const played = playShots(data, data[field]);
    const lines = played.shots.map((shot, i) => `${i + 1}. ${describeShot(shot)}`);
    const problems = [];
    if (played.status !== 'embocado') problems.push(`no emboca (${played.status}) con los ${data[field].length} golpes`);
    else if (played.strokes > data.par) problems.push(`emboca en ${played.strokes} golpes, más que el par (${data.par})`);
    for (const wait of hasMovingObstacles(data) ? ROUTE_WAITS : []) {
      const again = playShots(data, data[field], { wait });
      if (again.status === 'embocado' && again.strokes <= data.par) continue;
      problems.push(`esperando ${wait} s antes de cada golpe no emboca en par: ${again.shots.map((shot, i) => `${i + 1}. ${describeShot(shot)}`).join(' · ')}`);
    }
    results.push({ label, lines, problems, info: played.status === 'embocado' ? `emboca en ${played.strokes} (par ${data.par})` : '' });
  }
  return results;
}

// --- J. Ventana de cada golpe del camino seguro (prompt 16b) ---
// Para cada golpe de la ruta de prueba con fuerza propia (no los putts automáticos) se prueba la
// fuerza del 5 al 100 % (de 2,5 en 2,5) dejando el resto de la ruta igual: vale si la ruta sigue
// embocando en par o menos. La ventana es el tramo seguido que incluye la fuerza de la ruta.
function testShotWindows(holeId, field = 'rutaPrueba') {
  const data = getHole(holeId);
  const route = data[field] ?? [];
  const lines = [];
  const warnings = [];
  const widths = []; // anchos de ventana de fuerza (prompt 23b: para la comprobación K)
  route.forEach((shot, index) => {
    if (shot.velocidad === undefined) return;
    const works = (percent) => {
      const shots = route.map((s, j) => (j === index ? { ...s, velocidad: percent / 10 } : s));
      const r = playShots(data, shots);
      return r.holedAt !== null && r.strokes <= data.par;
    };
    const center = Math.min(100, Math.max(5, Math.round((shot.velocidad * 10) / 2.5) * 2.5));
    if (!works(center)) {
      warnings.push(`J. golpe ${index + 1}: con la fuerza de la ruta (${center} %) no emboca en par`);
      return;
    }
    let from = center;
    let to = center;
    while (from - 2.5 >= 5 && works(from - 2.5)) from -= 2.5;
    while (to + 2.5 <= 100 && works(to + 2.5)) to += 2.5;
    const width = to - from + 2.5; // cada prueba representa un tramo de 2,5 %
    const text = `golpe ${index + 1}${shot.momento ? ' (con momento)' : ''}: ${from} %–${to} % (${width} %)`;
    lines.push(text);
    widths.push(width);
    if (width < SAFE_WINDOW) warnings.push(`J. ${text}: menos del ${SAFE_WINDOW} % (camino seguro)`);
  });
  return { lines, warnings, widths, timing: testShotTiming(data, route) };
}

// --- J de tiempo (prompt 17b) ---
// Para cada golpe con `momento`, con la fuerza de la ruta, se prueba a golpear en TIME_STEPS
// instantes del ciclo (en vez de en el tramo de la ruta): vale si la ruta sigue embocando en par o
// menos. La ventana es el tramo seguido de instantes buenos que contiene el inicio del momento de la
// ruta (el ciclo da la vuelta). FALLA si mide menos del 25 % del ciclo.
const TIME_STEPS = 40;
function testShotTiming(data, route) {
  const lines = [];
  const problems = [];
  const percents = [];
  route.forEach((shot, index) => {
    if (!shot.momento) return;
    const { periodo, desde } = shot.momento;
    const ok = [];
    for (let k = 0; k < TIME_STEPS; k++) {
      const d = (k / TIME_STEPS) * periodo;
      const shots = route.map((s, j) => (j === index ? { ...s, momento: { periodo, desde: d, hasta: d + periodo / TIME_STEPS / 4 } } : s));
      const r = playShots(data, shots);
      ok.push(r.holedAt !== null && r.strokes <= data.par);
    }
    const start = Math.round((desde / periodo) * TIME_STEPS) % TIME_STEPS;
    let count = 0;
    let first = start;
    if (ok[start]) {
      count = 1;
      let last = start;
      while (count < TIME_STEPS && ok[(first - 1 + TIME_STEPS) % TIME_STEPS]) {
        first = (first - 1 + TIME_STEPS) % TIME_STEPS;
        count++;
      }
      while (count < TIME_STEPS && ok[(last + 1) % TIME_STEPS]) {
        last = (last + 1) % TIME_STEPS;
        count++;
      }
    }
    const seconds = (count * periodo) / TIME_STEPS;
    const percent = Math.round((100 * count) / TIME_STEPS);
    const from = ((first * periodo) / TIME_STEPS).toFixed(2);
    const text = `golpe ${index + 1}: ${count ? `desde ${from} s, ` : ''}${seconds.toFixed(2)} s de ${Number(periodo.toFixed(2))} s (${percent} %)`;
    lines.push(text);
    percents.push(percent);
    if (percent < SAFE_TIME) problems.push(`${text}: menos del ${SAFE_TIME} % del ciclo (camino seguro)`);
  });
  return { lines, problems, percents, info: lines.length ? `${lines.length} golpe(s) con momento` : 'sin golpes con momento' };
}

// --- K. El atajo es más estrecho que el camino seguro (prompt 23b) ---
// Tres medidas, para el primer golpe de cada ruta que lleva ángulo: la tolerancia de puntería (grados a cada lado en
// los que la ruta sigue emboca en par), la ventana de fuerza más estrecha de la ruta y la ventana de momento más
// estrecha. El atajo tiene que ser MÁS ESTRECHO que el camino seguro en alguna de las tres, y no puede ahorrar más de
// 2 golpes. Se imprime la tabla.
function aimTolerance(data, route) {
  const index = route.findIndex((shot) => shot.angulo !== undefined);
  if (index < 0) return null;
  const works = (delta) => {
    const shots = route.map((s, j) => (j === index ? { ...s, angulo: s.angulo + delta } : s));
    const r = playShots(data, shots);
    return r.holedAt !== null && r.strokes <= data.par;
  };
  if (!works(0)) return 0;
  let up = 0;
  let down = 0;
  while (up < 20 && works(up + 1)) up++;
  while (down < 20 && works(-(down + 1))) down++;
  return Math.min(up, down);
}
function testShortcutTightness(holeId) {
  const data = getHole(holeId);
  if (!data.rutaAtajo || !data.rutaPrueba) return null;
  const measure = (field) => {
    const w = testShotWindows(holeId, field);
    return {
      force: w.widths.length ? Math.min(...w.widths) : null,
      time: w.timing.percents.length ? Math.min(...w.timing.percents) : null,
      aim: aimTolerance(data, data[field]),
      strokes: playShots(data, data[field]).strokes,
    };
  };
  const safe = measure('rutaPrueba');
  const shortcut = measure('rutaAtajo');
  const problems = [];
  const narrower = [];
  if (shortcut.force !== null && safe.force !== null && shortcut.force < safe.force) narrower.push('fuerza');
  if (shortcut.time !== null && safe.time !== null && shortcut.time < safe.time) narrower.push('momento');
  if (shortcut.aim !== null && safe.aim !== null && shortcut.aim < safe.aim) narrower.push('puntería');
  if (narrower.length === 0) problems.push(`el atajo no es más estrecho que el camino seguro en nada (seguro: fuerza ${safe.force} %, momento ${safe.time ?? '—'} %, puntería ±${safe.aim}°; atajo: fuerza ${shortcut.force ?? '—'} %, momento ${shortcut.time ?? '—'} %, puntería ±${shortcut.aim}°)`);
  const saved = safe.strokes - shortcut.strokes;
  if (saved > 2) problems.push(`el atajo ahorra ${saved} golpes (máximo 2 en El Torneo)`);
  const fmt = (m) => `fuerza ${m.force ?? '—'} %, momento ${m.time ?? '—'} %, puntería ±${m.aim ?? '—'}°, ${m.strokes} golpes`;
  return { problems, info: `seguro [${fmt(safe)}] · atajo [${fmt(shortcut)}] → más estrecho en: ${narrower.join(', ') || 'nada'}; ahorra ${saved}` };
}

function testJumpWindows(holeId) {
  const data = getHole(holeId);
  const lines = [];
  const warnings = [];
  for (const [field] of ROUTES) {
    const shots = data[field] ?? [];
    shots.forEach((shot, index) => {
      if (!shot.salto) return;
      const w = jumpWindow(data, shots, index);
      const name = shot.salto.nombre;
      if (w.from === null) {
        lines.push(`${name}: con la fuerza de la ruta (${w.center} %) no funciona`);
        warnings.push(`${name}: la fuerza de la ruta (${w.center} %) no deja la bola en su zona`);
        return;
      }
      lines.push(`${name}: ${w.from} %–${w.to} % de fuerza (${w.width} %; la ruta usa ${w.center} %)`);
      if (w.width < WINDOW_MIN) warnings.push(`${name}: ventana demasiado estrecha (${w.width} % < ${WINDOW_MIN} %)`);
      // Un sitio de parada (salto.tipo = 'parada') del camino seguro puede tener la ventana ancha: ahí la Guía pide
      // sitios fiables. Solo los saltos de verdad y los atajos avisan de una ventana demasiado ancha.
      if (w.width > WINDOW_MAX && !(shot.salto.tipo === 'parada' && field === 'rutaPrueba')) warnings.push(`${name}: ventana demasiado ancha (${w.width} % > ${WINDOW_MAX} %)`);
    });
  }
  return { lines, warnings };
}

// --- I. Reposo idéntico ---

const REST_WAITS = [0.1, 1, 10];

function testRestIdentity(holeId) {
  const data = getHole(holeId);
  const shots = data.rutaPrueba?.slice(0, 3) ?? [{ angulo: 0, velocidad: 3 }, { angulo: 90, velocidad: 2 }];
  const runs = REST_WAITS.map((wait) => playShots(data, shots, { wait }).shots.map((s) => s.end));
  const same = runs.every((run) => JSON.stringify(run) === JSON.stringify(runs[0]));
  const last = runs[0].at(-1);
  return {
    problems: same ? [] : [`los mismos golpes acaban en sitios distintos: ${runs.map((r, i) => `${REST_WAITS[i]} s → ${JSON.stringify(r.at(-1))}`).join(' · ')}`],
    info: same && last ? `${shots.length} golpes tras ${REST_WAITS.join(' / ')} s: misma posición (${last.x}, ${last.y}, ${last.z})` : '',
  };
}

// --- H. Uniones limpias (laboratorio) ---

// Los del laboratorio (lab) y, del prompt 15, los del laboratorio del castillo (lab-castillo)
const SMOOTH_LANES = ['joroba', 'peralte', 'pasarela', 'medio-tubo', 'tubo', 'puente-cuerda', 'puente-cadena', 'puente-baja', 'puente-ninguna', 'arco'];
const SMOOTH_SPEEDS = [3, 4];

function testSmoothJoins(holeId) {
  const data = getHole(holeId);
  const problems = [];
  const tested = [];
  for (const lane of SMOOTH_LANES) {
    const p = data.laboratorio.puntos[lane];
    if (!p) continue;
    tested.push(lane);
    for (const speed of SMOOTH_SPEEDS) {
      // Desde 0,6 m antes del centro de la primera casilla del carril, hacia el norte
      const bounces = rollingBounces(data, { x: p.x, y: p.y, z: p.z + 0.6 }, { x: 0, z: -1 }, speed);
      if (bounces > 0) problems.push(`${lane} a ${speed} m/s: ${bounces} bote(s)`);
    }
  }
  return { problems, info: problems.length ? '' : `${tested.join(', ')}: sin botes a ${SMOOTH_SPEEDS.join(' y ')} m/s` };
}

// --- D. Flujo real de la partida ---

// courseId: el recorrido que se juega (el anfitrión lo elige en la sala antes de empezar)
// ballCollision (prompt 20): el ajuste de colisión entre bolas de la sala
async function testRealFlow(goodShots, courseId, ballCollision) {
  const port = 3180;
  // Escala 0,5: un hoyo de 3 min dura 90 s (tiempo de sobra para jugar la ruta entera)
  const server = spawn(process.execPath, ['server/index.js', '--port', String(port), '--silencioso', '--escala-tiempo', '0.5'], {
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
    const client = { game: null, events: [], players: [], ball: null, you: null };
    socket.on(S2C.GAME, (game) => (client.game = game));
    socket.on(S2C.WELCOME, (welcome) => {
      client.players = welcome.players;
      socket.emit(C2S.READY);
    });
    socket.on(S2C.PLAYERS, (players) => (client.players = players));
    socket.on(S2C.EVENT, (event) => client.events.push(event));
    socket.on(S2C.SNAPSHOT, (snapshot) => {
      client.ball = snapshot.bolas.find((b) => b.id === client.you);
      client.holeTime = snapshot.ht;
    });
    const reply = await new Promise((resolve) => socket.emit(C2S.JOIN, { nombre: 'Prueba', color: 'rojo', llave: 'llave-test-holes' }, resolve));
    client.you = reply.you;
    const me = () => client.players.find((p) => p.id === reply.you);
    const chosen = await new Promise((resolve) => socket.emit(C2S.SETTINGS, { course: courseId, ballCollision }, resolve));
    if (!chosen?.ok) throw new Error(`no se puede elegir el recorrido "${courseId}": ${JSON.stringify(chosen)}`);
    socket.emit(C2S.START);
    const holes = COURSES[courseId].hoyos;
    for (let index = 0; index < holes.length; index++) {
      if (!(await waitFor(() => client.game?.estado === 'jugando' && client.game.hoyo === index, 15000))) {
        problems.push(`no empieza el hoyo ${index + 1}`);
        break;
      }
      const holeId = client.game.holeId;
      const data = getHole(holeId);
      if (data.rutaPrueba) {
        // Ruta de prueba entera: cada golpe cuando la bola está parada (y no reapareciendo)
        client.events.length = 0;
        for (const golpe of data.rutaPrueba) {
          const ready = await waitFor(() => me()?.status !== 'jugando' || (client.ball?.parada && !client.ball.oculta && !me()?.respawning), 40000);
          if (!ready || me()?.status !== 'jugando') break;
          // Buen momento (obstáculos): con el tiempo del hoyo de las instantáneas
          if (golpe.momento) await waitFor(() => inMoment(golpe, client.holeTime ?? 0), 40000);
          const before = me().strokes;
          const [bx, by, bz] = client.ball.p;
          const aimed = aimShot(golpe, { x: bx, y: by, z: bz }, buildCourse(data));
          socket.emit(C2S.SHOT, { dir: directionOf(aimed.angulo), velocidad: aimed.velocidad });
          await waitFor(() => (me()?.strokes ?? 0) > before, 3000);
          await waitFor(() => !client.ball?.parada, 1500); // que empiece a moverse
        }
        const holed = await waitFor(() => me()?.status === 'embocado', 40000);
        const strokes = me()?.strokes;
        if (!holed) {
          const seen = client.events.filter((e) => e.id === reply.you && e.type !== 'golpe').map((e) => e.type + (e.reason ? `:${e.reason}` : '')).join(', ');
          problems.push(`hoyo ${index + 1} (${holeId}): la ruta de prueba no emboca en la partida (${me()?.status}, ${strokes} golpes; eventos: ${seen || 'ninguno'})`);
        } else if (strokes > data.par) problems.push(`hoyo ${index + 1} (${holeId}): la ruta emboca en ${strokes}, más que el par ${data.par}`);
        else done.push(`${holeId} (ruta en ${strokes})`);
        if (!(await waitFor(() => client.game?.estado === 'resultados', 8000))) {
          problems.push(`hoyo ${index + 1}: no se pasa a resultados`);
          break;
        }
        socket.emit(C2S.NEXT);
        continue;
      }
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
let warnings = 0;
const warn = (text) => {
  warnings++;
  console.log(`  AVISO  ${text}`);
};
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
for (const holeId of onlyFlow ? [] : holeIds) {
  const data = getHole(holeId);
  console.log(`\n${holeId} · ${data.nombre} (par ${data.par})`);
  const putts = testPutts(holeId);
  for (const line of putts.table) console.log(line);
  if (putts.goodShot) goodShots.set(holeId, putts.goodShot);
  report('A. Putts alrededor de la copa', putts);
  report('B. La copa es alcanzable', testCupReachable(holeId));
  report('C. Red de seguridad (parada en el borde)', testLipSafetyNet(holeId));
  const routes = testRoutes(holeId);
  if (routes.length === 0) console.log('  ·      E. Sin ruta de prueba');
  for (const route of routes) {
    for (const line of route.lines) console.log(`         ${line}`);
    report(`E. La ${route.label} emboca en par o menos`, route);
  }
  if (data.laboratorio) report('H. Uniones limpias (sin botes al rodar por las piezas nuevas)', testSmoothJoins(holeId));
  if (!hasMovingObstacles(data)) report('I. Reposo idéntico (mismo golpe a los 0,1 s, 1 s y 10 s de pararse)', testRestIdentity(holeId));
  const windows = testJumpWindows(holeId);
  for (const line of windows.lines) console.log(`  ·      F. ${line}`);
  for (const warning of windows.warnings) warn(warning);
  // Prompt 18a: la ruta alternativa (otro camino seguro) también tiene que cumplir las dos reglas
  for (const [field, prefix] of [['rutaPrueba', ''], ['rutaAlternativa', 'ruta alternativa, ']]) {
    if (!runShotWindows || !data[field]) continue;
    const shotWindows = testShotWindows(holeId, field);
    for (const line of shotWindows.lines) console.log(`  ·      J. ${prefix}${line}`);
    for (const warning of shotWindows.warnings) warn(prefix ? warning.replace('J. ', `J. ${prefix}`) : warning);
    for (const line of shotWindows.timing.lines) console.log(`  ·      J. ${prefix}tiempo, ${line}`);
    if (shotWindows.timing.lines.length) report(`J. Ventanas de tiempo del ${prefix ? 'camino alternativo' : 'camino seguro'} (≥ ${SAFE_TIME} % del ciclo)`, shotWindows.timing);
  }
  if (runShotWindows && holeId.startsWith('torneo')) {
    const tight = testShortcutTightness(holeId);
    if (tight) report('K. El atajo es más estrecho que el camino seguro y ahorra ≤ 2 golpes', tight);
  }
  const shortcuts = randomHoleInOnes(data);
  if (shortcuts.length === 0) console.log('  ·      G. Atajos: ningún golpe al azar desde la salida emboca de un golpe (400 probados)');
  for (const found of shortcuts.slice(0, 5)) warn(`G. Hoyo en uno no declarado como atajo: ${found.angulo}° con ${found.fuerza} % de fuerza`);
}
if (runFlow) {
  // Los hoyos sin ruta de prueba necesitan un putt que entre (de la prueba A)
  for (const holeId of courseHoles) {
    if (!goodShots.has(holeId) && !getHole(holeId).rutaPrueba) goodShots.set(holeId, testPutts(holeId).goodShot);
  }
  console.log('\nFlujo real de la partida');
  // Cada recorrido que se puede jugar, entero, en su propio servidor
  // Prompt 20: con la colisión entre bolas activada y desactivada
  for (const course of Object.values(COURSES).filter(isCourseAvailable)) {
    for (const ballCollision of [true, false]) {
      const label = ballCollision ? 'con colisión' : 'sin colisión';
      report(`D. ${course.nombre} (${label}): embocar en cada hoyo del recorrido, uno detrás de otro`, await testRealFlow(goodShots, course.id, ballCollision));
    }
  }
}

console.log(`\n${total - failures} de ${total} pruebas OK${warnings ? ` · ${warnings} aviso(s)` : ''}\n`);
process.exit(failures ? 1 : 0);
