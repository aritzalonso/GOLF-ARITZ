// Pruebas automáticas de las reglas del hoyo, en Node (sin navegador).
// Uso: npm run test:rules   → escribe OK o FALLO en cada escenario (código de salida 1 si falla alguno)

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { scoreTerm } from '../shared/rules/scoreTerms.js';
import { REAPPEAR_DELAY } from '../shared/constants.js';
import hole01 from '../shared/holes/prueba.js';

await RAPIER.init();
const course = buildCourse(hole01);
const DT = 1 / 120;
const NORTH = { x: 0, z: -1 };
const SOUTH = { x: 0, z: 1 };
const WEST = { x: -1, z: 0 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Un mundo nuevo con un jugador 'p'
function createScenario(config = {}) {
  const physics = createPhysics(RAPIER, course);
  const rules = createHoleRules(physics, course, hole01, config);
  rules.addPlayer('p');
  const events = [];
  let time = 0;

  // Avanza hasta "seconds" segundos o hasta que until(evento) sea true. Devuelve el evento o null
  function run(seconds, until = () => false) {
    for (let t = 0; t < seconds; t += DT) {
      rules.step(DT);
      time += DT;
      for (const event of rules.drainEvents()) {
        events.push({ ...event, time });
        if (until(event)) return event;
      }
    }
    return null;
  }

  function runUntilStopped(maxSeconds = 20) {
    for (let t = 0; t < maxSeconds; t += DT) {
      run(DT);
      if (physics.getBallState('p')?.stopped) return true;
    }
    return false;
  }

  return {
    physics,
    rules,
    events,
    run,
    runUntilStopped,
    player: () => rules.getPlayers()[0],
    ball: () => physics.getBallState('p'),
    place: (position) => physics.placeBall('p', position),
    dispose: () => physics.dispose(),
  };
}

// --- Escenarios: cada uno devuelve una lista de problemas (vacía = OK) ---

const scenarios = [];
const scenario = (name, fn) => scenarios.push({ name, fn });

scenario('1. Golpe que saca la bola del recorrido → fuera y reaparece en el sitio del golpe', () => {
  const problems = [];
  const s = createScenario();
  // Encima de la pared sur de la salida (cara superior a y = 0.3), golpeando hacia fuera
  const shotPosition = { x: 0, y: 0.4, z: 1.075 };
  s.place(shotPosition);
  if (!s.rules.hit('p', SOUTH, 1.5)) problems.push('el golpe no se ha dado');

  // Fuera de la pared está el terreno de la isla: al tocarlo, la bola sale de límites
  const out = s.run(5, (e) => e.type === 'fuera');
  if (!out) problems.push('no ha salido de límites');
  else if (out.reason !== 'terreno') problems.push(`motivo "${out.reason}" en vez de "terreno"`);
  if (s.ball() !== null) problems.push('la bola sigue en la física mientras reaparece');

  const back = s.run(3, (e) => e.type === 'reaparecida');
  if (!back) problems.push('no ha reaparecido');
  else {
    const waited = s.events.at(-1).time - s.events.find((e) => e.type === 'fuera').time;
    if (Math.abs(waited - REAPPEAR_DELAY) > 0.05) problems.push(`ha tardado ${waited.toFixed(2)} s en reaparecer`);
    const ball = s.ball();
    if (!ball?.stopped) problems.push('no reaparece parada');
    if (ball && distance(ball.position, shotPosition) > 1e-3) problems.push('no reaparece en el sitio del golpe');
  }
  if (s.player().strokes !== 1) problems.push(`golpes = ${s.player().strokes}, se esperaba 1 (sin penalización)`);
  s.dispose();
  return problems;
});

scenario('2. R con la bola en movimiento → vuelve al sitio del golpe (penalización según config)', () => {
  const problems = [];
  for (const resetPenalty of [false, true]) {
    const s = createScenario({ resetPenalty });
    const shotPosition = s.ball().position;
    s.rules.hit('p', NORTH, 5);
    s.run(0.5);
    if (s.ball().stopped) problems.push('la bola debería estar moviéndose');
    if (!s.rules.resetBall('p')) problems.push('R ha sido rechazado');
    s.run(0.5);
    const ball = s.ball();
    if (!ball.stopped) problems.push('tras R la bola debería estar parada');
    if (distance(ball.position, shotPosition) > 1e-3) problems.push('tras R no está en el sitio del golpe');
    const expected = resetPenalty ? 2 : 1;
    if (s.player().strokes !== expected) {
      problems.push(`con penalización=${resetPenalty}: golpes = ${s.player().strokes}, se esperaba ${expected}`);
    }
    s.dispose();
  }
  return problems;
});

scenario('3. R dos veces en menos de 1 s → la segunda se ignora', () => {
  const problems = [];
  const s = createScenario({ resetPenalty: true });
  s.rules.hit('p', NORTH, 5);
  s.run(0.3);
  if (!s.rules.resetBall('p')) problems.push('la primera R ha sido rechazada');
  s.run(0.3);
  if (s.rules.resetBall('p')) problems.push('la segunda R (a los 0.3 s) no se ha ignorado');
  if (s.player().strokes !== 2) problems.push(`golpes = ${s.player().strokes}, se esperaba 2`);
  s.run(1);
  if (!s.rules.resetBall('p')) problems.push('pasado 1 s, R debería volver a funcionar');
  s.dispose();
  return problems;
});

scenario('4. Llegar a maxGolpes → estado "maximo"', () => {
  const problems = [];
  const s = createScenario({ maxStrokes: 2 });
  for (let i = 0; i < 2; i++) {
    if (!s.rules.hit('p', NORTH, 1.5)) problems.push(`el golpe ${i + 1} no se ha dado`);
    if (!s.runUntilStopped()) problems.push(`la bola no se para tras el golpe ${i + 1}`);
  }
  s.run(0.1);
  if (!s.events.some((e) => e.type === 'maximo')) problems.push('no ha llegado el evento "maximo"');
  if (s.player().status !== 'maximo') problems.push(`estado "${s.player().status}" en vez de "maximo"`);
  if (s.rules.hit('p', NORTH, 1.5)) problems.push('con el máximo alcanzado no debería poder golpear');
  s.dispose();
  return problems;
});

scenario('5. Golpe que emboca → "embocada" con el término correcto', () => {
  const problems = [];
  // Nivel alto, al este del hoyo: primer golpe corto y luego buscamos la velocidad que emboca
  const start = { x: 4, y: 0.6, z: -10 };
  let found = null;
  for (const speed of [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4]) {
    const s = createScenario();
    s.place(start);
    s.rules.hit('p', WEST, 1);
    s.runUntilStopped();
    s.rules.hit('p', WEST, speed);
    const holed = s.run(10, (e) => e.type === 'embocada');
    if (holed) found = { speed, holed, status: s.player().status };
    s.dispose();
    if (found) break;
  }
  if (!found) return ['ninguna velocidad del segundo golpe ha embocado'];
  console.log(`     (embocada con el segundo golpe a ${found.speed} m/s)`);
  if (found.holed.strokes !== 2) problems.push(`golpes = ${found.holed.strokes}, se esperaba 2`);
  if (found.holed.term !== 'Eagle') problems.push(`término "${found.holed.term}" en vez de "Eagle" (2 golpes en par 4)`);
  if (found.status !== 'embocado') problems.push(`estado "${found.status}" en vez de "embocado"`);
  return problems;
});

scenario('6. Golpear con la bola en movimiento → se ignora', () => {
  const problems = [];
  const s = createScenario();
  s.rules.hit('p', NORTH, 4);
  s.run(0.2);
  if (s.rules.hit('p', NORTH, 4)) problems.push('el segundo golpe no se ha ignorado');
  if (s.player().strokes !== 1) problems.push(`golpes = ${s.player().strokes}, se esperaba 1`);
  if (s.events.filter((e) => e.type === 'golpe').length !== 1) problems.push('hay más de un evento "golpe"');
  s.dispose();
  return problems;
});

scenario('7. Bola que se para encima de una pared → fuera (motivo "pared")', () => {
  const problems = [];
  const s = createScenario();
  // Rodando despacio a lo largo de lo alto de la pared sur de la salida, hacia el este
  s.place({ x: -0.5, y: 0.4, z: 1.075 });
  s.rules.hit('p', { x: 1, z: 0 }, 0.4);
  const out = s.run(10, (e) => e.type === 'fuera');
  if (!out) problems.push('no ha salido de límites');
  else if (out.reason !== 'pared') problems.push(`motivo "${out.reason}" en vez de "pared"`);
  s.dispose();
  return problems;
});

scenario('8. Bola que cae sobre el terreno de la isla → fuera al instante (motivo "terreno")', () => {
  const problems = [];
  const s = createScenario();
  // 5 m al oeste de la salida, por encima del terreno: la soltamos con un golpe suave
  const x = -6;
  const z = 0;
  const ground = course.terrain.heightAt(x, z);
  s.place({ x, y: ground + 1, z });
  s.rules.hit('p', { x: -1, z: 0 }, 0.3);
  const out = s.run(3, (e) => e.type === 'fuera');
  if (!out) problems.push('no ha salido de límites');
  else {
    if (out.reason !== 'terreno') problems.push(`motivo "${out.reason}" en vez de "terreno"`);
    // "Al instante": en cuanto toca, sin rodar por el terreno (cae 1 m: unos 0.45 s)
    if (out.time > 0.6) problems.push(`ha tardado ${out.time.toFixed(2)} s: debería salir al tocar el terreno`);
  }
  s.dispose();
  return problems;
});

scenario('9. Bola que cae al vacío (lejos de la isla) → fuera por "caida"', () => {
  const problems = [];
  const s = createScenario();
  s.place({ x: 300, y: 1, z: 0 }); // muy lejos: debajo no hay nada
  s.rules.hit('p', { x: 1, z: 0 }, 0.3);
  const out = s.run(5, (e) => e.type === 'fuera');
  if (!out) problems.push('no ha salido de límites');
  else if (out.reason !== 'caida') problems.push(`motivo "${out.reason}" en vez de "caida"`);
  s.dispose();
  return problems;
});

scenario('10. Tabla de términos (golf real)', () => {
  const cases = [
    [1, 3, 'Hoyo en uno'],
    [1, 5, 'Hoyo en uno'],
    [2, 6, 'Cóndor'],
    [2, 5, 'Albatros'],
    [2, 4, 'Eagle'],
    [3, 4, 'Birdie'],
    [4, 4, 'Par'],
    [5, 4, 'Bogey'],
    [6, 4, 'Doble bogey'],
    [7, 4, 'Triple bogey'],
    [9, 4, '+5'],
  ];
  return cases
    .filter(([strokes, par, expected]) => scoreTerm(strokes, par) !== expected)
    .map(([strokes, par, expected]) => `${strokes} golpes en par ${par}: "${scoreTerm(strokes, par)}" en vez de "${expected}"`);
});

// --- Ejecutar ---

let failures = 0;
console.log();
for (const { name, fn } of scenarios) {
  const problems = fn();
  if (problems.length === 0) console.log(`OK     ${name}`);
  else {
    failures++;
    console.log(`FALLO  ${name}`);
    for (const problem of problems) console.log(`       - ${problem}`);
  }
}
console.log(`\n${scenarios.length - failures} de ${scenarios.length} escenarios OK\n`);
process.exit(failures === 0 ? 0 : 1);
