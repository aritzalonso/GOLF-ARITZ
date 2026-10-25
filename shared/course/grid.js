// Convenciones de la cuadrícula de piezas.
//
// - La pieza (x, z, nivel) tiene su centro en (x * TILE_SIZE, nivel * RAMP_RISE, z * TILE_SIZE).
// - Norte = -Z, Este = +X.
// - Los lados se numeran en sentido horario: 0 = N, 1 = E, 2 = S, 3 = O.
// - rot (0, 90, 180, 270) gira la pieza en sentido horario visto desde arriba.

import { TILE_SIZE, RAMP_RISE } from '../constants.js';

export const SIDE_NAMES = ['N', 'E', 'S', 'O'];

// Cuánto cambian x y z al cruzar cada lado hacia la casilla vecina
export const SIDE_DIRS = [
  { dx: 0, dz: -1 }, // N
  { dx: 1, dz: 0 }, // E
  { dx: 0, dz: 1 }, // S
  { dx: -1, dz: 0 }, // O
];

export const VALID_ROTATIONS = [0, 90, 180, 270];

export function oppositeSide(side) {
  return (side + 2) % 4;
}

// Al girar la pieza 90° en sentido horario, su lado N pasa a mirar al E, el E al S, etc.
export function localToWorldSide(localSide, rot) {
  return (localSide + rot / 90) % 4;
}

export function worldToLocalSide(worldSide, rot) {
  return (worldSide - rot / 90 + 4) % 4;
}

// Cómo es el borde de una pieza por un lado del mundo: { height } si conecta, null si no.
// { height, drop: true }: borde de caída, conecta con una pieza MÁS BAJA (ver walls.js).
// piece.sides son los lados de esa pieza ya calculados (pueden depender de sus parámetros)
export function pieceSide(piece, worldSide) {
  return piece.sides[worldToLocalSide(worldSide, piece.rot)];
}

export function cellKey(x, z) {
  return `${x},${z}`;
}

export function cellCenter(x, z, level) {
  return { x: x * TILE_SIZE, y: level * RAMP_RISE, z: z * TILE_SIZE };
}

// Texto para los avisos, por ejemplo: "rampa" en (x=3, z=-4, nivel 0)
export function describePiece(piece) {
  return `"${piece.tipo}" en (x=${piece.x}, z=${piece.z}, nivel ${piece.level})`;
}
