// Pruebas de los obstáculos en Node (sin navegador). Escribe OK o FALLO en cada una y termina con
// código 1 si alguna falla.
// Uso: npm run test:obstacles
//
// Usa la zona de obstáculos del laboratorio (columna x = 22 → x = 44 m en el mundo):
//   barra en z = −4, molino en z = −8, péndulo en z = −12, puerta en z = −16 y el ascensor
//   (plataforma) en z = −20, que sube 1 m.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { buildObstacles } from '../shared/obstacles/buildObstacles.js';
import { OBSTACLE_TYPES } from '../shared/obstacles/index.js';
import { BALL_RADIUS } from '../shared/constants.js';
import lab from '../shared/holes/lab.js';
import hole02 from '../shared/holes/hole02.js';
import labCastillo from '../shared/holes/labCastillo.js';
import fortaleza5 from '../shared/holes/fortaleza5.js';
import valle3 from '../shared/holes/valle3.js';
import valle5 from '../shared/holes/valle5.js';
import valle6 from '../shared/holes/valle6.js';
import { playShots, tileOf } from './holeRoutes.js';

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

test(`1. pose(t) es determinista (misma llamada → mismo resultado, en los ${Object.keys(OBSTACLE_TYPES).length} tipos)`, () => {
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

// --- Parte 2: obstáculos que actúan sobre la bola (carriles del laboratorio, x = 52…80) ---
// Cada carril empieza en z = 0 y va hacia el norte (−Z).

// Mundo del laboratorio con una bola en "start"; devuelve { world, events, step(t) }
function labWorld(start) {
  const world = createPhysics(RAPIER, labCourse);
  world.addBall('b', start);
  const events = [];
  const stepTo = (t, onStep = () => {}) =>
    runUntil(world, t, () => {
      events.push(...world.drainEvents());
      onStep(world.getBallState('b'));
    });
  return { world, events, stepTo };
}
const speedOf = (v) => Math.hypot(v.x, v.y, v.z);
const flatSpeed = (v) => Math.hypot(v.x, v.z);

test('8. Acelerador: una bola lenta sale a ≥ velocidad; una rápida no frena', () => {
  const problems = [];
  // Lenta: 2 m/s desde el principio del carril (llega a la placa a ~1,2 m/s)
  const slow = labWorld({ x: 52, y: BALL_RADIUS, z: 0 });
  slow.world.hit('b', NORTH, 2);
  let fastest = 0;
  slow.stepTo(3, (ball) => (fastest = Math.max(fastest, flatSpeed(ball.velocity))));
  const boosted = slow.events.some((e) => e.type === 'obstaculo' && e.tipo === 'acelerador');
  slow.world.dispose();
  if (!boosted) problems.push('no ha llegado el evento del acelerador');
  if (fastest < 5.95) problems.push(`la bola lenta solo ha llegado a ${fastest.toFixed(2)} m/s (debería ≥ 6)`);

  // Rápida: 9 m/s. Velocidad al pasar z = −3 con acelerador y en la pista sin acelerador
  const speedAt = (x) => {
    const w = labWorld({ x, y: BALL_RADIUS, z: 0 });
    w.world.hit('b', NORTH, 9);
    let measured = null;
    w.stepTo(1, (ball) => {
      if (measured === null && ball.position.z < -3) measured = flatSpeed(ball.velocity);
    });
    w.world.dispose();
    return measured;
  };
  const withPlate = speedAt(52);
  const without = speedAt(0);
  if (withPlate < without - 0.01) problems.push(`la rápida ha frenado: ${withPlate.toFixed(2)} m/s con acelerador, ${without.toFixed(2)} sin él`);
  return { problems, info: `lenta → ${fastest.toFixed(2)} m/s; rápida: ${withPlate.toFixed(2)} m/s (sin acelerador ${without.toFixed(2)})` };
});

test('9. Seta: la bola rebota con al menos impulsoMinimo', () => {
  // Seta en z = −6 (radio 0,18). La bola llega despacio (~0,8 m/s)
  const w = labWorld({ x: 56, y: BALL_RADIUS, z: -5 });
  w.world.hit('b', NORTH, 1.5);
  let after = null;
  w.stepTo(3, (ball) => {
    if (after === null && ball.velocity.z > 0.05) after = flatSpeed(ball.velocity); // ya va hacia atrás
  });
  w.world.dispose();
  const seta = labCourse.obstacles.find((o) => o.tipo === 'seta');
  const problems = [];
  if (after === null) problems.push('la bola no ha rebotado');
  else if (after < seta.params.impulsoMinimo - 0.05) problems.push(`sale a ${after.toFixed(2)} m/s (mínimo ${seta.params.impulsoMinimo})`);
  return { problems, info: `sale a ${after?.toFixed(2)} m/s (impulsoMinimo ${seta.params.impulsoMinimo})` };
});

test('10. Trampolín: la bola alcanza la altura esperada', () => {
  // Trampolín en z = −4: fijo al norte, 45°, 6 m/s → altura ≈ (6·sin 45°)² / 2g
  const w = labWorld({ x: 60, y: BALL_RADIUS, z: -2 });
  w.world.hit('b', NORTH, 2);
  let top = 0;
  w.stepTo(3, (ball) => (top = Math.max(top, ball.position.y - BALL_RADIUS)));
  w.world.dispose();
  const expected = (6 * Math.sin(Math.PI / 4)) ** 2 / (2 * 9.81);
  const error = Math.abs(top - expected) / expected;
  return {
    problems: error > 0.15 ? [`altura ${top.toFixed(3)} m, esperada ${expected.toFixed(3)} m`] : [],
    info: `${top.toFixed(3)} m (esperada ${expected.toFixed(3)} m, sin contar el rozamiento del aire)`,
  };
});

test('11. Cinta: una bola parada encima acaba fuera y nunca está "parada" sobre ella', () => {
  // Cinta de z = −3,1 a −6,9, hacia el norte a 2 m/s
  const w = labWorld({ x: 64, y: BALL_RADIUS + 0.003, z: -4 });
  let stoppedOnBelt = false;
  let rodeBelt = false;
  w.stepTo(4, (ball) => {
    if (ball.onConveyor) {
      rodeBelt = true;
      if (ball.stopped && w.world.time > 0.05) stoppedOnBelt = true;
    }
  });
  const end = w.world.getBallState('b');
  w.world.dispose();
  const problems = [];
  if (!rodeBelt) problems.push('la bola no ha estado sobre la cinta');
  if (stoppedOnBelt) problems.push('la bola se ha marcado parada encima de la cinta');
  if (end.position.z > -7) problems.push(`no ha salido de la cinta (z = ${end.position.z.toFixed(2)})`);
  if (end.onConveyor) problems.push('sigue encima de la cinta');
  return { problems, info: `acaba en z = ${end.position.z.toFixed(2)}, ${end.stopped ? 'parada' : 'moviéndose'} fuera de la cinta` };
});

test('12. Ventilador: encendido desvía la bola; apagado, no', () => {
  // Ventilador en x = 69,2, z = −6, soplando al oeste. Encendido de 0 a 3 s, apagado de 3 a 6 s
  const sideways = (shootAt) => {
    const w = labWorld({ x: 68, y: BALL_RADIUS, z: -2 });
    w.stepTo(shootAt);
    w.world.hit('b', NORTH, 5);
    let x = null;
    w.stepTo(shootAt + 2.5, (ball) => {
      if (x === null && ball.position.z < -8.5) x = ball.position.x;
    });
    w.world.dispose();
    return x - 68;
  };
  const on = sideways(0.1);
  const off = sideways(3.1);
  const problems = [];
  if (!(on < -0.3)) problems.push(`encendido solo la desvía ${on.toFixed(3)} m`);
  if (Math.abs(off) > 0.05) problems.push(`apagado la desvía ${off.toFixed(3)} m`);
  return { problems, info: `encendido: ${on.toFixed(2)} m; apagado: ${off.toFixed(3)} m` };
});

test('13. Teletransporte: sale por el otro portal con su velocidad y el contador sube', () => {
  // Portal A en z = −4 → portal B en z = −12 (los dos miran al norte)
  const w = labWorld({ x: 72, y: BALL_RADIUS, z: -1 });
  w.world.hit('b', NORTH, 3);
  let before = null;
  let after = null;
  let lastTp = w.world.getBallState('b').teleports;
  let lastVelocity = null;
  let tpBefore = null;
  w.stepTo(2, (ball) => {
    if (after === null && ball.teleports !== lastTp) {
      before = lastVelocity;
      tpBefore = lastTp;
      after = { velocity: { ...ball.velocity }, position: { ...ball.position }, tp: ball.teleports };
    }
    lastTp = ball.teleports;
    lastVelocity = { ...ball.velocity };
  });
  w.world.dispose();
  const problems = [];
  if (!after) return { problems: ['no se ha teletransportado'] };
  const exit = { x: 72, y: BALL_RADIUS + 0.005, z: -12 - 0.35 };
  if (distance(after.position, exit) > 0.05) problems.push(`sale en ${fmt(after.position)}, se esperaba ${fmt(exit)}`);
  const change = Math.abs(speedOf(after.velocity) - speedOf(before)) / speedOf(before);
  if (change > 0.05 || after.velocity.z >= 0) problems.push(`velocidad ${fmt(before)} → ${fmt(after.velocity)}`);
  if (after.tp !== tpBefore + 1) problems.push(`el contador ha pasado de ${tpBefore} a ${after.tp}`);
  return { problems, info: `${speedOf(before).toFixed(2)} → ${speedOf(after.velocity).toFixed(2)} m/s; contador ${tpBefore} → ${after.tp}` };
});

test('14. Cañón: dos disparos dan exactamente la misma trayectoria', () => {
  // Cañón en z = −2 con la boca al sur. Se entra con dos velocidades distintas
  const trajectory = (speed) => {
    const w = labWorld({ x: 76, y: BALL_RADIUS, z: 0 });
    w.world.hit('b', NORTH, speed);
    const points = [];
    let hidden = false;
    let fired = false;
    w.stepTo(5, (ball) => {
      if (ball.hidden) hidden = true;
      if (hidden && !ball.hidden) fired = true;
      if (fired && points.length < 120) points.push(`${ball.position.x},${ball.position.y},${ball.position.z}`);
    });
    w.world.dispose();
    return { points, hidden };
  };
  const a = trajectory(2);
  const b = trajectory(2.6);
  const problems = [];
  if (!a.hidden || !b.hidden) problems.push('la bola no ha quedado oculta dentro del cañón');
  if (a.points.length < 120) problems.push('el cañón no ha disparado');
  if (a.points.join('|') !== b.points.join('|')) problems.push('las dos trayectorias son distintas');
  return { problems, info: `${a.points.length} pasos idénticos tras el disparo` };
});

test('15. Agua: rápida y rasante → rebota y cruza; lenta → fuera "agua"', () => {
  // Agua de z = −3 a −7 en el carril x = 80
  const tryShot = (speed) => {
    const world = createPhysics(RAPIER, labCourse);
    const rules = createHoleRules(world, labCourse, lab);
    rules.addPlayer('p');
    world.placeBall('p', { x: 80, y: BALL_RADIUS, z: 0 });
    rules.hit('p', NORTH, speed);
    const events = [];
    const dt = world.params.PHYSICS_STEP;
    while (world.time < 4) {
      rules.step(dt);
      events.push(...rules.drainEvents());
      if (events.some((e) => e.type === 'fuera')) break;
    }
    const ball = world.getBallState('p');
    world.dispose();
    return { events, z: ball?.position.z ?? null };
  };
  const problems = [];
  const fast = tryShot(10);
  const skims = fast.events.filter((e) => e.type === 'obstaculo' && e.tipo === 'agua' && e.accion === 'rebote').length;
  if (skims === 0) problems.push('la rápida no ha rebotado en el agua');
  if (fast.events.some((e) => e.type === 'fuera')) problems.push('la rápida ha acabado fuera');
  else if (fast.z > -7) problems.push(`la rápida no ha cruzado (z = ${fast.z.toFixed(2)})`);
  const slow = tryShot(3);
  const out = slow.events.find((e) => e.type === 'fuera');
  if (!out) problems.push('la lenta no ha salido de límites');
  else if (out.reason !== 'agua') problems.push(`la lenta ha salido por "${out.reason}" en vez de "agua"`);
  return { problems, info: `rápida: ${skims} rebotes y cruza hasta z = ${fast.z?.toFixed(2)}; lenta: fuera por "${out?.reason}"` };
});

// --- Prompt 15: obstáculos del castillo (laboratorio del castillo, shared/holes/labCastillo.js) ---
const castleCourse = buildCourse(labCastillo);

// Física + reglas en el laboratorio del castillo, con la bola 'p' colocada en "start"
function castleRules(start) {
  const world = createPhysics(RAPIER, castleCourse);
  const rules = createHoleRules(world, castleCourse, labCastillo);
  rules.addPlayer('p');
  world.placeBall('p', start);
  const events = [];
  const dt = world.params.PHYSICS_STEP;
  const stepTo = (t, onStep = () => {}) => {
    while (world.time < t - 1e-9) {
      rules.step(dt);
      events.push(...rules.drainEvents());
      onStep(world.getBallState('p'));
    }
  };
  return { world, rules, events, stepTo };
}
const wentOut = (events) => events.find((e) => e.type === 'fuera');

// Puente levadizo en (36, nivel 1, −4): bajado 0–3 s, sube hasta 4,2 s, subido hasta 6,2 s
const BRIDGE = { x: 36, y: 0.5, z: -4 };
test('16. Puente levadizo: bajado se cruza; una bola parada encima se suelta al subir; subido, al foso', () => {
  const problems = [];
  // a) Bajado: de la casilla sur a la norte sin salirse
  const a = castleRules({ x: BRIDGE.x, y: BRIDGE.y + BALL_RADIUS, z: 0 });
  a.stepTo(0.2);
  a.rules.hit('p', NORTH, 5);
  let furthest = 0;
  a.stepTo(2.8, (ball) => ball && (furthest = Math.min(furthest, ball.position.z)));
  if (wentOut(a.events)) problems.push(`bajado: la bola ha salido por "${wentOut(a.events).reason}"`);
  if (furthest > -5.5) problems.push(`bajado: no ha cruzado (z mínima ${furthest.toFixed(2)})`);
  a.world.dispose();
  // b) Parada en el centro del tablero: al subir, NO se queda pegada a él
  const b = castleRules({ x: BRIDGE.x, y: BRIDGE.y + BALL_RADIUS, z: BRIDGE.z });
  b.stepTo(2.9);
  const before = b.world.getBallState('p');
  if (!before?.stopped) problems.push('la bola no está parada sobre el tablero bajado');
  b.stepTo(4.3);
  const after = b.world.getBallState('p');
  // Pegada al tablero estaría a ~1,4 m de altura (subido 80°)
  if (after && after.position.y > 0.9) problems.push(`se ha quedado pegada al tablero (y = ${after.position.y.toFixed(2)})`);
  const bInfo = after ? `suelta, en ${fmt(after.position)}` : `fuera por "${wentOut(b.events)?.reason}"`;
  b.world.dispose();
  // c) Subido: desde el norte, la bola cae al foso ("¡Al agua!")
  const c = castleRules({ x: BRIDGE.x, y: BRIDGE.y + BALL_RADIUS, z: -6.5 });
  c.stepTo(4.3);
  c.rules.hit('p', { x: 0, z: 1 }, 4);
  c.stepTo(6.1);
  const out = wentOut(c.events);
  if (!out) problems.push('subido: la bola no ha caído al foso');
  else if (out.reason !== 'agua') problems.push(`subido: ha salido por "${out.reason}" en vez de "agua"`);
  c.world.dispose();
  return { problems, info: `bajado: cruza hasta z = ${furthest.toFixed(2)}; al subir: ${bInfo}; subido: fuera por "${out?.reason}"` };
});

// Trampilla en (40, nivel 1, −4): cerrada 0–2,1 s, se abre hasta 2,45 s, abierta hasta 3,65 s
test('17. Trampilla: cerrada se cruza; abierta, la bola que está encima cae', () => {
  const problems = [];
  const a = castleRules({ x: 40, y: 0.5 + BALL_RADIUS, z: 0 });
  a.stepTo(0.1);
  a.rules.hit('p', NORTH, 5);
  let furthest = 0;
  a.stepTo(2, (ball) => ball && (furthest = Math.min(furthest, ball.position.z)));
  if (wentOut(a.events)) problems.push(`cerrada: la bola ha salido por "${wentOut(a.events).reason}"`);
  if (furthest > -5.5) problems.push(`cerrada: no ha cruzado (z mínima ${furthest.toFixed(2)})`);
  a.world.dispose();
  const b = castleRules({ x: 40 + 0.5, y: 0.5 + BALL_RADIUS, z: -4 });
  b.stepTo(1.5);
  if (!b.world.getBallState('p')?.stopped) problems.push('la bola no está parada sobre la trampilla cerrada');
  b.stepTo(4);
  const out = wentOut(b.events);
  if (!out) problems.push('abierta: la bola no ha caído');
  b.world.dispose();
  return { problems, info: `cerrada: cruza hasta z = ${furthest.toFixed(2)}; abierta: fuera por "${out?.reason}"` };
});

test('18. Ariete: empuja la bola y nunca la mete en el suelo', () => {
  // Ariete en (46, −4), oscila a lo largo del camino. La bola, 60 cm al sur de su centro
  const w = castleRules({ x: 46, y: BALL_RADIUS, z: -4 + 0.6 });
  const start = { ...w.world.getBallState('p').position };
  let lowest = Infinity;
  let moved = 0;
  w.stepTo(4, (ball) => {
    if (!ball) return;
    lowest = Math.min(lowest, ball.position.y);
    moved = Math.max(moved, distance(ball.position, start));
  });
  w.world.dispose();
  const problems = [];
  if (moved < 0.3) problems.push(`solo la ha movido ${moved.toFixed(2)} m`);
  if (lowest < BALL_RADIUS - 0.02) problems.push(`el centro de la bola ha bajado a y = ${lowest.toFixed(3)}`);
  return { problems, info: `la ha movido ${moved.toFixed(2)} m; altura mínima del centro ${lowest.toFixed(3)} m` };
});

// Los aspectos que solo cambian el dibujo tienen EXACTAMENTE los mismos colisionadores
const collidersOf = (data) => {
  const [obstacle] = buildObstacles({ obstaculos: [{ x: 0, z: 0, ...data }] }, () => {});
  return JSON.stringify(Object.fromEntries(obstacle.bodies.map((b) => [b.name, b.colliders])));
};
test('19. Los aspectos (rastrillo, noria, catapulta, runas, raíles, grano, compuerta, molinillo, esclusa, corriente, tronco, hoja, lanza, valla, martillo, fuelle, mesa, carro, feria y yunque) chocan igual que el original', () => {
  const problems = [];
  const pairs = [
    [{ tipo: 'puerta' }, { tipo: 'puerta', aspecto: 'rastrillo' }],
    [{ tipo: 'molino' }, { tipo: 'molino', aspecto: 'noria' }],
    [{ tipo: 'canon' }, { tipo: 'canon', aspecto: 'catapulta' }],
    // Prompt 17b
    [{ tipo: 'teletransporte', nombre: 'A', destino: 'B' }, { tipo: 'teletransporte', nombre: 'A', destino: 'B', aspecto: 'runas' }],
    [{ tipo: 'cinta', velocidadCinta: 3, largo: 4 }, { tipo: 'cinta', velocidadCinta: 3, largo: 4, aspecto: 'railes' }],
    // Prompt 18b
    [{ tipo: 'cinta', velocidadCinta: 3, largo: 4 }, { tipo: 'cinta', velocidadCinta: 3, largo: 4, aspecto: 'grano' }],
    [{ tipo: 'puerta' }, { tipo: 'puerta', aspecto: 'compuerta' }],
    [{ tipo: 'ventilador', fuerza: 8 }, { tipo: 'ventilador', fuerza: 8, aspecto: 'molinillo' }],
    [{ tipo: 'plataforma', destino: { x: 0, z: 0, nivel: -4 } }, { tipo: 'plataforma', destino: { x: 0, z: 0, nivel: -4 }, aspecto: 'esclusa' }],
    // Prompt 22a (Las Cascadas): la corriente, el tronco y la hoja
    [{ tipo: 'cinta', velocidadCinta: 2.5, largo: 7.9, arrastre: 4 }, { tipo: 'cinta', velocidadCinta: 2.5, largo: 7.9, arrastre: 4, aspecto: 'corriente' }],
    [{ tipo: 'plataforma', destino: { x: 0, z: -1, nivel: 0 }, barandas: ['E', 'O'], material: 'arena' }, { tipo: 'plataforma', destino: { x: 0, z: -1, nivel: 0 }, barandas: ['E', 'O'], material: 'arena', aspecto: 'tronco' }],
    [{ tipo: 'plataforma', destino: { x: 1, z: 0, nivel: 0 }, barandas: ['N'], material: 'arena' }, { tipo: 'plataforma', destino: { x: 1, z: 0, nivel: 0 }, barandas: ['N'], material: 'arena', aspecto: 'hoja' }],
    // Prompt 23a (El Torneo): la lanza y la valla de justas
    [{ tipo: 'barra', largo: 1.8 }, { tipo: 'barra', largo: 1.8, aspecto: 'lanza' }],
    [{ tipo: 'paja', largo: 1.8, fondo: 0.45, alto: 0.9 }, { tipo: 'paja', largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' }],
    // Prompt 23b (El Torneo, hoyos 4-6): martillo de forja, fuelle, mesa de forja, carro (ariete y plataforma), puerta de feriante y yunque
    [{ tipo: 'pendulo', cabeza: 'martillo' }, { tipo: 'pendulo', aspecto: 'martillo' }],
    [{ tipo: 'ventilador', fuerza: 8 }, { tipo: 'ventilador', fuerza: 8, aspecto: 'fuelle' }],
    [{ tipo: 'cinta', velocidadCinta: 2, largo: 3.8 }, { tipo: 'cinta', velocidadCinta: 2, largo: 3.8, aspecto: 'mesa' }],
    [{ tipo: 'ariete' }, { tipo: 'ariete', aspecto: 'carro' }],
    [{ tipo: 'plataforma', destino: { x: 0, z: -1, nivel: 0 }, barandas: ['E', 'O'] }, { tipo: 'plataforma', destino: { x: 0, z: -1, nivel: 0 }, barandas: ['E', 'O'], aspecto: 'carro' }],
    [{ tipo: 'teletransporte', nombre: 'A', destino: 'B' }, { tipo: 'teletransporte', nombre: 'A', destino: 'B', aspecto: 'feria' }],
    [{ tipo: 'paja', largo: 1.8, fondo: 0.45, alto: 0.9 }, { tipo: 'paja', largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'yunque' }],
  ];
  for (const [normal, skin] of pairs) {
    // Los tags de color de los colisionadores no cuentan (no existen: el tag es 'pared' o 'suelo')
    if (collidersOf(normal) !== collidersOf(skin)) problems.push(`${skin.tipo} con aspecto "${skin.aspecto}" choca distinto`);
  }
  return { problems, info: `mismos colisionadores en los ${pairs.length}` };
});

test('20. Catapulta: dos disparos dan exactamente la misma trayectoria y aterriza al otro lado', () => {
  // Catapulta en (58, −2), inclinación 60°: la bola entra desde el sur a dos velocidades distintas
  const trajectory = (speed) => {
    const w = castleRules({ x: 58, y: BALL_RADIUS, z: 0 });
    w.stepTo(0.2);
    w.rules.hit('p', NORTH, speed);
    const points = [];
    let hidden = false;
    let fired = false;
    w.stepTo(6, (ball) => {
      if (!ball) return;
      if (ball.hidden) hidden = true;
      if (hidden && !ball.hidden) fired = true;
      if (fired && points.length < 200) points.push(`${ball.position.x},${ball.position.y},${ball.position.z}`);
    });
    const final = w.world.getBallState('p')?.position ?? null;
    const out = wentOut(w.events);
    w.world.dispose();
    return { points, hidden, final, out };
  };
  const a = trajectory(2);
  const b = trajectory(2.6);
  const problems = [];
  if (!a.hidden || !b.hidden) problems.push('la bola no ha quedado dentro de la catapulta');
  if (a.points.length < 200) problems.push('la catapulta no ha disparado');
  if (a.points.join('|') !== b.points.join('|')) problems.push('las dos trayectorias son distintas');
  if (a.out) problems.push(`tras el disparo ha salido por "${a.out.reason}"`);
  else if (!a.final || a.final.z > -7 || a.final.z < -15) problems.push(`no ha aterrizado al otro lado (final ${a.final ? fmt(a.final) : '—'})`);
  return { problems, info: `${a.points.length} pasos idénticos; acaba en ${a.final ? fmt(a.final) : '—'}` };
});

test('21. Péndulo con hacha y con cuchilla: la hoja golpea la bola en el centro del camino', () => {
  // Péndulos en (52, −8) (hacha) y (52, −12) (cuchilla, desfase 0,6 s). Bola parada en el centro
  const problems = [];
  const info = [];
  for (const [name, z] of [['hacha', -8], ['cuchilla', -12]]) {
    const w = castleRules({ x: 52, y: BALL_RADIUS, z });
    const start = { ...w.world.getBallState('p').position };
    let moved = 0;
    w.stepTo(3, (ball) => ball && (moved = Math.max(moved, distance(ball.position, start))));
    w.world.dispose();
    if (moved < 0.3) problems.push(`${name}: solo ha movido la bola ${moved.toFixed(2)} m`);
    info.push(`${name}: ${moved.toFixed(2)} m`);
  }
  return { problems, info: info.join('; ') };
});

// Prompt 16b: la bala de paja (material 'nieve') casi no rebota: la bola se queda "muerta" junto a
// ella. Se compara con una pared de madera, en el hoyo 5 (las caballerizas): la bala de la esquina SE
// (x ≈ 6,6 m) y la pared oeste de la salida (x = −1 m), con la misma bola a la misma velocidad
test('22. Bala de paja: la bola casi no rebota (mucho menos que en una pared de madera)', () => {
  const course = buildCourse(fortaleza5);
  const rebound = (start, dir) => {
    const world = createPhysics(RAPIER, course);
    world.addBall('p', start);
    world.hit('p', dir, 5);
    let back = 0; // la mayor velocidad hacia atrás después del choque
    runUntil(world, 3, () => {
      const v = world.getBallState('p').velocity;
      back = Math.max(back, -(v.x * dir.x + v.z * dir.z));
    });
    const end = { ...world.getBallState('p').position };
    world.dispose();
    return { back, end };
  };
  const hay = rebound({ x: 4, y: 0.6, z: 0 }, { x: 1, z: 0 });
  const wood = rebound({ x: 0.3, y: 0.6, z: 0 }, { x: -1, z: 0 });
  const problems = [];
  if (hay.back > 0.4 * wood.back) problems.push(`rebota ${hay.back.toFixed(2)} m/s en la paja y ${wood.back.toFixed(2)} m/s en la madera`);
  if (hay.end.x < 6) problems.push(`la bola no se queda junto a la paja: acaba en x = ${hay.end.x.toFixed(2)}`);
  return { problems, info: `rebote: paja ${hay.back.toFixed(2)} m/s, madera ${wood.back.toFixed(2)} m/s; se para en x = ${hay.end.x.toFixed(2)}` };
});

// Prompt 18a: la noria grande de valle3. La ruta de la noria (rutaAlternativa) mete la bola en el
// cangilón de abajo cuando la rueda está parada, la sube y la saca arriba, al acueducto (nivel 4).
// Dos veces: tiene que salir exactamente igual
test('23. Noria grande: la bola sube en el cangilón y sale arriba; dos subidas idénticas', () => {
  const route = valle3.rutaAlternativa.slice(0, 3);
  const runs = [playShots(valle3, route), playShots(valle3, route)];
  const problems = [];
  const [a, b] = runs.map((r) => r.shots.map((shot) => shot.where));
  const inCup = a[1] && tileOf(a[1]);
  const up = a[2] && tileOf(a[2]);
  if (!inCup || inCup.x !== -1 || inCup.z !== -1) problems.push(`el golpe 2 no acaba en el cangilón (casilla ${inCup ? `${inCup.x}, ${inCup.z}` : '—'})`);
  if (!up || up.nivel !== 4) problems.push(`el golpe 3 no saca la bola arriba (acaba en ${up ? `${up.x}, ${up.z}, nivel ${up.nivel}` : '—'})`);
  if (JSON.stringify(a) !== JSON.stringify(b)) problems.push('dos subidas dan resultados distintos');
  return { problems, info: up ? `arriba en ${fmt(a[2])}` : '' };
});

// Prompt 18a: el molino grande de valle3. Bola parada en el plano de las aspas, delante del túnel:
// un aspa la empuja (se mueve), pero nunca la mete en el suelo ni la deja dentro de la base
test('24. Molino grande: el aspa empuja la bola y no la aplasta', () => {
  const course = buildCourse(valle3);
  const world = createPhysics(RAPIER, course);
  // Aspas a z ≈ −2,79 y fachada a −3,2. En t = 0 un aspa apunta hacia abajo (en x = 2): la bola, al lado
  world.addBall('p', { x: 2.6, y: BALL_RADIUS, z: -2.8 });
  const start = { ...world.getBallState('p').position };
  let moved = 0;
  let lowest = Infinity;
  runUntil(world, 8, () => {
    const ball = world.getBallState('p');
    if (!ball) return;
    moved = Math.max(moved, distance(ball.position, start));
    lowest = Math.min(lowest, ball.position.y);
  });
  world.dispose();
  const problems = [];
  if (moved < 0.2) problems.push(`las aspas no mueven la bola (${moved.toFixed(2)} m)`);
  if (lowest < BALL_RADIUS - 0.02) problems.push(`la bola se mete en el suelo (y = ${lowest.toFixed(3)})`);
  return { problems, info: `la mueve ${moved.toFixed(2)} m; y mínima ${lowest.toFixed(3)}` };
});

// Prompt 18b: el trigo es zona-fuera. En valle5, una bola que se sale del sendero hacia el trigo vuelve
// a su último golpe con el motivo 'zona-fuera'; una que rueda por el centro del sendero, no
test('25. Trigal: la bola que entra en el trigo vuelve ("zona-fuera"); la del sendero, no', () => {
  const course = buildCourse(valle5);
  const run = (dir, speed) => {
    const world = createPhysics(RAPIER, course);
    const rules = createHoleRules(world, course, valle5, { maxStrokes: 99 });
    rules.addPlayer('p');
    world.placeBall('p', { x: 2, y: BALL_RADIUS, z: -4 }); // en el centro del sendero del cruce (casilla 1, −2)
    rules.drainEvents();
    rules.hit('p', dir, speed);
    let reason = null;
    for (let i = 0; i < 360 && !reason; i++) {
      rules.step(world.params.PHYSICS_STEP);
      for (const e of rules.drainEvents()) if (e.type === 'fuera') reason = e.reason;
    }
    world.dispose();
    return reason;
  };
  const intoWheat = run({ x: 0, z: 1 }, 2); // al sur, hacia el trigo
  const alongPath = run({ x: -1, z: 0 }, 1.5); // al oeste, por el sendero
  const problems = [];
  if (intoWheat !== 'zona-fuera') problems.push(`hacia el trigo: ${intoWheat ?? 'no sale'}`);
  if (alongPath) problems.push(`por el sendero sale "${alongPath}"`);
  return { problems, info: `trigo: ${intoWheat}; sendero: ${alongPath ?? 'sigue en juego'}` };
});

// Prompt 23b: las brasas de la herrería son zona prohibida: una bola que rueda sobre ellas vuelve a su último golpe
// con el motivo 'brasas'; una que rueda por el suelo de al lado, no
test('27. Brasas: la bola que entra en ellas vuelve ("brasas"); la del suelo de al lado, no', () => {
  const hole = {
    id: 'prueba-brasas', nombre: 'brasas', par: 3, tema: 'torneo',
    piezas: [
      { tipo: 'salida', x: 0, z: 0, nivel: 0 },
      { tipo: 'suelo', x: 1, z: 0, nivel: 0 },
      { tipo: 'brasas', x: 2, z: 0, nivel: 0 },
      { tipo: 'suelo', x: 3, z: 0, nivel: 0 },
      { tipo: 'hoyo', x: 4, z: 0, nivel: 0 },
      { tipo: 'suelo', x: 0, z: 1, nivel: 0 },
      { tipo: 'suelo', x: 1, z: 1, nivel: 0 },
      { tipo: 'suelo', x: 2, z: 1, nivel: 0 },
      { tipo: 'suelo', x: 3, z: 1, nivel: 0 },
    ],
  };
  const course = buildCourse(hole);
  const run = (z, speed) => {
    const world = createPhysics(RAPIER, course);
    const rules = createHoleRules(world, course, hole, { maxStrokes: 99 });
    rules.addPlayer('p');
    world.placeBall('p', { x: 0, y: BALL_RADIUS, z });
    rules.drainEvents();
    rules.hit('p', { x: 1, z: 0 }, speed);
    let reason = null;
    for (let i = 0; i < 360 && !reason; i++) {
      rules.step(world.params.PHYSICS_STEP);
      for (const e of rules.drainEvents()) if (e.type === 'fuera') reason = e.reason;
    }
    world.dispose();
    return reason;
  };
  const onCoals = run(0, 3); // por la fila de las brasas
  const beside = run(2, 3); // por la fila de al lado
  const problems = [];
  if (onCoals !== 'brasas') problems.push(`sobre las brasas: ${onCoals ?? 'no sale'}`);
  if (beside) problems.push(`por el suelo de al lado sale "${beside}"`);
  return { problems, info: `brasas: ${onCoals}; suelo: ${beside ?? 'sigue en juego'}` };
});

// Prompt 19: las esclusas de valle6 bajan en diagonal (n8 → n4 y una casilla al sur). Una bola parada
// en el canal, pegada al borde por donde llega la esclusa, no puede quedar aplastada ni meterse en el suelo
test('26. Esclusa en diagonal (valle6): no aplasta la bola que espera junto a su llegada', () => {
  const course = buildCourse(valle6);
  const world = createPhysics(RAPIER, course);
  world.addBall('p', { x: 8, y: 2 + BALL_RADIUS, z: 3.12 }); // canal (4, 2), a 12 cm del borde norte
  let lowest = Infinity;
  runUntil(world, 20, () => {
    const ball = world.getBallState('p');
    if (ball) lowest = Math.min(lowest, ball.position.y);
  });
  const end = world.getBallState('p');
  world.dispose();
  const problems = [];
  if (lowest < 2 + BALL_RADIUS - 0.03) problems.push(`la bola baja a y = ${lowest.toFixed(3)} (el canal está a 2)`);
  return { problems, info: `y mínima ${lowest.toFixed(3)}; acaba en (${end.position.x.toFixed(2)}, ${end.position.y.toFixed(2)}, ${end.position.z.toFixed(2)})` };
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
