// Mide cómo se comporta la bola en el laboratorio (shared/holes/lab.js), en Node (sin navegador).
// Usa el mismo medidor que el panel F1 (shared/physics/shotStats.js).
// Uso: npm run check:bounce
//
// 1. Distancia en la pista de césped a fuerza 25 %, 50 % y 100 %.
// 2. Choques contra una pared: de frente (3, 6 y 10 m/s) y a 45°.
// 3. Salto de la rampa sobre el hueco.
// 4. Caídas desde 1 m y 2 m sobre césped y goma.
// 5. Cruzar el hoyo rápido (¿salta por encima de las paredes?).
// 6. Distancia al 50 % en los carriles de hielo, arena y goma.
// 7. (prompt 20b) Tabla del rebote con su referencia real (shared/physics/bounceTable.js): caídas,
//    de frente, en ángulo, rasante (centro y unión de dos tramos), esquina, pared curva y copa.
// Con `-- --preset realista` (o golfit, actual) todo se mide con ese preset de rebote.

import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { BALL_RADIUS, MAX_SHOT_SPEED } from '../shared/constants.js';
import lab from '../shared/holes/lab.js';
import labCastillo from '../shared/holes/labCastillo.js';
import { defaultParams } from '../shared/physics/params.js';
import { BOUNCE_PRESETS, applyBouncePreset } from '../shared/physics/bouncePresets.js';
import { measureBounceTable, formatBounceTable } from '../shared/physics/bounceTable.js';

await RAPIER.init();
const course = buildCourse(lab);
// Preset de rebote (por defecto, el de siempre)
const presetArg = process.argv.indexOf('--preset');
const PRESET = presetArg >= 0 ? process.argv[presetArg + 1] : 'actual';
if (!BOUNCE_PRESETS[PRESET]) {
  console.error(`No existe el preset "${PRESET}" (hay: ${Object.keys(BOUNCE_PRESETS).join(', ')})`);
  process.exit(1);
}
const PARAMS = defaultParams();
applyBouncePreset(PARAMS, PRESET);
console.log(`Preset de rebote: ${BOUNCE_PRESETS[PRESET].nombre}`);
// Un mundo de física con el preset elegido
function createWorld() {
  const physics = createPhysics(RAPIER, course);
  Object.assign(physics.params, structuredClone(PARAMS));
  physics.applyParams();
  return physics;
}
const MAX_SECONDS = 25;

const NORTH = { x: 0, z: -1 };
const EAST = { x: 1, z: 0 };
const at = (point, dx = 0, dz = 0) => ({ x: point.x + dx, y: point.y + BALL_RADIUS, z: point.z + dz });
const pad = (value, width) => String(value).padStart(width);
const m = (v) => `${v.toFixed(2)} m`;
const s = (v) => `${v.toFixed(2)} s`;
const cm = (v) => `${(v * 100).toFixed(1)} cm`;
const pct = (v) => `${(v * 100).toFixed(0)} %`;

function newWorld(start) {
  const physics = createWorld();
  physics.addBall('b', start);
  physics.step(physics.params.PHYSICS_STEP * 30); // que se asiente
  return physics;
}

// Avanza paso a paso hasta que la bola se para, emboca o sale (toca el terreno o cae).
// onStep(estado, paso) se llama en cada paso. Devuelve las medidas del medidor y cómo acabó.
function run(physics, onStep = () => {}) {
  const dt = physics.params.PHYSICS_STEP;
  for (let i = 0; i < MAX_SECONDS / dt; i++) {
    physics.step(dt);
    const ball = physics.getBallState('b');
    onStep(ball, i);
    if (ball.contacts.includes('terreno') || ball.position.y < course.killY) {
      physics.removeBall('b'); // el medidor acaba con 'fuera'
      break;
    }
    if (ball.stopped || ball.holed) break;
  }
  const stats = physics.getShotStats('b');
  physics.dispose();
  return stats;
}

const ending = (stats) => ({ parada: 'se para', embocada: 'EMBOCA', fuera: 'FUERA' })[stats.end] ?? 'sin parar';

