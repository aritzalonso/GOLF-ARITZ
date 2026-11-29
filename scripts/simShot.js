// Simula un golpe en el hoyo de pruebas (shared/holes/prueba.js) en Node (sin navegador) y comprueba que la física es determinista.
// Uso: npm run sim                       → golpe por defecto (0°, 6 m/s)
//      npm run sim -- 90 4               → ángulo 90° (este) y 4 m/s
//      npm run sim -- 0 6 --traza        → además muestra la posición cada medio segundo
// Ángulo: 0 = norte (-Z), en sentido horario visto desde arriba (90 = este).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import hole01 from '../shared/holes/prueba.js';

const args = process.argv.slice(2);
const showTrace = args.includes('--traza');
const [angle = 0, speed = 6] = args.filter((a) => !a.startsWith('--')).map(Number);
const MAX_TIME = 20; // segundos simulados como máximo

await RAPIER.init();

const fmt = (v) => `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`;

function simulate(trace) {
  const course = buildCourse(hole01);
  const physics = createPhysics(RAPIER, course);
  const dt = physics.params.PHYSICS_STEP;
  physics.addBall('bola', course.spawn);

  const radians = (angle * Math.PI) / 180;
  physics.hit('bola', { x: Math.sin(radians), z: -Math.cos(radians) }, speed);

  let steps = 0;
  let stoppedAt = null;
  let holedAt = null;
  const traceEvery = Math.round(0.5 / dt);
  while (steps * dt < MAX_TIME && stoppedAt === null && holedAt === null) {
    physics.step(dt); // exactamente un paso fijo
    steps++;
    for (const event of physics.drainEvents()) {
      if (event.type === 'parada') stoppedAt = steps * dt;
      if (event.type === 'embocada') holedAt = steps * dt;
    }
    if (trace && steps % traceEvery === 0) {
      const s = physics.getState()[0];
      console.log(`  t=${(steps * dt).toFixed(1)}s  pos ${fmt(s.position)}  vel ${s.speed.toFixed(2)} m/s  ${s.surface ?? 'aire'}`);
    }
  }

  const state = physics.getState()[0];
  physics.dispose();
  return { steps, stoppedAt, holedAt, state };
}

console.log(`\nGolpe en ${hole01.nombre}: ángulo ${angle}°, velocidad ${speed} m/s`);
const first = simulate(showTrace);
const { state } = first;

console.log(`\nPosición final: ${fmt(state.position)}  (superficie: ${state.surface ?? 'aire'})`);
if (first.holedAt !== null) console.log(`¡Embocada! a los ${first.holedAt.toFixed(2)} s`);
else if (first.stoppedAt !== null) console.log(`Parada a los ${first.stoppedAt.toFixed(2)} s`);
else console.log(`No se ha parado en ${MAX_TIME} s (velocidad final ${state.speed.toFixed(3)} m/s)`);
console.log(`Embocada: ${state.holed ? 'sí' : 'no'}`);

// Determinismo: el mismo golpe en un mundo nuevo debe dar exactamente lo mismo
const second = simulate(false);
const snapshot = (r) =>
  JSON.stringify([r.steps, r.state.position, r.state.rotation, r.state.velocity, r.state.stopped, r.state.holed]);
console.log(`Determinista: ${snapshot(first) === snapshot(second) ? 'sí' : 'NO'}\n`);
