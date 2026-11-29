// Pruebas de los presets de rebote (prompt 20b), en Node. Uso: npm run test:bounce
// Para cada preset (Actual, Realista, Golf It), contra la pared oeste de la pista del laboratorio:
// 1. Ángulo de salida: el esperado con su rebote, atan(e · tan θ / conservación de la parte paralela),
//    con ±5° a 30, 45 y 60° (5 m/s, centro de un tramo). Con uniones limpias (WALL_JOINT_FIX), también a
//    10 y 15° y en la unión de dos tramos, con ±4° (sin uniones limpias sería solo un AVISO: es el fallo
//    que arregla WALL_JOINT_FIX; desde el prompt 20c todos los presets las llevan).
// 2. Velocidad conservada: la parte normal de salida, a 0,15 o menos de su rebote (de frente y en ángulo).
// 3. Sin dobles botes: un solo cambio de sentido por choque y saltito < 2 cm a 8 m/s o menos.
// 4. Determinista: el mismo golpe dos veces da lo mismo bit a bit.
// 5. Uniones (prompt 20c): el mismo golpe en la unión de dos tramos y en el centro de un tramo sale igual
//    (±0,5° y ±2 puntos de velocidad normal), a 5, 10, 15, 30 y 45°.
// 6. "Actual" = los valores por defecto: la tabla de medidas sale idéntica con el preset y sin él.
// (Con un preset distinto de "Actual" NO se prueban los hoyos: eso será otro paso.)

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { defaultParams } from '../shared/physics/params.js';
import { BOUNCE_PRESETS, applyBouncePreset } from '../shared/physics/bouncePresets.js';
import { makeWorld, wallShot, measureBounceTable } from '../shared/physics/bounceTable.js';
import lab from '../shared/holes/lab.js';
import labCastillo from '../shared/holes/labCastillo.js';

await RAPIER.init();
const course = buildCourse(lab);
const CENTER = -6; // z de la pared donde hay el centro de un tramo
const JOINT = -5; // y una unión entre dos tramos
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;

let failures = 0;
let warnings = 0;
let total = 0;
function report(name, problems, info = '', warn = []) {
  total++;
  if (problems.length) failures++;
  if (warn.length) warnings++;
  const tag = problems.length ? 'FALLO' : warn.length ? 'AVISO' : 'OK   ';
  console.log(`${tag}  ${name}${info ? `  (${info})` : ''}`);
  for (const p of [...problems, ...warn]) console.log(`       - ${p}`);
}

