// Ayudas comunes para construir piezas (las básicas de pieces.js y las del prompt 12).

import * as THREE from 'three';
import { TILE_SIZE, WALL_HEIGHT, WALL_THICKNESS } from '../constants.js';
import { UP, DOWN, pushTriangle, geometryFromPositions, polygon, quadPrism } from './geometry.js';
import { addWallCap, skirtTag } from './wallStyles.js';

export const HALF = TILE_SIZE / 2;

export const FLAT = { height: 0 };
export const HIGH = { height: 1 };

export const SQUARE = [
  { x: -HALF, z: -HALF },
  { x: HALF, z: -HALF },
  { x: HALF, z: HALF },
  { x: -HALF, z: HALF },
];

// Placa que cierra el zócalo por debajo
export function bottomPlate(contour, ctx) {
  return polygon(contour, [], ctx.bottom, DOWN);
}

// Reparte el tramo [from, to] en `segments` trozos iguales: [from, …, to]
export function steps(from, to, segments) {
  return Array.from({ length: segments + 1 }, (_, i) => from + ((to - from) * i) / segments);
}

// Paredes propias de una pieza recta (que va de S a N) en sus lados E y O, por fuera del borde,
// siguiendo la altura del suelo en ese borde: floorAt(x, z), con x = ±HALF. Debajo de cada pared,
// su faldón hasta el fondo del zócalo; encima, el remate redondeado. Se hace a trozos a lo largo
// de z, así sigue cualquier perfil (joroba, rampa de salto, medio tubo…).
// extra: altura de más sobre WALL_HEIGHT (paredes más altas).
// Devuelve { pared, base, …remate } (el remate según el estilo de pared: tag 'remate' o
// 'albardilla'; ver wallStyles.js). Con mergeParts se juntan con el resto de partes de la pieza
export function sideWalls(ctx, floorAt, { segments = 16, extra = 0 } = {}) {
  const pared = [];
  const base = [];
  const caps = {};
  const zs = steps(HALF, -HALF, segments);
  for (const [x0, x1, edgeX] of [
    [HALF, HALF + WALL_THICKNESS, HALF],
    [-HALF - WALL_THICKNESS, -HALF, -HALF],
  ]) {
    const floor = (x, z) => floorAt(edgeX, z);
    const top = (x, z) => floorAt(edgeX, z) + WALL_HEIGHT + extra;
    for (let i = 0; i < segments; i++) {
      const corners = [
        { x: x0, z: zs[i] },
        { x: x1, z: zs[i] },
        { x: x1, z: zs[i + 1] },
        { x: x0, z: zs[i + 1] },
      ];
      // Entre dos trozos seguidos, la cara que comparten no hace falta
      const skipSides = [...(i > 0 ? [0] : []), ...(i < segments - 1 ? [2] : [])];
      pared.push(quadPrism(corners, { bottom: floor, top, withBottom: false, skipSides }));
      const skirt = quadPrism(corners, { bottom: ctx.bottom, top: floor, withTop: false, skipSides });
      if (skirtTag(ctx.wallStyle) === 'base') base.push(skirt);
      else (caps.zocalo ??= []).push(skirt); // bajo un muro de piedra, piedra (wallStyles.js)
    }
    const x = (x0 + x1) / 2;
    const capLine = zs.map((z) => ({ x, y: top(x, z), z }));
    addWallCap(caps, capLine, ctx.wallStyle);
  }
  return { pared, base, ...caps };
}

// Junta varias listas de partes ({ tag: [geometrías] }) en una sola
export function mergeParts(...list) {
  const out = {};
  for (const parts of list) for (const [tag, geometries] of Object.entries(parts)) (out[tag] ??= []).push(...geometries);
  return out;
}

// Superficie hecha con una rejilla de puntos: rows[i][j] = { x, y, z }. Cada cuadrito de la rejilla
// se parte en dos triángulos que miran hacia "facing" (hacia arriba si no se dice; una función
// (punto) => vector para superficies curvas, como el tubo).
export function gridSurface(rows, facing = UP) {
  const out = [];
  const v = (p) => new THREE.Vector3(p.x, p.y, p.z);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < rows[i].length - 1; j++) {
      const a = v(rows[i][j]);
      const b = v(rows[i][j + 1]);
      const c = v(rows[i + 1][j + 1]);
      const d = v(rows[i + 1][j]);
      const dir = typeof facing === 'function' ? facing(a.clone().add(b).add(c).add(d).multiplyScalar(0.25)) : facing;
      // Si dos puntos coinciden (el centro de un abanico), ese triángulo no tiene área: fuera,
      // que a la física no le gustan
      for (const [p, q, r] of [
        [a, b, c],
        [a, c, d],
      ]) {
        if (q.clone().sub(p).cross(r.clone().sub(p)).lengthSq() > 1e-12) pushTriangle(out, p, q, r, dir);
      }
    }
  }
  return geometryFromPositions(out);
}

// Suelo de una pieza recta (de S a N) con la altura que da heightAt(z), con solo 2 puntos por fila
// (x = ±halfWidth): así sus bordes N y S tienen solo las 2 esquinas y encajan limpios con un suelo
// normal
export function profileFloor(zs, heightAt, halfWidth = HALF) {
  return gridSurface(zs.map((z) => [
    { x: -halfWidth, y: heightAt(z), z },
    { x: halfWidth, y: heightAt(z), z },
  ]));
}
