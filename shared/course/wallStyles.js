// Estilos de pared (prompt 15): 'madera' (la baranda de siempre), 'piedra' (muro bajo de sillería)
// y 'almena' (muro de piedra con almenas).
//
// El estilo SOLO cambia lo que se ve encima de la pared: la caja de la pared (la física) es la misma
// en los tres (WALL_HEIGHT × WALL_THICKNESS). Lo único físico que cambia es el material por defecto
// de la pared ('piedra' en los de piedra; con materialPared se puede forzar otro).
// - madera → remate redondeado (tag 'remate');
// - piedra → albardilla: losa plana un poco más ancha que el muro (tag 'albardilla');
// - almena → albardilla + almenas (merlones) cada ~0,4 m (también 'albardilla', solo visuales).
// Lo usan las paredes automáticas (walls.js) y las que hacen las piezas (pieceKit, rampa, curva…).

import * as THREE from 'three';
import { WALL_THICKNESS } from '../constants.js';
import { cylinderBetween, tubeAlong, sphereAt, quadPrism, block } from './geometry.js';

export const WALL_STYLES = ['madera', 'piedra', 'almena'];
export const DEFAULT_WALL_STYLE = 'madera';

export const CAP_RADIUS = WALL_THICKNESS / 2; // remate redondeado de la madera
const COPING_WIDTH = WALL_THICKNESS + 0.04; // la albardilla sobresale 2 cm por cada lado
const COPING_HEIGHT = 0.035;
const MERLON_STEP = 0.4; // una almena cada 40 cm (más o menos: se reparte el largo)
const MERLON_LENGTH = 0.17;
const MERLON_HEIGHT = 0.13;
const MERLON_WIDTH = WALL_THICKNESS;

// Material físico de la pared si el hoyo o la pieza no dicen otro
export const wallMaterialFor = (style) => (style === 'madera' ? 'madera' : 'piedra');

// Tag visual de lo de encima de la pared
export const capTag = (style) => (style === 'madera' ? 'remate' : 'albardilla');
// Tag visual del faldón de debajo de la pared (el borde fino, BASE_RIM): tierra bajo la madera y
// piedra ('zocalo') bajo los muros de piedra, para que el muro siga hasta la muralla sin una franja
// de tierra en medio
export const skirtTag = (style) => (style === 'madera' || !style ? 'base' : 'zocalo');

// Lo de encima de una pared que sigue la línea `line` ([{ x, y, z }, …]: el centro de la parte de
// arriba de la pared, de un extremo al otro). Devuelve { tag, geometries }
export function wallCap(line, style) {
  if (style === 'madera') {
    const tube = line.length === 2 ? cylinderBetween(line[0], line[1], CAP_RADIUS) : tubeAlong(line, CAP_RADIUS);
    // En una recta (2 puntos) las bolitas de las puntas las ponen los postes
    const ends = line.length === 2 ? [] : [sphereAt(line[0], CAP_RADIUS), sphereAt(line.at(-1), CAP_RADIUS)];
    return { tag: 'remate', geometries: [tube, ...ends] };
  }
  const geometries = [];
  for (let i = 0; i < line.length - 1; i++) geometries.push(slab(line[i], line[i + 1], COPING_WIDTH, 0, COPING_HEIGHT));
  if (style === 'almena') geometries.push(...merlons(line));
  return { tag: 'albardilla', geometries };
}

// Lo de encima de un poste de esquina (centro de su parte de arriba)
export function postCap(center, style) {
  if (style === 'madera') return { tag: 'remate', geometries: [sphereAt(center, CAP_RADIUS)] };
  const h = COPING_WIDTH / 2;
  const geometries = [block({ x0: center.x - h, x1: center.x + h, z0: center.z - h, z1: center.z + h, bottom: center.y, top: center.y + COPING_HEIGHT })];
  if (style === 'almena') {
    const m = MERLON_WIDTH / 2 + 0.01;
    const y = center.y + COPING_HEIGHT;
    geometries.push(block({ x0: center.x - m, x1: center.x + m, z0: center.z - m, z1: center.z + m, bottom: y, top: y + MERLON_HEIGHT * 1.25, withBottom: false }));
  }
  return { tag: 'albardilla', geometries };
}

// Añade el remate de una pared a las partes de una pieza (parts: { tag: [geometrías] })
export function addWallCap(parts, line, style) {
  const { tag, geometries } = wallCap(line, style);
  (parts[tag] ??= []).push(...geometries);
  return parts;
}

// Losa de a a b (puntos { x, y, z }), de ancho `width`, entre y + bottom e y + top. La altura sigue
// la recta de a a b (paredes inclinadas de las rampas)
function slab(a, b, width, bottom, top) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz) || 1;
  const nx = (-dz / length) * (width / 2);
  const nz = (dx / length) * (width / 2);
  const corners = [
    { x: a.x + nx, z: a.z + nz },
    { x: b.x + nx, z: b.z + nz },
    { x: b.x - nx, z: b.z - nz },
    { x: a.x - nx, z: a.z - nz },
  ];
  // Altura en (x, z): la de su proyección sobre la recta a-b
  const yAt = (x, z) => {
    const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1);
    return a.y + (b.y - a.y) * t;
  };
  return quadPrism(corners, { bottom: (x, z) => yAt(x, z) + bottom, top: (x, z) => yAt(x, z) + top });
}

// Almenas repartidas a lo largo de la línea (por su longitud real)
function merlons(line) {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const total = lengths.at(-1);
  const count = Math.max(1, Math.round(total / MERLON_STEP));
  const at = (s) => {
    let i = 1;
    while (i < line.length - 1 && lengths[i] < s) i++;
    const t = (s - lengths[i - 1]) / Math.max(lengths[i] - lengths[i - 1], 1e-9);
    const a = line[i - 1];
    const b = line[i];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  };
  const out = [];
  for (let k = 0; k < count; k++) {
    const center = (k + 0.5) * (total / count);
    const half = Math.min(MERLON_LENGTH, total / count - 0.04) / 2;
    const a = at(Math.max(0, center - half));
    const b = at(Math.min(total, center + half));
    out.push(slab(a, b, MERLON_WIDTH, COPING_HEIGHT, COPING_HEIGHT + MERLON_HEIGHT));
  }
  return out;
}
