// Piezas de los campos de trigo (prompt 18b, Valle de los Molinos): trigal y sendero.
// Mismo formato que pieces.js: sides [N, E, S, O] con la pieza sin girar y build(ctx).
//
// El trigo es ZONA-FUERA (tag 'zona-fuera'): si la bola lo toca, vuelve a su último golpe ("Zona
// prohibida"). Está 1 cm por debajo del suelo del camino: así solo lo toca la bola que ya ha salido
// del camino (con el trigo a ras, la bola que rueda pegada al borde lo rozaba). Las matas de trigo
// las pone el cliente encima (client/holeDecor.js) con fieldAt.
//
// - trigal: casilla entera de trigo. Conecta por los 4 lados: no hay pared entre el camino y el trigo.
// - sendero: camino de tierra estrecho con trigo a los lados. Parámetros:
//   ancho: fracción de la casilla (por defecto 0,5 = 1 m);
//   forma: 'recto' (de S a N) | 'curva' (en L, de S a E).
//   Conecta por los 4 lados (por los que no lleva camino, con el trigo de al lado).

import { TILE_SIZE } from '../constants.js';
import { polygon } from './geometry.js';
import { HALF, FLAT, SQUARE, bottomPlate } from './pieceKit.js';

const FIELD_DROP = 0.01; // el trigo, 1 cm por debajo del camino
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
export const pathHalfWidth = (params) => (TILE_SIZE * clamp(params.ancho ?? 0.5, 0.15, 0.9)) / 2;
export const FIELD_PIECES_TYPES = ['trigal', 'sendero'];

// ¿Hay trigo en el punto local (x, z) de esta pieza (sin girar)? Lo usa el cliente para las matas
export function fieldAt(tipo, params, x, z) {
  if (tipo === 'trigal') return true;
  if (tipo !== 'sendero') return false;
  const w = pathHalfWidth(params);
  if (params.forma === 'curva') {
    const vertical = Math.abs(x) <= w && z >= -w; // del borde S al centro
    const horizontal = Math.abs(z) <= w && x >= -w; // del centro al borde E
    return !(vertical || horizontal);
  }
  return Math.abs(x) > w;
}

const trigal = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    return { parts: { 'zona-fuera': [polygon(SQUARE, [], -FIELD_DROP)], base: [bottomPlate(SQUARE, ctx)] } };
  },
};

const sendero = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  defaultLook: 'tierra', // se ve de tierra; la física, la del césped
  build(ctx) {
    const w = pathHalfWidth(ctx.params);
    let path;
    let field;
    if (ctx.params.forma === 'curva') {
      path = [
        { x: -w, z: HALF },
        { x: w, z: HALF },
        { x: w, z: w },
        { x: HALF, z: w },
        { x: HALF, z: -w },
        { x: -w, z: -w },
      ];
      field = [
        [
          { x: -HALF, z: -HALF },
          { x: HALF, z: -HALF },
          { x: HALF, z: -w },
          { x: -w, z: -w },
          { x: -w, z: HALF },
          { x: -HALF, z: HALF },
        ],
        [
          { x: w, z: w },
          { x: HALF, z: w },
          { x: HALF, z: HALF },
          { x: w, z: HALF },
        ],
      ];
    } else {
      path = [
        { x: -w, z: -HALF },
        { x: w, z: -HALF },
        { x: w, z: HALF },
        { x: -w, z: HALF },
      ];
      field = [-1, 1].map((s) => {
        const a = s * w;
        const b = s * HALF;
        return [
          { x: Math.min(a, b), z: -HALF },
          { x: Math.max(a, b), z: -HALF },
          { x: Math.max(a, b), z: HALF },
          { x: Math.min(a, b), z: HALF },
        ];
      });
    }
    return {
      parts: {
        suelo: [polygon(path)],
        'zona-fuera': field.map((contour) => polygon(contour, [], -FIELD_DROP)),
        base: [bottomPlate(SQUARE, ctx)],
      },
    };
  },
};

// Prompt 23b (El Torneo, la herrería): casilla de brasas. Misma idea que el trigal (zona prohibida, 1 cm por
// debajo del camino, conecta por los 4 lados) con su propio tag 'brasas' para dibujarla como carbón al rojo
const brasas = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    return { parts: { brasas: [polygon(SQUARE, [], -FIELD_DROP)], base: [bottomPlate(SQUARE, ctx)] } };
  },
};

export const FIELD_PIECES = { trigal, sendero, brasas };
