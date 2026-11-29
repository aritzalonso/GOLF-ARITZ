// Prueba de desplazamiento (prompt 24, npm run test:shift): el MISMO hoyo movido 0, 50, 100 y 200 m tiene que dar
// el mismo resultado en su ruta de prueba y en la prueba B de la copa.
//
// "El mismo resultado" = en cada golpe, los mismos eventos (el motivo de "fuera" y si emboca), el mismo nivel y la
// bola parada a menos de MAX_DRIFT del sitio del origen; y el mismo estado y golpes al final. La posición bit a bit NO puede ser igual: Rapier calcula en float32 y
// 200,3 m se guarda con menos decimales que 0,3 m (unos 15 µm frente a 0,03 µm), y en los rebotes esa diferencia
// crece hasta milímetros. Por eso se enseña también la mayor diferencia de posición (ya devuelta a su sitio).
//
//   npm run test:shift              → 6 hoyos × 0/50/100/200 m (y uno también en z)
//   npm run test:shift -- --rapida  → 3 hoyos × 0/200 m (lo usa npm test)

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { getHole } from '../shared/holes/index.js';
import { shiftHole } from '../shared/holes/shiftHole.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { TILE_SIZE, CUP_RADIUS } from '../shared/constants.js';
import { playShots, cupReachable, tileOf } from './holeRoutes.js';

await RAPIER.init();

// Barrido denso: rayos verticales dentro del agujero (72 ángulos × 4 radios, también justo sobre los ejes);
// devuelve cuántos NO tocan la copa
function denseCupMisses(data) {
  const course = buildCourse(data);
  const physics = createPhysics(RAPIER, course);
  const cup = course.hole.position;
  let misses = 0;
  for (const r of [0, 0.05, 0.1, CUP_RADIUS - 0.02]) {
    for (let k = 0; k < (r ? 72 : 1); k++) {
      const a = (k / 72) * Math.PI * 2;
      const hit = physics.query.ray({ x: cup.x + Math.cos(a) * r, y: cup.y + 2, z: cup.z + Math.sin(a) * r }, { x: 0, y: -1, z: 0 }, 3);
      if (!hit || hit.tag !== 'copa') misses++;
    }
  }
  physics.dispose();
  return misses;
}

const quick = process.argv.includes('--rapida');
const HOLES = quick ? ['hole01', 'mazmorras2', 'torneo6'] : ['hole01', 'valle3', 'cascadas4', 'mazmorras2', 'fortaleza4', 'torneo6'];
const METERS = quick ? [0, 200] : [0, 50, 100, 200];
const MAX_DRIFT = 0.75; // m
const Z_TOO = 'valle3'; // este se mueve también hacia el sur, en diagonal

let failed = 0;
const fail = (text) => {
  failed++;
  console.log(`  FALLO: ${text}`);
};

// Resultado de una ruta, en casillas del hoyo ORIGINAL (se quita el desplazamiento)
function routeSummary(data, dx, dz) {
  const result = playShots(data, data.rutaPrueba);
  const back = (p) => (p ? { x: p.x - dx * TILE_SIZE, y: p.y, z: p.z - dz * TILE_SIZE } : null);
  const shots = result.shots.map((s) => {
    const where = back(s.where);
    const t = where ? tileOf(where) : null;
    return {
      key: `n${t ? t.nivel : '-'}|${s.out ?? ''}|${s.events.includes('embocada') ? 'E' : ''}`,
      tile: t ? `(${t.x},${t.z})` : '-',
      where,
    };
  });
  return { shots, key: `${result.status}:${result.strokes}` };
}

const t0 = Date.now();
for (const id of HOLES) {
  const original = getHole(id);
  if (!original.rutaPrueba) continue;
  const offsets = METERS.map((m) => ({ dx: m / TILE_SIZE, dz: 0 }));
  if (id === Z_TOO && !quick) offsets.push({ dx: 100 / TILE_SIZE, dz: 100 / TILE_SIZE });
  let reference = null;
  let maxDiff = 0;
  const lines = [];
  for (const { dx, dz } of offsets) {
    const data = dx || dz ? shiftHole(original, dx, dz) : original;
    const cup = cupReachable(data);
    const misses = denseCupMisses(data);
    if (misses) cup.problems.push(`${misses} de 289 rayos del barrido denso no tocan la copa`);
    const route = routeSummary(data, dx, dz);
    const label = `${dx * TILE_SIZE} m${dz ? ` + ${dz * TILE_SIZE} m al sur` : ''}`;
    lines.push(`    ${label.padEnd(18)} B: ${cup.problems.length ? `${cup.problems.length} problemas` : 'ok'} · ruta ${route.key} · ${route.shots.map((s) => `${s.tile}${s.key}`).join('  ')}`);
    if (cup.problems.length) fail(`${id} a ${label}: la prueba B falla (${cup.problems[0]})`);
    if (!reference) reference = route;
    else {
      if (route.key !== reference.key) fail(`${id} a ${label}: la ruta acaba ${route.key} (en el origen ${reference.key})`);
      route.shots.forEach((s, i) => {
        const r = reference.shots[i];
        if (!r || s.key !== r.key) fail(`${id} a ${label}: el golpe ${i + 1} acaba ${s.key} (en el origen ${r?.key})`);
        else if (s.where && r.where) {
          const d = Math.hypot(s.where.x - r.where.x, s.where.y - r.where.y, s.where.z - r.where.z);
          maxDiff = Math.max(maxDiff, d);
          if (d > MAX_DRIFT) fail(`${id} a ${label}: el golpe ${i + 1} para a ${d.toFixed(2)} m del sitio del origen`);
        }
      });
    }
  }
  console.log(`${id}: mayor diferencia de posición al acabar un golpe ${(maxDiff * 1000).toFixed(2)} mm`);
  for (const l of lines) console.log(l);
}
console.log(`\n${failed ? `${failed} FALLO(S)` : 'OK: todos los hoyos dan lo mismo en cualquier sitio'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(failed ? 1 : 0);
