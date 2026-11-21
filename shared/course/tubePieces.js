// Piezas de canal y tubo (prompt 12): medio-tubo y tubo.
// Mismo formato que pieces.js: sides [N, E, S, O] con la pieza sin girar y build(ctx).
// Las dos van de S a N y, con sube: true, suben un nivel por el camino (como una rampa). Prompt 18b:
// con sube: 2, dos niveles (1 m) en la casilla: el aliviadero empinado de la presa.

import * as THREE from 'three';
import { TILE_SIZE, RAMP_RISE, WALL_THICKNESS } from '../constants.js';
import { verticalPanel, pushQuad, geometryFromPositions } from './geometry.js';
import { HALF, FLAT, SQUARE, bottomPlate, steps, sideWalls, gridSurface } from './pieceKit.js';

const smoothstep = (a, b, v) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

// Altura del "suelo base" en z: 0 si no sube; si sube, de 0 en el borde S a RAMP_RISE en el N, con
// forma de S (sin pendiente en los bordes): así no hay cambio brusco de inclinación al entrar ni
// al salir, que hacía botar la bola, y dos piezas que suben seguidas también encajan suaves
// rises: niveles que sube (0, 1 o 2)
const risesOf = (params) => (params.sube === 2 ? 2 : params.sube ? 1 : 0);
const baseHeight = (rises, z) => rises * RAMP_RISE * smoothstep(0, 1, 0.5 - z / TILE_SIZE);
const sidesFor = (params) => [risesOf(params) ? { height: risesOf(params) } : FLAT, null, FLAT, null];

// --- medio-tubo ---
// Canal en forma de U: fondo plano de 0,8 m en el centro y laterales curvos que suben hasta
// U_DEPTH en los bordes E y O (con su pared encima). La U aparece y desaparece en los primeros y
// últimos U_FADE metros, así que en los bordes N y S el suelo es plano y encaja limpio.
const U_FLAT = 0.4; // medio ancho del fondo plano
const U_DEPTH = 0.45;
const U_RADIUS = 0.625; // radio de los laterales: con él, a 0,6 m del fondo suben justo U_DEPTH
const U_FADE = 0.45;
const U_COLUMNS = [-1, -0.97, -0.92, -0.85, -0.76, -0.65, -0.52, -0.4, 0, 0.4, 0.52, 0.65, 0.76, 0.85, 0.92, 0.97, 1].map((f) => f * HALF);
const U_ROWS = 20;

function uProfile(x) {
  const u = Math.max(Math.abs(x) - U_FLAT, 0);
  return U_RADIUS - Math.sqrt(Math.max(U_RADIUS * U_RADIUS - u * u, 0));
}

const medioTubo = {
  sides: sidesFor,
  build(ctx) {
    const rises = risesOf(ctx.params);
    const fade = (z) => smoothstep(0, U_FADE, HALF - Math.abs(z));
    const height = (x, z) => baseHeight(rises, z) + fade(z) * uProfile(x);
    const rows = steps(HALF, -HALF, U_ROWS).map((z) => U_COLUMNS.map((x) => ({ x, y: height(x, z), z })));
    const walls = sideWalls(ctx, height, { segments: U_ROWS });
    return {
      parts: {
        suelo: [gridSurface(rows)],
        ...walls,
        base: [...walls.base, bottomPlate(SQUARE, ctx)],
      },
    };
  },
};

// --- tubo ---
// Tubo cerrado de radio interior TUBE_RADIUS. Su parte de abajo va a ras del suelo de las piezas
// de al lado, así que los tubos se encadenan (y con sube: true, cada uno sube un nivel).
// Las caras miran hacia DENTRO: la bola siempre va por dentro (la física lo trata "de una cara").
// Si por un extremo no sigue otro tubo, se pone una "boca": un muro en todo el borde con un
// agujero redondo, así solo se puede entrar por el tubo. Se dibuja semitransparente (tag 'tubo'),
// con aros opacos (tag 'aros') para ver bien la bola dentro. Los pilares los ponen los soportes.
export const TUBE_RADIUS = 0.3;
const TUBE_SIDES = 20; // lados del círculo
const TUBE_ROWS = 16;
const MOUTH_MARGIN = 0.18; // muro de la boca: por encima del tubo
const RING_TUBE = 0.025;
// El agujero de la boca es algo más grande que el tubo: si fuera igual, la bola (que rueda pegada
// al fondo del tubo) rozaría el borde del agujero al entrar
const MOUTH_HOLE = TUBE_RADIUS + 0.04;

