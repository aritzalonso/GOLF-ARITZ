// Pruebas de los obstáculos en Node (sin navegador). Escribe OK o FALLO en cada una y termina con
// código 1 si alguna falla.
// Uso: npm run test:obstacles
//
// Usa la zona de obstáculos del laboratorio (columna x = 22 → x = 44 m en el mundo):
//   barra en z = −4, molino en z = −8, péndulo en z = −12, puerta en z = −16 y el ascensor
//   (plataforma) en z = −20, que sube 1 m.

import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { buildObstacles } from '../shared/obstacles/buildObstacles.js';
import { OBSTACLE_TYPES } from '../shared/obstacles/index.js';
import { BALL_RADIUS } from '../shared/constants.js';
import lab from '../shared/holes/lab.js';
import hole02 from '../shared/holes/hole02.js';

await RAPIER.init();
const labCourse = buildCourse(lab);
const X = 44; // x de la zona de obstáculos del laboratorio
const NORTH = { x: 0, z: -1 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const fmt = (v) => `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`;

// Avanza la física hasta el tiempo del hoyo "t" (en pasos fijos), llamando a onStep en cada paso
function runUntil(world, t, onStep = () => {}) {
  const dt = world.params.PHYSICS_STEP;
  while (world.time < t - 1e-9) {
    world.step(dt);
    onStep();
  }
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('1. pose(t) es determinista (misma llamada → mismo resultado, en los 5 tipos)', () => {
  const problems = [];
  for (const tipo of Object.keys(OBSTACLE_TYPES)) {
    const make = () => buildObstacles({ obstaculos: [{ tipo, x: 1.5, z: -2, rot: 90, desfase: 0.7 }] }, (w) => problems.push(w))[0];
    const a = make();
    const b = make(); // otra instancia distinta
    for (let i = 0; i < 200; i++) {
      const t = i * 0.137;
      const first = JSON.stringify([...a.poseAt(t)]);
      if (first !== JSON.stringify([...a.poseAt(t)]) || first !== JSON.stringify([...b.poseAt(t)])) {
        problems.push(`${tipo}: pose distinta en t=${t.toFixed(3)}`);
        break;
      }
    }
  }
  return { problems };
});

test('2. Simulación con obstáculos determinista (hole02: mismo golpe → misma posición final)', () => {
  const course = buildCourse(hole02);
  const simulate = () => {
    const world = createPhysics(RAPIER, course);
    world.addBall('b', course.spawn);
    runUntil(world, 0.5);
    world.hit('b', NORTH, 6);
    let hitObstacle = false;
    runUntil(world, 12, () => {
      if (world.getBallState('b')?.surface === 'pared') hitObstacle = true;
    });
    const state = world.getBallState('b');
    const result = { position: { ...state.position }, hitObstacle };
    world.dispose();
    return result;
  };
  const a = simulate();
  const b = simulate();
  const same = a.position.x === b.position.x && a.position.y === b.position.y && a.position.z === b.position.z;
  return { problems: same ? [] : [`${fmt(a.position)} ≠ ${fmt(b.position)}`], info: `final ${fmt(a.position)} en las dos` };
});

test('3. La barra empuja a una bola parada en su camino', () => {
  const world = createPhysics(RAPIER, labCourse);
  const start = { x: X, y: BALL_RADIUS, z: -4 + 0.6 }; // 60 cm al sur del poste
  world.addBall('b', start);
  let unstopped = false;
  runUntil(world, 3, () => {
    if (!world.getBallState('b').stopped) unstopped = true;
  });
  const moved = distance(world.getBallState('b').position, start);
  world.dispose();
  const problems = [];
  if (!unstopped) problems.push('la bola no ha dejado de estar parada');
  if (moved < 0.2) problems.push(`solo se ha movido ${moved.toFixed(2)} m`);
  return { problems, info: `la ha movido ${moved.toFixed(2)} m` };
});

// El ascensor del laboratorio: espera 2 s abajo, sube 1 m en 3 s, espera 2 s arriba…
const PLATFORM_TOP = { x: X, y: BALL_RADIUS + 0.003, z: -20 };

test('4. Una bola sobre la plataforma viaja con ella y está "parada"', () => {
  const world = createPhysics(RAPIER, labCourse);
  world.addBall('b', PLATFORM_TOP);
  runUntil(world, 3.5); // a mitad de la subida
  const middle = world.getBallState('b');
  runUntil(world, 5.5); // ya arriba
  const top = world.getBallState('b');
  world.dispose();
  const problems = [];
  if (!middle.stopped) problems.push('a mitad del viaje no está parada');
  if (middle.speed < 0.1) problems.push(`a mitad del viaje no se mueve (${middle.speed.toFixed(2)} m/s)`);
  if (Math.abs(top.position.y - (1 + BALL_RADIUS)) > 0.03) problems.push(`arriba está a y=${top.position.y.toFixed(3)} (esperado ${1 + BALL_RADIUS})`);
  if (Math.hypot(top.position.x - X, top.position.z + 20) > 0.05) problems.push('se ha desplazado sobre la plataforma');
  if (!top.stopped) problems.push('arriba no está parada');
  return { problems, info: `a mitad: parada a ${middle.speed.toFixed(2)} m/s; arriba en ${fmt(top.position)}` };
});

test('5. Golpe desde la plataforma y R → reaparece sobre la plataforma, en su sitio de ahora', () => {
  const world = createPhysics(RAPIER, labCourse);
  const rules = createHoleRules(world, labCourse, lab);
  rules.addPlayer('p');
  world.placeBall('p', PLATFORM_TOP);
  const dt = world.params.PHYSICS_STEP;
  const stepRules = (t) => {
    while (world.time < t - 1e-9) rules.step(dt);
  };
  stepRules(0.5);
  const shotFrom = { ...world.getBallState('p').position };
  const problems = [];
  if (!rules.hit('p', { x: 1, z: 0 }, 0.6)) problems.push('no se ha podido golpear desde la plataforma');
  stepRules(3.5); // la plataforma ya va subiendo
  const platform = labCourse.obstacles.find((o) => o.tipo === 'plataforma');
  const rise = platform.poseAt(world.time).get('losa').position.y - platform.poseAt(0.5).get('losa').position.y;
  if (!rules.resetBall('p')) problems.push('R no ha funcionado');
  const back = world.getBallState('p').position;
  const expected = { x: shotFrom.x, y: shotFrom.y + rise + 0.003, z: shotFrom.z };
  const error = distance(back, expected);
  if (error > 0.01) problems.push(`reaparece en ${fmt(back)}, se esperaba ${fmt(expected)} (error ${(error * 100).toFixed(1)} cm)`);
  world.dispose();
  return { problems, info: `la plataforma ha subido ${(rise * 100).toFixed(0)} cm; error ${(error * 100).toFixed(2)} cm` };
});

test('6. La puerta cerrada bloquea la bola; abierta la deja pasar', () => {
  // Puerta en z = −16 (abierta 0–2 s, sube hasta 2,575 s, cerrada hasta 4,575 s…)
  const start = { x: X, y: BALL_RADIUS, z: -14.5 };
  const problems = [];
  const tryShot = (shootAt, speed, checkAt) => {
    const world = createPhysics(RAPIER, labCourse);
    world.addBall('b', start);
    runUntil(world, shootAt);
    world.hit('b', NORTH, speed);
    runUntil(world, checkAt);
    const z = world.getBallState('b').position.z;
    world.dispose();
    return z;
  };
  const closedZ = tryShot(2.6, 2.5, 4.5);
  if (closedZ < -16) problems.push(`con la puerta cerrada ha pasado (z = ${closedZ.toFixed(2)})`);
  const openZ = tryShot(0.1, 3, 1.9);
  if (openZ > -16.3) problems.push(`con la puerta abierta no ha pasado (z = ${openZ.toFixed(2)})`);
  return { problems, info: `cerrada: se queda en z = ${closedZ.toFixed(2)}; abierta: llega a z = ${openZ.toFixed(2)}` };
});

test('7. Plataforma que baja sobre una bola: no atraviesa el suelo y R funciona', () => {
  const crushHole = {
    id: 'prueba-aplastar',
    nombre: 'Prueba',
    par: 2,
    tema: 'pradera',
    piezas: [
      { tipo: 'salida', x: 0, z: 0 },
      { tipo: 'suelo', x: 0, z: -1 },
      { tipo: 'hoyo', x: 0, z: -2 },
    ],
    // Empieza 50 cm por encima del suelo y baja hasta él (aplasta lo que haya debajo)
    obstaculos: [{ tipo: 'plataforma', x: 0, z: -1, nivel: 1, destino: { x: 0, z: 0, nivel: -1 }, duracion: 1.5, pausa: 0.5 }],
  };
  const course = buildCourse(crushHole);
  const world = createPhysics(RAPIER, course);
  const rules = createHoleRules(world, course, crushHole);
  rules.addPlayer('p');
  world.placeBall('p', { x: 0.3, y: BALL_RADIUS, z: -2 });
  const dt = world.params.PHYSICS_STEP;
  let lowest = Infinity;
  let outside = false;
  while (world.time < 3) {
    rules.step(dt);
    const ball = world.getBallState('p');
    if (!ball) continue;
    lowest = Math.min(lowest, ball.position.y);
    if (Math.abs(ball.position.x) > 1 || ball.position.z > 1 || ball.position.z < -5) outside = true;
  }
  const problems = [];
  if (lowest < 0) problems.push(`el centro de la bola ha bajado hasta y = ${lowest.toFixed(3)} (por debajo del suelo)`);
  if (outside) problems.push('la bola ha salido del recorrido atravesando una pared');
  if (!rules.resetBall('p')) problems.push('R no ha funcionado');
  const back = world.getBallState('p').position;
  if (distance(back, course.spawn) > 0.01) problems.push(`tras R está en ${fmt(back)}, no en la salida`);
  world.dispose();
  return { problems, info: `altura mínima del centro: ${lowest.toFixed(3)} m` };
});

let failures = 0;
console.log();
for (const { name, fn } of tests) {
  let result;
  try {
    result = fn();
  } catch (error) {
    result = { problems: [`error: ${error.stack}`] };
  }
  const ok = result.problems.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${result.info ? `  (${result.info})` : ''}`);
  for (const problem of result.problems) console.log(`         - ${problem}`);
}
console.log(`\n${tests.length - failures} de ${tests.length} pruebas OK\n`);
process.exit(failures ? 1 : 0);
