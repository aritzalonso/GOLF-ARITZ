// Qué hay bajo el ratón en el editor (prompt 26a). El rayo del ratón se corta con el plano de un nivel (y = nivel × 0,5 m).
// Funciones sin DOM: reciben un THREE.Ray.

import * as THREE from 'three';
import { TILE_SIZE, RAMP_RISE } from '../../shared/constants.js';

const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

// Punto donde el rayo toca el plano del nivel (o null si mira hacia el cielo)
export function hitLevel(ray, level) {
  plane.constant = -level * RAMP_RISE;
  return ray.intersectPlane(plane, hit) ? hit.clone() : null;
}

// La casilla del plano de ese nivel bajo el rayo: { x, z } o null
export function pickCell(ray, level) {
  const point = hitLevel(ray, level);
  if (!point) return null;
  return { x: Math.round(point.x / TILE_SIZE), z: Math.round(point.z / TILE_SIZE) };
}

// Qué elemento del documento hay bajo el rayo: { kind, index } o null. Cada elemento se busca en el plano de SU nivel (una
// pieza elevada tapa el suelo que tiene detrás: gana el más cercano). Obstáculos y decoración ganan a la pieza que tienen
// debajo (por eso se les resta un poco a la distancia).
export function pickElement(ray, doc) {
  let best = null;
  const consider = (kind, index, level, test, bias) => {
    plane.constant = -level * RAMP_RISE;
    const point = ray.intersectPlane(plane, hit);
    if (!point || !test(point)) return;
    const distance = ray.origin.distanceTo(point) - bias;
    if (!best || distance < best.distance) best = { kind, index, distance };
  };
  doc.piezas.forEach((p, i) => {
    consider('piezas', i, p.nivel ?? 0, (pt) => Math.abs(pt.x - p.x * TILE_SIZE) <= TILE_SIZE / 2 && Math.abs(pt.z - p.z * TILE_SIZE) <= TILE_SIZE / 2, 0);
  });
  doc.obstaculos.forEach((o, i) => {
    consider('obstaculos', i, o.nivel ?? 0, (pt) => Math.hypot(pt.x - o.x * TILE_SIZE, pt.z - o.z * TILE_SIZE) <= TILE_SIZE * 0.6, 0.6);
  });
  doc.decoracion.forEach((d, i) => {
    consider('decoracion', i, d.nivel ?? 0, (pt) => Math.hypot(pt.x - d.x * TILE_SIZE, pt.z - d.z * TILE_SIZE) <= TILE_SIZE * 0.5, 0.4);
  });
  return best ? { kind: best.kind, index: best.index } : null;
}

// Casillas por las que pasa una línea entre dos casillas (Bresenham): al arrastrar rápido no se saltan casillas
export function cellsBetween(a, b) {
  const cells = [];
  let { x, z } = a;
  const dx = Math.abs(b.x - a.x);
  const dz = Math.abs(b.z - a.z);
  const sx = a.x < b.x ? 1 : -1;
  const sz = a.z < b.z ? 1 : -1;
  let error = dx - dz;
  for (let i = 0; i < 400; i++) {
    cells.push({ x, z });
    if (x === b.x && z === b.z) break;
    const e2 = 2 * error;
    if (e2 > -dz) {
      error -= dz;
      x += sx;
    }
    if (e2 < dx) {
      error += dx;
      z += sz;
    }
  }
  return cells;
}