// --- 1. Distancia en la pista ---
console.log('\n1. Pista de césped, golpe hacia el norte:');
console.log('   fuerza   velocidad   recorrido   en línea recta   tiempo     final');
for (const power of [0.25, 0.5, 1]) {
  const physics = newWorld(course.spawn);
  physics.hit('b', NORTH, power * MAX_SHOT_SPEED);
  const st = run(physics);
  console.log(
    `   ${pad(pct(power), 5)}   ${pad(`${(power * MAX_SHOT_SPEED).toFixed(1)} m/s`, 8)}   ${pad(m(st.distance), 9)}` +
      `   ${pad(m(st.straight), 14)}   ${pad(s(st.time), 7)}    ${ending(st)}`,
  );
}

// --- 2. Choques contra pared ---
// Zona de paredes: casillas x 9..11, z -2..-4 → la pared este tiene la cara en x = 23 y la
// norte en z = -9. Medimos la velocidad justo antes del choque y 3 pasos después.
function wallHit(start, direction, speed, normalAxis) {
  const physics = newWorld(start);
  physics.hit('b', direction, speed);
  let before = null;
  let after = null;
  let later = null;
  let hop = 0;
  let last = null;
  let hitStep = null;
  const ball0 = { x: 0, y: 0, z: 0 }; // si se para antes de 0,3 s
  run(physics, (ball, i) => {
    const v = ball.velocity;
    // El choque: la componente hacia la pared cambia de signo
    if (hitStep === null && last && Math.sign(last[normalAxis]) !== Math.sign(v[normalAxis]) && Math.abs(last[normalAxis]) > 0.05) {
      before = last;
      hitStep = i;
    }
    if (hitStep !== null && i === hitStep + 3) after = { ...v };
    if (hitStep !== null && i === hitStep + 36) later = { ...v }; // 0,3 s después
    // Saltito tras el choque: altura del centro por encima de la de una bola apoyada
    if (hitStep !== null && i < hitStep + 60) hop = Math.max(hop, ball.position.y - BALL_RADIUS);
    last = { ...v };
    return false;
  });
  return { before, after, later: later ?? ball0, hop };
}

const horizontal = (v) => Math.hypot(v.x, v.z);
console.log('\n2a. Choque DE FRENTE contra la pared (madera), desde el centro de la zona hacia el este:');
console.log('   golpe      antes del choque   justo después   conserva   a los 0,3 s   saltito');
for (const speed of [3, 6, 10]) {
  const { before, after, later, hop } = wallHit(at(lab.laboratorio.puntos.paredes), EAST, speed, 'x');
  console.log(
    `   ${pad(`${speed} m/s`, 6)}     ${pad(`${horizontal(before).toFixed(2)} m/s`, 9)}        ${pad(`${horizontal(after).toFixed(2)} m/s`, 8)}` +
      `         ${pad(pct(horizontal(after) / horizontal(before)), 6)}     ${pad(`${horizontal(later).toFixed(2)} m/s`, 9)}   ${pad(cm(hop), 7)}`,
  );
}

console.log('\n2b. Choque A 45° contra la pared norte (5 m/s):');
{
  const diagonal = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
  const { before, after, hop } = wallHit(at(lab.laboratorio.puntos.paredes, -2, 0), diagonal, 5, 'z');
  // Ángulo con la pared (0° = paralela a la pared, 90° = de frente)
  const angleIn = (Math.atan2(Math.abs(before.z), Math.abs(before.x)) * 180) / Math.PI;
  const angleOut = (Math.atan2(Math.abs(after.z), Math.abs(after.x)) * 180) / Math.PI;
  console.log(
    `   entra a ${angleIn.toFixed(0)}° y ${horizontal(before).toFixed(2)} m/s → sale a ${angleOut.toFixed(0)}° y ` +
      `${horizontal(after).toFixed(2)} m/s (conserva ${pct(horizontal(after) / horizontal(before))}, saltito ${cm(hop)})`,
  );
}

