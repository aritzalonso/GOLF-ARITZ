// Piezas de saltos y desniveles (prompt 12): rampa-salto, caida y joroba.
// Mismo formato que pieces.js: sides [N, E, S, O] con la pieza sin girar y build(ctx).

import { TILE_SIZE } from '../constants.js';
import { polygon, verticalPanel } from './geometry.js';
import { HALF, FLAT, SQUARE, bottomPlate, steps, sideWalls, profileFloor } from './pieceKit.js';

// --- rampa-salto ---
// Rampa corta y empinada que lanza la bola: 0,6 m llanos desde el borde S y luego un arco de
// círculo que acaba en el borde N (el "labio") con la inclinación elegida. El lado N no conecta y
// no lleva pared: por ahí sale volando la bola (normalmente hay un hueco y, después, una pieza
// para aterrizar). E y O llevan su propia pared, que sigue el perfil.
// Parámetro: inclinacion 'suave' (20°), 'media' (30°) o 'fuerte' (40°).

export const KICKER_ANGLES = { suave: 20, media: 30, fuerte: 40 };
const FLAT_RUN = 0.6; // tramo llano al principio (m)
const ARC_SEGMENTS = 16;

// Altura del suelo de una rampa-salto en z (de 0 en el borde S a la altura del labio en el N)
export function kickerHeight(inclinacion, z) {
  const angle = ((KICKER_ANGLES[inclinacion] ?? KICKER_ANGLES.media) * Math.PI) / 180;
  const run = TILE_SIZE - FLAT_RUN;
  const radius = run / Math.sin(angle); // el arco acaba justo con esa inclinación
  const u = HALF - z - FLAT_RUN; // distancia recorrida dentro del arco
  if (u <= 0) return 0;
  return radius - Math.sqrt(radius * radius - u * u);
}

const rampaSalto = {
  sides: [null, null, FLAT, null],
  build(ctx) {
    const height = (z) => kickerHeight(ctx.params.inclinacion, z);
    const zs = [HALF, ...steps(HALF - FLAT_RUN, -HALF, ARC_SEGMENTS)];
    const lip = height(-HALF);
    const walls = sideWalls(ctx, (x, z) => height(z), { segments: ARC_SEGMENTS + 2 });
    // Cara del labio: de la punta de la rampa al fondo del zócalo (solo se ve)
    const front = verticalPanel(
      [
        { x: -HALF, y: ctx.bottom },
        { x: HALF, y: ctx.bottom },
        { x: HALF, y: lip },
        { x: -HALF, y: lip },
      ],
      [],
      -HALF,
      -1,
    );
    // Dos franjas de aviso en la parte final de la rampa (solo se ven), un pelo por encima
    const stripes = [0.12, 0.34].map((from) => {
      const z0 = -HALF + from;
      const z1 = z0 + 0.1;
      return profileFloor(steps(z1, z0, 3), (z) => height(z) + 0.004, HALF * 0.8);
    });
    return {
      parts: {
        suelo: [profileFloor(zs, height)],
        pared: walls.pared,
        remate: walls.remate,
        base: [...walls.base, front, bottomPlate(SQUARE, ctx)],
        decoracion: stripes,
      },
    };
  },
};

// --- caida ---
// Suelo cuyo borde N baja a una pieza más baja (uno o más niveles), sin pared: la bola cae.
// El borde N es de "caída" ({ drop: true }): conecta con cualquier vecino más bajo, y ni esta pieza
// ni la de abajo ponen pared entre ellas (ver walls.js). La pieza de abajo es una pieza normal.
const caida = {
  sides: [{ height: 0, drop: true }, FLAT, FLAT, FLAT],
  build(ctx) {
    // Franja de aviso junto al borde (solo se ve)
    const stripe = polygon(
      [
        { x: -HALF, z: -HALF + 0.06 },
        { x: HALF, z: -HALF + 0.06 },
        { x: HALF, z: -HALF + 0.16 },
        { x: -HALF, z: -HALF + 0.16 },
      ],
      [],
      0.003,
    );
    return {
      parts: {
        suelo: [polygon(SQUARE)],
        base: [bottomPlate(SQUARE, ctx)],
        decoracion: [stripe],
      },
    };
  },
};

// --- joroba ---
// Bache suave en mitad de una pieza recta: el suelo sube y baja con forma de coseno a lo largo de
// toda la pieza (plano y sin pendiente en los bordes N y S, así encaja limpio). Parámetro: altura
// (m, por defecto 0,12). Con mucha velocidad la bola despega en la cresta, como en la vida real.
const BUMP_SEGMENTS = 16;

const joroba = {
  sides: [FLAT, null, FLAT, null],
  build(ctx) {
    const h = Math.min(Math.max(ctx.params.altura ?? 0.12, 0.03), 0.4);
    const height = (z) => (h * (1 + Math.cos((Math.PI * z) / HALF))) / 2;
    const walls = sideWalls(ctx, (x, z) => height(z), { segments: BUMP_SEGMENTS });
    return {
      parts: {
        suelo: [profileFloor(steps(HALF, -HALF, BUMP_SEGMENTS), height)],
        pared: walls.pared,
        remate: walls.remate,
        base: [...walls.base, bottomPlate(SQUARE, ctx)],
      },
    };
  },
};

export const JUMP_PIECES = { 'rampa-salto': rampaSalto, caida, joroba };