const tubo = {
  sides: sidesFor,
  build(ctx) {
    const rises = risesOf(ctx.params);
    const centerY = (z) => baseHeight(rises, z) + TUBE_RADIUS;
    // Punto del tubo en el ángulo a (0 = abajo) y la posición z
    const at = (a, z) => ({ x: TUBE_RADIUS * Math.sin(a), y: centerY(z) - TUBE_RADIUS * Math.cos(a), z });
    const angles = Array.from({ length: TUBE_SIDES + 1 }, (_, k) => (k / TUBE_SIDES) * Math.PI * 2);
    const rows = steps(HALF, -HALF, TUBE_ROWS).map((z) => angles.map((a) => at(a, z)));
    const inward = (p) => new THREE.Vector3(-p.x, centerY(p.z) - p.y, 0);
    const tube = gridSurface(rows, inward);

    // Aros cada medio metro, sin poner ninguno en las puntas: así en la unión de dos tubos no salen
    // dos aros pegados y siguen uno cada medio metro
    const aros = steps(0.5, -0.5, 2).map((z) =>
      new THREE.TorusGeometry(TUBE_RADIUS + RING_TUBE, RING_TUBE, 6, TUBE_SIDES).translate(0, centerY(z), z),
    );

    // Bocas: en los extremos sin otro tubo al lado
    const pared = [];
    for (const [localSide, zEdge, inwardZ] of [
      [0, -HALF, 1],
      [2, HALF, -1],
    ]) {
      if (ctx.neighbor(localSide)?.tipo === 'tubo') continue;
      pared.push(mouthWall(zEdge, inwardZ, centerY(zEdge)));
    }

    return {
      parts: {
        tubo: [tube],
        aros,
        pared,
      },
    };
  },
};

// Muro de la boca del tubo: ocupa todo el borde de la casilla (de x = −HALF a +HALF), de un poco
// por debajo del suelo a algo por encima del tubo, con un agujero redondo justo donde va el tubo.
// zEdge: z del borde; inwardZ: hacia dónde queda el interior de la casilla (+1 o −1)
function mouthWall(zEdge, inwardZ, cy) {
  const floorY = cy - TUBE_RADIUS;
  const bottom = floorY - 0.12; // por debajo del agujero, que baja algo más que el suelo
  const top = cy + TUBE_RADIUS + MOUTH_MARGIN;
  const contour = [
    { x: -HALF, y: bottom },
    { x: HALF, y: bottom },
    { x: HALF, y: top },
    { x: -HALF, y: top },
  ];
  const hole = Array.from({ length: TUBE_SIDES }, (_, k) => {
    const a = (k / TUBE_SIDES) * Math.PI * 2;
    return { x: MOUTH_HOLE * Math.sin(a), y: cy - MOUTH_HOLE * Math.cos(a) };
  });
  const zBack = zEdge + inwardZ * WALL_THICKNESS;
  const front = verticalPanel(contour, [hole], zEdge, -inwardZ);
  const back = verticalPanel(contour, [hole], zBack, inwardZ);
  // Cantos: arriba y a los lados (abajo queda enterrado)
  const out = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  pushQuad(out, v(-HALF, top, zEdge), v(HALF, top, zEdge), v(HALF, top, zBack), v(-HALF, top, zBack), new THREE.Vector3(0, 1, 0));
  for (const x of [-HALF, HALF]) {
    pushQuad(out, v(x, bottom, zEdge), v(x, top, zEdge), v(x, top, zBack), v(x, bottom, zBack), new THREE.Vector3(Math.sign(x), 0, 0));
  }
  return mergeParts([front, back, geometryFromPositions(out)]);
}

function mergeParts(geometries) {
  const positions = [];
  for (const g of geometries) {
    const flat = g.index ? g.toNonIndexed() : g;
    positions.push(...flat.attributes.position.array);
  }
  return geometryFromPositions(positions);
}

export const TUBE_PIECES = { 'medio-tubo': medioTubo, tubo };
