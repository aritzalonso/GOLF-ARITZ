// Geometría de los soportes (prompt 13): columnas de roca y estructuras de madera.
// supports.js decide qué lleva cada casilla y llama a estas funciones. Coordenadas del mundo.

import * as THREE from 'three';
import { CUP_RADIUS } from '../constants.js';
import { UP, pushTriangle, geometryFromPositions, polygon, block, cylinderBetween, quadPrism } from './geometry.js';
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
export function rockColumn({ rect, sides, top, bottom, hole, noise, shift = { x: 0, z: 0 } }) {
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
        // el ruido, en el sitio original del hoyo (prompt 24: un hoyo desplazado tiene las mismas rocas)
        const px = p.x - shift.x;
        const pz = p.z - shift.z;
        const n1 = noise(px * 0.9 + pz * 0.6, y * 1.4);
        const n2 = noise(px * 0.31 - pz * 0.47 + 50, y * 0.5);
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

// --- Muralla (prompt 15) ---
// Columna de sillería: como la de roca, pero con caras planas (la textura pone los bloques) y, en
// los lados expuestos, contrafuertes y saeteras. Mismos parámetros que rockColumn (sin noise).
// Los contrafuertes salen solo hacia fuera de los lados 'expuesta' y empiezan BUTTRESS_DROP por
// debajo del borde: nunca invaden el juego. Devuelve { solid: [geometrías], slits: [geometrías] }
const BUTTRESS_OUT = 0.25; // cuánto sale el contrafuerte
const BUTTRESS_WIDTH = 0.34;
const BUTTRESS_DROP = 0.5; // empieza tanto por debajo de la parte de arriba de la muralla
const BUTTRESS_SLOPE = 0.3; // su parte de arriba baja esto hacia fuera (inclinada)
const SLIT_MIN_HEIGHT = 1.5; // caras más bajas no llevan saeteras
const SLIT = { width: 0.07, height: 0.42, out: 0.012 };

export function wallColumn({ rect, sides, top, bottom, hole }) {
  const { x0, x1, z0, z1 } = rect;
  const defs = [
    { side: 'N', from: { x: x0, z: z0 }, to: { x: x1, z: z0 }, normal: { x: 0, z: -1 } },
    { side: 'E', from: { x: x1, z: z0 }, to: { x: x1, z: z1 }, normal: { x: 1, z: 0 } },
    { side: 'S', from: { x: x1, z: z1 }, to: { x: x0, z: z1 }, normal: { x: 0, z: 1 } },
    { side: 'O', from: { x: x0, z: z1 }, to: { x: x0, z: z0 }, normal: { x: -1, z: 0 } },
  ];
  const out = [];
  const solid = [];
  const slits = [];
  for (const def of defs) {
    if (sides[def.side] === 'oculta') continue;
    const a = new THREE.Vector3(def.from.x, top, def.from.z);
    const b = new THREE.Vector3(def.to.x, top, def.to.z);
    const c = new THREE.Vector3(def.to.x, bottom, def.to.z);
    const d = new THREE.Vector3(def.from.x, bottom, def.from.z);
    pushTriangle(out, a, b, c, new THREE.Vector3(def.normal.x, 0, def.normal.z));
    pushTriangle(out, a, c, d, new THREE.Vector3(def.normal.x, 0, def.normal.z));
    if (sides[def.side] !== 'expuesta') continue;

    // Contrafuertes: uno en el centro del lado (y uno en cada esquina si el lado de al lado
    // también está expuesto, en diagonal no: se ponen en los dos lados, junto a la esquina)
    const length = Math.hypot(def.to.x - def.from.x, def.to.z - def.from.z);
    const along = { x: (def.to.x - def.from.x) / length, z: (def.to.z - def.from.z) / length };
    const height = top - bottom;
    if (height > BUTTRESS_DROP + 0.4) {
      for (const t of [BUTTRESS_WIDTH / 2, length / 2, length - BUTTRESS_WIDTH / 2]) {
        solid.push(buttress(def.from, along, def.normal, t, top - BUTTRESS_DROP, bottom));
      }
    }
    // Saeteras: rendijas oscuras entre los contrafuertes, a un tercio de la altura
    if (height >= SLIT_MIN_HEIGHT) {
      for (const t of [length * 0.27, length * 0.73]) {
        const cx = def.from.x + along.x * t + def.normal.x * SLIT.out;
        const cz = def.from.z + along.z * t + def.normal.z * SLIT.out;
        const y = top - Math.min(0.9, height * 0.35);
        const hw = SLIT.width / 2;
        slits.push(
          block({
            x0: cx - Math.abs(along.x) * hw - Math.abs(def.normal.x) * SLIT.out,
            x1: cx + Math.abs(along.x) * hw + Math.abs(def.normal.x) * SLIT.out,
            z0: cz - Math.abs(along.z) * hw - Math.abs(def.normal.z) * SLIT.out,
            z1: cz + Math.abs(along.z) * hw + Math.abs(def.normal.z) * SLIT.out,
            bottom: y - SLIT.height / 2,
            top: y + SLIT.height / 2,
          }),
        );
      }
    }
  }
  const holes = hole ? [circle(hole, CUP_RADIUS + 0.06, 20)] : [];
  const cap = polygon(
    defs.map((def) => def.from),
    holes,
    top,
    UP,
  );
  return { solid: [geometryFromPositions(out), cap, ...solid], slits };
}

// Contrafuerte pegado a una cara: from + along × t es su centro en la cara; sale hacia normal.
// La parte de arriba baja hacia fuera (inclinada), como los de verdad
function buttress(from, along, normal, t, top, bottom) {
  const h = BUTTRESS_WIDTH / 2;
  const base = { x: from.x + along.x * t, z: from.z + along.z * t };
  const corners = [
    { x: base.x - along.x * h, z: base.z - along.z * h },
    { x: base.x + along.x * h, z: base.z + along.z * h },
    { x: base.x + along.x * h + normal.x * BUTTRESS_OUT, z: base.z + along.z * h + normal.z * BUTTRESS_OUT },
    { x: base.x - along.x * h + normal.x * BUTTRESS_OUT, z: base.z - along.z * h + normal.z * BUTTRESS_OUT },
  ];
  // Distancia hacia fuera desde la cara: 0 en la cara, BUTTRESS_OUT en la punta
  const outward = (x, z) => (x - base.x) * normal.x + (z - base.z) * normal.z;
  return quadPrism(corners, { bottom, top: (x, z) => top - (outward(x, z) / BUTTRESS_OUT) * BUTTRESS_SLOPE, withBottom: false });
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