for (const [id, preset] of Object.entries(BOUNCE_PRESETS)) {
  console.log(`\nPreset "${preset.nombre}"`);
  const params = defaultParams();
  applyBouncePreset(params, id);
  const e = params.WALL_RESTITUTION >= 0 ? params.WALL_RESTITUTION : params.SURFACES.madera.restitution;
  const fixed = params.WALL_JOINT_FIX === 1;
  const world = makeWorld(RAPIER, course, params);

  // 1. Ángulo de salida
  {
    const problems = [];
    const warn = [];
    const info = [];
    const cases = [[30, CENTER, 5], [45, CENTER, 5], [60, CENTER, 5]];
    const fine = [[10, CENTER], [15, CENTER], [10, JOINT], [15, JOINT], [30, JOINT]];
    for (const [angle, z] of fine) cases.push([angle, z, 4]);
    for (const [angle, z, tolerance] of cases) {
      const r = wallShot(world, angle, 5, z);
      const where = z === JOINT ? 'unión' : 'centro';
      if (!r) {
        problems.push(`${angle}° (${where}): no llega a la pared`);
        continue;
      }
      const expected = deg(Math.atan((e * Math.tan(rad(angle))) / (r.parallel ?? 1)));
      const off = Math.abs(r.outAngle - expected);
      info.push(`${angle}° ${where}: ${r.outAngle.toFixed(1)}° (esperado ${expected.toFixed(1)}°)`);
      if (off <= tolerance) continue;
      const text = `${angle}° (${where}): sale a ${r.outAngle.toFixed(1)}°, esperado ${expected.toFixed(1)}° ± ${tolerance}°`;
      // Sin uniones limpias, los ángulos rasantes y la unión son el fallo conocido
      if (!fixed && tolerance === 4) warn.push(`${text} (conocido: sin WALL_JOINT_FIX)`);
      else problems.push(text);
    }
    report('1. Ángulo de salida = el esperado con su rebote', problems, info.join(' · '), warn);
  }

  // 2. Velocidad conservada (parte normal)
  {
    const problems = [];
    const info = [];
    for (const [angle, run] of [[90, 0.4], [30, 1], [45, 1], [60, 1]]) {
      const r = wallShot(world, angle, 5, CENTER, run);
      if (!r) {
        problems.push(`${angle}°: no llega a la pared`);
        continue;
      }
      info.push(`${angle}°: ${Math.round(r.normal * 100)} %`);
      if (Math.abs(r.normal - e) > 0.15) problems.push(`${angle}°: conserva ${Math.round(r.normal * 100)} % de la normal (rebote ${e})`);
    }
    report(`2. Velocidad normal conservada ≈ rebote ${e}`, problems, info.join(' · '));
  }

  // 3. Sin dobles botes ni saltos
  {
    const problems = [];
    let maxHop = 0;
    for (const [angle, speed, run] of [[90, 5, 0.4], [90, 8, 0.4], [45, 5, 1], [45, 8, 1], [30, 8, 1]]) {
      const r = wallShot(world, angle, speed, CENTER, run);
      if (!r) continue;
      maxHop = Math.max(maxHop, r.hop);
      if (r.flips > 1) problems.push(`${angle}° a ${speed} m/s: ${r.flips} choques seguidos contra la pared`);
      if (r.hop >= 0.02) problems.push(`${angle}° a ${speed} m/s: salta ${(r.hop * 100).toFixed(1)} cm`);
    }
    report('3. Sin dobles botes y sin saltar (≤ 8 m/s)', problems, `saltito máximo ${(maxHop * 100).toFixed(1)} cm`);
  }

  // 4. Determinista
  {
    const one = JSON.stringify(wallShot(world, 37, 6, CENTER));
    const two = JSON.stringify(wallShot(world, 37, 6, CENTER));
    report('4. Determinista: el mismo golpe da lo mismo', one === two ? [] : ['dos golpes iguales dan resultados distintos']);
  }

  // 5. Uniones: igual en la unión que en el centro de un tramo
  {
    const problems = [];
    const info = [];
    for (const angle of [5, 10, 15, 30, 45]) {
      const center = wallShot(world, angle, 5, CENTER);
      const joint = wallShot(world, angle, 5, JOINT);
      if (!center || !joint) {
        problems.push(`${angle}°: no llega a la pared`);
        continue;
      }
      const dAngle = Math.abs(joint.outAngle - center.outAngle);
      const dNormal = Math.abs(joint.normal - center.normal);
      info.push(`${angle}°: ${center.outAngle.toFixed(1)}° / ${joint.outAngle.toFixed(1)}°`);
      if (dAngle > 0.5 || dNormal > 0.02) {
        problems.push(`${angle}°: centro ${center.outAngle.toFixed(1)}° (${Math.round(center.normal * 100)} %), unión ${joint.outAngle.toFixed(1)}° (${Math.round(joint.normal * 100)} %)`);
      }
    }
    report('5. En una unión de pared sale igual que en el centro de un tramo', problems, `centro / unión: ${info.join(' · ')}`);
  }
  world.physics.dispose();
}

// 6. "Actual" = los valores por defecto
{
  const courses = { lab: course, castillo: buildCourse(labCastillo), labData: lab, castilloData: labCastillo };
  const preset = defaultParams();
  applyBouncePreset(preset, 'actual');
  const a = JSON.stringify(measureBounceTable(RAPIER, courses, defaultParams()).sections);
  const b = JSON.stringify(measureBounceTable(RAPIER, courses, preset).sections);
  console.log();
  report('6. El preset "Actual" mide exactamente lo mismo que los valores por defecto', a === b ? [] : ['la tabla cambia']);
}

console.log(`\n${total - failures} de ${total} pruebas OK${warnings ? ` · ${warnings} con aviso` : ''}`);
process.exit(failures ? 1 : 0);
