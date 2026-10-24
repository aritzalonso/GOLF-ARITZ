// Mide los rebotes de la bola en hole01, en Node (sin navegador):
// 1. Choques de frente contra una pared: velocidad justo antes y justo después.
// 2. Despegues del suelo: en varios recorridos (bajar la rampa, cruzar uniones, chocar con
//    paredes) cuenta el tiempo en el aire y la velocidad máxima hacia arriba.
// Uso: npm run check:bounce

import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import hole01 from '../shared/holes/hole01.js';

await RAPIER.init();
const course = buildCourse(hole01);

function newWorld(start) {
  const physics = createPhysics(RAPIER, course);
  physics.addBall('b', start);
  physics.step(physics.params.PHYSICS_STEP * 30); // que se asiente
  return physics;
}

// --- 1. Choque de frente contra la pared este de la salida ---
// Se lanza desde el oeste de la casilla hacia el este y se mira vx justo antes de que cambie
// de signo (antes del choque) y unos pasos después (ya rebotada)
console.log('\nChoque de frente contra una pared (desde la salida hacia el este):');
console.log('  golpe      antes del choque   después del choque   conserva');
for (const speed of [3, 6, 10]) {
  const physics = newWorld({ x: -0.8, y: 0.1, z: 0 });
  const dt = physics.params.PHYSICS_STEP;
  physics.hit('b', { x: 1, z: 0 }, speed);
  let before = null;
  let after = null;
  let lastVx = 0;
  for (let i = 0; i < 240 && after === null; i++) {
    physics.step(dt);
    const vx = physics.getBallState('b').velocity.x;
    if (before === null && lastVx > 0 && vx < 0) {
      before = lastVx;
      physics.step(dt * 3); // unos pasos tras el choque
      after = -physics.getBallState('b').velocity.x;
    }
    lastVx = vx;
  }
  physics.dispose();
  console.log(
    `  ${String(speed).padStart(3)} m/s    ${before.toFixed(2).padStart(6)} m/s         ` +
      `${after.toFixed(2).padStart(6)} m/s          ${((after / before) * 100).toFixed(0).padStart(3)} %`,
  );
}

// --- 2. Despegues del suelo ---
const trips = [
  { name: 'Bajar la rampa a 6 m/s', start: { x: 6, y: 0.6, z: -10 }, dir: { x: 0, z: 1 }, speed: 6 },
  { name: 'Subir la rampa a 8 m/s', start: { x: 6, y: 0.1, z: -5 }, dir: { x: 0, z: -1 }, speed: 8 },
  { name: 'Salida al norte a 10 m/s (uniones, curva)', start: { x: 0, y: 0.1, z: 0 }, dir: { x: 0, z: -1 }, speed: 10 },
  { name: 'Zona ancha en diagonal a 10 m/s (paredes)', start: { x: 4, y: 0.1, z: -4 }, dir: { x: 1, z: -0.6 }, speed: 10 },
];
console.log('\nDespegues del suelo (bola a más de 5 mm del suelo):');
console.log('  recorrido                                    tiempo en el aire   altura máx.   vel. máx. separándose del suelo');
for (const trip of trips) {
  const physics = newWorld(trip.start);
  const dt = physics.params.PHYSICS_STEP;
  physics.hit('b', trip.dir, trip.speed);
  let airTime = 0;
  let maxHeight = 0;
  let maxUp = 0;
  for (let i = 0; i < 120 * 8; i++) {
    physics.step(dt);
    const ball = physics.getBallState('b');
    if (!ball || ball.stopped) break;
    // Velocidad perpendicular al suelo que tiene debajo (subir una rampa no cuenta: va paralela)
    if (ball.onGround) {
      const { velocity: v, groundNormal: n } = ball;
      maxUp = Math.max(maxUp, v.x * n.x + v.y * n.y + v.z * n.z);
    }
    const gap = groundGap(physics, ball);
    if (gap > 0.005) airTime += dt;
    maxHeight = Math.max(maxHeight, gap);
  }
  physics.dispose();
  console.log(
    `  ${trip.name.padEnd(44)} ${airTime.toFixed(2).padStart(6)} s        ${(maxHeight * 100).toFixed(1).padStart(5)} cm` +
      `      ${maxUp.toFixed(2).padStart(5)} m/s`,
  );
}
console.log();

// Distancia entre la bola y el suelo que tiene debajo (0 = apoyada).
// Sobre la rampa, una bola apoyada tiene el centro a r / cos(pendiente) del suelo, no a r.
function groundGap(physics, ball) {
  const { x, y, z } = ball.position;
  const RAMP_COS = 2 / Math.hypot(2, 0.5);
  // Suelo de hole01 en ese punto: nivel 0, nivel 1 o rampa (casilla x=3, z=-4)
  if (z < -9) return y - 0.5 - 0.1;
  if (z < -7 && x > 5 && x < 7) return y - 0.5 * ((-7 - z) / 2) - 0.1 / RAMP_COS;
  return y - 0.1;
}
