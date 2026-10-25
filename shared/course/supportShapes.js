// Geometría de los soportes (prompt 13): columnas de roca y estructuras de madera.
// supports.js decide qué lleva cada casilla y llama a estas funciones. Coordenadas del mundo.

import * as THREE from 'three';
import { CUP_RADIUS } from '../constants.js';
import { UP, pushTriangle, geometryFromPositions, polygon, block, cylinderBetween } from './geometry.js';
import { smoothstep } from './random.js';

// --- Roca ---
const ROCK_ROW = 0.24; // alto de cada fila de la cara de roca (m)
const ROCK_SEGMENTS = 6; // trozos de cada lado
const BULGE = 0.3; // cuánto sale (o entra) la roca, como mucho
const STRATA = 0.14; // cada estrato (fila) sale o entra un poco entero: capas de roca
const SMOOTH_TOP = 0.25; // en los primeros 25 cm bajo el borde la roca no sobresale

// Columna de roca de una casilla.
// rect: { x0, x1, z0, z1 } su planta (ya con las cornisas o metida hacia dentro);
// sides: { N, E, S, O } cada uno 'expuesta' (cara con ruido), 'metida' (cara lisa, que no
// invade nada) o 'oculta' (sin cara: la tapa la casilla de al lado); top / bottom: alturas;
// hole: { x, z } para dejar un agujero en la tapa (bajo la copa del hoyo); noise: (a, b) → 0..1
export function rockColumn({ rect, sides, top, bottom, hole, noise }) {
  const { x0, x1, z0, z1 } = rect;
  // Anillo de puntos alrededor de la planta, en sentido horario visto desde arriba (N, E, S, O)
  const sideDefs = [
    { side: 'N', from: { x: x0, z: z0 }, to: { x: x1, z: z0 }, normal: { x: 0, z: -1 } },
    { side: 'E', from: { x: x1, z: z0 }, to: { x: x1, z: z1 }, normal: { x: 1, z: 0 } },
    { side: 'S', from: { x: x1, z: z1 }, to: { x: x0, z: z1 }, normal: { x: 0, z: 1 } },
    { side: 'O', from: { x: x0, z: z1 }, to: { x: x0, z: z0 }, normal: { x: -1, z: 0 } },
  ];
  const exposure = (side) => (sides[side] === 'expuesta' ? 1 : 0);
  const ring = []; // { x, z, normal, exposure, side (el del tramo que empieza aquí) }
  sideDefs.forEach((def, i) => {
    const previous = sideDefs[(i + 3) % 4];
    for (let k = 0; k < ROCK_SEGMENTS; k++) {
      const t = k / ROCK_SEGMENTS;
      const point = { x: def.from.x + (def.to.x - def.from.x) * t, z: def.from.z + (def.to.z - def.from.z) * t };
      let normal = def.normal;
      let e = exposure(def.side);
      if (k === 0) {
        // Esquina: si los dos lados tienen cara, la roca sale en diagonal; si uno está oculto (sigue
        // la casilla de al lado), solo cuenta el otro, y así coincide con el punto de la vecina
        const a = sides[previous.side] !== 'oculta';
        const b = sides[def.side] !== 'oculta';
        if (a && b) {
          normal = { x: (def.normal.x + previous.normal.x) / Math.SQRT2, z: (def.normal.z + previous.normal.z) / Math.SQRT2 };
          e = Math.min(exposure(def.side), exposure(previous.side));
        } else if (a) {
          normal = previous.normal;
          e = exposure(previous.side);
        }
      }
      ring.push({ ...point, normal, exposure: e, side: def.side });
    }
  });

  // Filas de arriba abajo; cada punto del anillo, desplazado según el ruido
  const rows = Math.max(1, Math.ceil((top - bottom) / ROCK_ROW));
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const y = top - ((top - bottom) * r) / rows;
    const ramp = smoothstep(0, SMOOTH_TOP, top - y);
    const stratum = (noise(17.3, y * 2.2) - 0.45) * STRATA; // la fila entera, a la misma altura
    grid.push(
      ring.map((p) => {
        const n1 = noise(p.x * 0.9 + p.z * 0.6, y * 1.4);
        const n2 = noise(p.x * 0.31 - p.z * 0.47 + 50, y * 0.5);
        const ledge = n2 > 0.66 ? ((n2 - 0.66) / 0.34) * 0.25 : 0; // algún saliente
        const d = p.exposure * ramp * ((n1 - 0.3) * BULGE + stratum + ledge);
        return new THREE.Vector3(p.x + p.normal.x * d, y, p.z + p.normal.z * d);
      }),
    );
  }

  const out = [];
  for (let i = 0; i < ring.length; i++) {
    if (sides[ring[i].side] === 'oculta') continue;
    const j = (i + 1) % ring.length;
    const outward = new THREE.Vector3(ring[i].normal.x, 0, ring[i].normal.z);
    for (let r = 0; r < rows; r++) {
      const a = grid[r][i];
      const b = grid[r][j];
      const c = grid[r + 1][j];
      const d = grid[r + 1][i];
      pushTriangle(out, a, b, c, outward);
      pushTriangle(out, a, c, d, outward);
    }
  }
  const faces = geometryFromPositions(out);
  // Tapa de arriba (la cornisa de hierba), con un agujero bajo la copa si hace falta
  const holes = hole ? [circle(hole, CUP_RADIUS + 0.06, 20)] : [];
  const cap = polygon(ring.map((p) => ({ x: p.x, z: p.z })), holes, top, UP);
  return [faces, cap];
}

