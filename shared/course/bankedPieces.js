// Piezas de curva peraltada y pasarela (prompt 12).
// Mismo formato que pieces.js: sides [N, E, S, O] con la pieza sin girar y build(ctx).

import { TILE_SIZE, WALL_HEIGHT, WALL_THICKNESS } from '../constants.js';
import { polygon, quadPrism, block } from './geometry.js';
import { addWallCap, skirtTag } from './wallStyles.js';
import { HALF, FLAT, bottomPlate, gridSurface, mergeParts } from './pieceKit.js';

// --- curva-peraltada ---
// Como la curva normal (cuarto de círculo de radio TILE_SIZE con centro en la esquina SE; conecta
// por S y E), pero el suelo se inclina hacia DENTRO, para tomarla rápido sin chocar con la pared:
//   altura = peralte × (r / R)² × sen(2θ)
// θ va de 0 (borde E) a 90° (borde S): sen(2θ) vale 0 en los dos bordes, así que el suelo es plano
// justo donde se une con las piezas de al lado, y el peralte es máximo a mitad de la curva.
// La pared de fuera es más alta en el centro (hasta EXTRA_WALL más).
// Parámetro: peralte (m en el borde exterior, por defecto 0,35).

const RADIAL = 6; // anillos del suelo
const ANGULAR = 24; // trozos del arco
const EXTRA_WALL = 0.2;
const R = TILE_SIZE;

const polar = (r, theta) => ({ x: HALF - r * Math.sin(theta), z: HALF - r * Math.cos(theta) });

const curvaPeraltada = {
  sides: [null, FLAT, FLAT, null],
  build(ctx) {
    const bank = Math.min(Math.max(ctx.params.peralte ?? 0.35, 0), 0.8);
    const heightAt = (r, theta) => bank * Math.min(r / R, 1) ** 2 * Math.sin(2 * theta);
    // Altura del suelo en un punto (x, z) cualquiera de la pieza
    const heightXZ = (x, z) => heightAt(Math.hypot(HALF - x, HALF - z), Math.atan2(HALF - x, HALF - z));
    const thetas = Array.from({ length: ANGULAR + 1 }, (_, j) => (j / ANGULAR) * (Math.PI / 2));

    // Suelo: rejilla en anillos. El primer "anillo" (r = 0) es un único punto, la esquina SE
    const rows = [];
    for (let i = 0; i <= RADIAL; i++) {
      const r = (R * i) / RADIAL;
      rows.push(thetas.map((theta) => ({ ...polar(r, theta), y: heightAt(r, theta) })));
    }
    const floor = gridSurface(rows);

    // Pared de fuera, a trozos, y su faldón
    const pared = [];
    const base = [];
    const top = (x, z) => {
      const theta = Math.atan2(HALF - x, HALF - z);
      return heightAt(R, theta) + WALL_HEIGHT + EXTRA_WALL * Math.sin(2 * theta);
    };
    const floorAtWall = (x, z) => heightAt(R, Math.atan2(HALF - x, HALF - z));
    for (let j = 0; j < ANGULAR; j++) {
      const corners = [polar(R, thetas[j]), polar(R + WALL_THICKNESS, thetas[j]), polar(R + WALL_THICKNESS, thetas[j + 1]), polar(R, thetas[j + 1])];
      const skipSides = [...(j > 0 ? [0] : []), ...(j < ANGULAR - 1 ? [2] : [])];
      pared.push(quadPrism(corners, { bottom: floorAtWall, top, withBottom: false, skipSides }));
      base.push(quadPrism(corners, { bottom: ctx.bottom, top: floorAtWall, withTop: false, skipSides }));
    }
    const capLine = thetas.map((theta) => {
      const p = polar(R + WALL_THICKNESS / 2, theta);
      return { ...p, y: top(p.x, p.z) };
    });
    const quarter = [{ x: HALF, z: HALF }, ...thetas.map((theta) => polar(R, theta))];

    return {
      parts: {
        suelo: [floor],
        pared,
        ...mergeParts(addWallCap({}, capLine, ctx.wallStyle), { base: [bottomPlate(quarter, ctx)] }, { [skirtTag(ctx.wallStyle)]: base }),
      },
    };
  },
};

// --- pasarela ---
// Tablón estrecho SIN paredes: conecta por N y S y, si te sales por los lados, caes (al terreno:
// fuera de límites). Parámetro: ancho, en fracción de la casilla (por defecto 0,5 = 1 m).
// Por debajo, el canto del tablón (solo se ve); los pilares los ponen los soportes (supports.js).
const PLANK = 0.1; // grosor del tablón

const pasarela = {
  sides: [FLAT, null, FLAT, null],
  build(ctx) {
    const w = (TILE_SIZE * Math.min(Math.max(ctx.params.ancho ?? 0.5, 0.2), 1)) / 2;
    const deck = [
      { x: -w, z: -HALF },
      { x: w, z: -HALF },
      { x: w, z: HALF },
      { x: -w, z: HALF },
    ];
    const plank = block({ x0: -w, x1: w, z0: -HALF, z1: HALF, bottom: -PLANK, top: 0, withTop: false });
    return {
      parts: {
        suelo: [polygon(deck)],
        remate: [plank],
        borde: edgeStrips(w), // prompt 17a: sus dos lados son bordes peligrosos
      },
    };
  },
};

// Prompt 17a: franjas de borde peligroso (tag 'borde', solo se ven) a lo largo de los dos lados de
// un tablón de medio ancho w (pasarela, puente), por dentro y a ras del suelo
export function edgeStrips(w, width = 0.07) {
  return [-1, 1].map((s) => block({ x0: s > 0 ? w - width : -w, x1: s > 0 ? w : -w + width, z0: -HALF, z1: HALF, bottom: 0, top: 0.004, withBottom: false }));
}

export const BANKED_PIECES = { 'curva-peraltada': curvaPeraltada, pasarela };