// --- 3. Salto ---
// La rampa (casilla 14, -2) acaba en z = -5 a medio metro de altura; el hueco va de z = -5 a -7
console.log('\n3. Salto de la rampa sobre el hueco (2 m de hueco, se aterriza 0,5 m más abajo):');
console.log('   golpe      tiempo en el aire   altura máx.   aterriza (pasado el hueco)   botes   final');
for (const power of [0.8, 0.9, 1]) {
  const physics = newWorld(at(lab.laboratorio.puntos.salto));
  physics.hit('b', NORTH, power * MAX_SHOT_SPEED);
  let flying = 0;
  let landing = null;
  const st = run(physics, (ball) => {
    if (ball.contacts.length === 0) flying++;
    else {
      if (flying > 12 && landing === null && ball.position.z < -5) landing = ball.position.z;
      flying = 0;
    }
  });
  const landed = landing === null ? '—' : m(-7 - landing);
  console.log(
    `   ${pad(pct(power), 5)}      ${pad(s(st.airTime), 7)}            ${pad(cm(st.maxHeight), 8)}      ${pad(landed, 8)}` +
      `                     ${pad(st.bounces, 3)}    ${ending(st)}`,
  );
}

// --- 4. Caídas ---
console.log('\n4. Dejar caer la bola sobre la plataforma:');
console.log('   superficie   altura   botes   primer bote   tiempo hasta pararse');
for (const material of ['cesped', 'goma']) {
  for (const height of [1, 2]) {
    const floor = lab.laboratorio.caidas[material];
    const physics = createWorld();
    physics.addBall('b', at(floor));
    physics.dropBall('b', { x: floor.x, y: floor.y + BALL_RADIUS + height, z: floor.z });
    // Altura del primer bote: la más alta tras tocar el suelo por primera vez
    let touched = false;
    let firstBounce = 0;
    let left = false;
    const st = run(physics, (ball) => {
      const gap = ball.position.y - BALL_RADIUS - floor.y;
      if (ball.contacts.length > 0) {
        if (left) touched = 'segundo'; // ya ha vuelto a tocar: el primer bote ha terminado
        else touched = touched || 'primero';
      } else if (touched === 'primero') {
        left = true;
        firstBounce = Math.max(firstBounce, gap);
      }
    });
    console.log(`   ${material.padEnd(10)}   ${pad(`${height} m`, 5)}   ${pad(st.bounces, 5)}   ${pad(cm(firstBounce), 11)}   ${pad(s(st.time), 9)}`);
  }
}

// --- 5. Cruzar el hoyo ---
// Aterrizaje (14, -4) → hoyo en (28, -12). Se golpea desde el centro de la casilla de aterrizaje
console.log('\n5. Cruzar el hoyo rápido (desde 4 m antes, hacia el norte):');
console.log('   golpe     altura máx. sobre el suelo   final');
for (const speed of [4, 6, 8]) {
  const physics = newWorld({ x: 28, y: BALL_RADIUS, z: -8 });
  physics.hit('b', NORTH, speed);
  let maxGap = 0;
  const st = run(physics, (ball) => {
    maxGap = Math.max(maxGap, ball.position.y - BALL_RADIUS);
  });
  console.log(`   ${pad(`${speed} m/s`, 6)}    ${pad(cm(maxGap), 10)}                   ${ending(st)}`);
}

// --- 6. Carriles ---
console.log('\n6. Carriles de materiales, golpe al 50 % (5 m/s) hacia el norte:');
console.log('   material   recorrido   en línea recta   tiempo     final');
for (const material of ['hielo', 'arena', 'goma']) {
  const physics = newWorld(at(lab.laboratorio.puntos[material]));
  physics.hit('b', NORTH, 0.5 * MAX_SHOT_SPEED);
  const st = run(physics);
  console.log(`   ${material.padEnd(8)}   ${pad(m(st.distance), 9)}   ${pad(m(st.straight), 14)}   ${pad(s(st.time), 7)}    ${ending(st)}`);
}

// --- 7. Tabla del rebote (prompt 20b) ---
const courses = { lab: course, castillo: buildCourse(labCastillo), labData: lab, castilloData: labCastillo };
console.log(`
7. ${formatBounceTable(measureBounceTable(RAPIER, courses, PARAMS))}`);
console.log();
