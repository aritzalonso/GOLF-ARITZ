// Construye un hoyo en Node (sin navegador) y muestra un resumen en la consola.
// Uso: npm run check:course                      → comprueba el hoyo de pruebas (prueba.js)
//      npm run check:course -- ruta/al/hoyo.js   → comprueba otro archivo de hoyo

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildCourse } from '../shared/course/buildCourse.js';

const file = process.argv[2] ?? 'shared/holes/prueba.js';
const { default: holeData } = await import(pathToFileURL(path.resolve(file)).href);

const course = buildCourse(holeData);
const fmt = (v) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
const triangleCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

console.log(`\nHoyo: ${holeData.nombre} (${holeData.id}), par ${holeData.par}, ${holeData.piezas.length} piezas`);
console.log(`\nPartes: ${course.parts.length}`);
for (const { tag, geometry } of course.parts) {
  console.log(`  ${tag.padEnd(12)} ${String(triangleCount(geometry)).padStart(5)} triángulos`);
}

console.log(`\nObstáculos: ${course.obstacles.length}`);
for (const obstacle of course.obstacles) {
  const bodies = obstacle.bodies.map((b) => `${b.name}${b.movil ? ' (móvil)' : ''}: ${b.colliders.length} colisionadores`);
  console.log(`  ${obstacle.id.padEnd(14)} ${bodies.join(', ')}`);
}

console.log(`\nSpawn:  ${course.spawn ? fmt(course.spawn) : '—'}`);
console.log(`Hoyo:   ${course.hole ? `${fmt(course.hole.position)}  radio ${course.hole.radius}` : '—'}`);
console.log(`Límites: ${fmt(course.bounds.min)} → ${fmt(course.bounds.max)}`);
console.log(`killY:  ${course.killY}`);

// Comprobación extra: todos los triángulos del suelo deben mirar hacia arriba
const floor = course.parts.find((p) => p.tag === 'suelo').geometry;
const pos = floor.attributes.position;
const idx = floor.index;
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
let wrong = 0;
for (let i = 0; i < idx.count; i += 3) {
  a.fromBufferAttribute(pos, idx.getX(i));
  b.fromBufferAttribute(pos, idx.getX(i + 1));
  c.fromBufferAttribute(pos, idx.getX(i + 2));
  const normal = new THREE.Vector3().crossVectors(b.sub(a), c.sub(a));
  if (normal.y <= 0) wrong++;
}
console.log(`\nSuelo: ${pos.count} vértices tras unir repetidos; triángulos boca abajo: ${wrong}`);

console.log(`\nAvisos: ${course.warnings.length}`);
for (const w of course.warnings) console.log(`  - ${w}`);
console.log();