function circle(center, radius, segments) {
  // Sentido contrario al contorno, como pide la triangulación para los agujeros
  return Array.from({ length: segments }, (_, k) => {
    const a = (-k / segments) * Math.PI * 2;
    return { x: center.x + Math.cos(a) * radius, z: center.z + Math.sin(a) * radius };
  });
}

// --- Madera ---
const PILLAR = 0.16; // lado de los pilares
const BEAM = 0.12; // alto de las vigas
const BRACE = 0.035; // radio de los travesaños en X
const RUNG = 0.025; // radio de los peldaños de la escalera

// Pilar cuadrado centrado en (x, z), de bottom a top
export function pillar(x, z, top, bottom) {
  const h = PILLAR / 2;
  return block({ x0: x - h, x1: x + h, z0: z - h, z1: z + h, bottom, top, withBottom: false });
}

// Viga horizontal bajo un borde, de a a b (puntos { x, z }), justo por debajo de top
export function beam(a, b, top) {
  const h = PILLAR / 2.5;
  const x0 = Math.min(a.x, b.x) - (a.x === b.x ? h : 0);
  const x1 = Math.max(a.x, b.x) + (a.x === b.x ? h : 0);
  const z0 = Math.min(a.z, b.z) - (a.z === b.z ? h : 0);
  const z1 = Math.max(a.z, b.z) + (a.z === b.z ? h : 0);
  return block({ x0, x1, z0, z1, bottom: top - BEAM, top });
}

// Travesaños en X entre dos pilares (a y b: { x, z }), de top a bottom
export function cross(a, b, top, bottom) {
  return [
    cylinderBetween({ x: a.x, y: top, z: a.z }, { x: b.x, y: bottom, z: b.z }, BRACE),
    cylinderBetween({ x: b.x, y: top, z: b.z }, { x: a.x, y: bottom, z: a.z }, BRACE),
  ];
}

// Escalera decorativa pegada a un lado: centro del lado { x, z }, dirección a lo largo del lado
// { x, z } (unitaria) y hacia fuera { x, z }
export function ladder(center, along, outward, top, bottom) {
  const parts = [];
  const offset = 0.12; // separada de los pilares
  const rails = [-0.22, 0.22].map((s) => ({ x: center.x + along.x * s + outward.x * offset, z: center.z + along.z * s + outward.z * offset }));
  for (const r of rails) parts.push(cylinderBetween({ x: r.x, y: bottom, z: r.z }, { x: r.x, y: top + 0.15, z: r.z }, RUNG * 1.4));
  for (let y = bottom + 0.25; y < top; y += 0.3) {
    parts.push(cylinderBetween({ x: rails[0].x, y, z: rails[0].z }, { x: rails[1].x, y, z: rails[1].z }, RUNG));
  }
  return parts;
}

