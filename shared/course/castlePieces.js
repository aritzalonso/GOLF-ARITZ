// Piezas del castillo (prompt 15): puente, arco, túnel y hueco.
// Mismo formato que pieces.js: sides [N, E, S, O] con la pieza sin girar y build(ctx). Las tres
// primeras van de S a N (conectan por N y S); el hueco conecta por los 4 lados.
//
// Tags especiales que entiende buildCourse:
// - 'techo': piedra con física de pared (material 'piedra') que la cámara NO choca (el arco, el
//   tejado del túnel). En el cliente se vuelve transparente si tapa la bola (roofFade.js);
// - 'baranda': pared de madera (física), aunque la pieza tenga otro estilo de pared;
// - 'tablas' (tablones vistos por debajo y por el canto), 'cuerda' y 'cadena': solo se ven.

import * as THREE from 'three';
import { TILE_SIZE, WATER_DROP } from '../constants.js';
import { polygon, block, tubeAlong, pushQuad, pushTriangle, geometryFromPositions } from './geometry.js';
import { HALF, FLAT, SQUARE, bottomPlate, sideWalls, mergeParts } from './pieceKit.js';
import { addWallCap, skirtTag } from './wallStyles.js';
import { edgeStrips } from './bankedPieces.js';

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// --- puente ---
// Tablones sobre un hueco, sin paredes. Parámetros:
// - ancho: fracción de la casilla (por defecto 0,8 = 1,6 m);
// - baranda: 'cuerda' | 'cadena' (postes y cuerdas o cadenas colgando, solo se ven: no frenan la
//   bola y si te sales, caes) | 'baja' (listón de madera de 12 cm, con física) | 'ninguna';
// - fondo (prompt 18a): 'vacio' (por defecto) | 'agua': un arroyo pasa por debajo, a la altura de
//   las piezas 'agua' (WATER_DROP), y quien se cae del puente va "¡Al agua!". Entonces lleva base y
//   soportes como una pieza de agua, y tablones más finos (que no se metan en el agua).
// Sin agua no lleva soportes (supports.js): es un puente colgado entre dos piezas.
export const BRIDGE_RAILINGS = ['cuerda', 'cadena', 'baja', 'ninguna'];
export const bridgeHalfWidth = (p) => (TILE_SIZE * clamp(p.ancho ?? 0.8, 0.3, 1)) / 2;
const DECK = 0.08; // grosor de los tablones
const WATER_DECK = 0.045; // con agua debajo: más finos (el agua está 6 cm por debajo)
export const bridgeOverWater = (piece) => piece.tipo === 'puente' && piece.params?.fondo === 'agua';
const POST = 0.1; // lado de los postes
const POST_HEIGHT = 0.42;
const LOW_RAIL = 0.12;

const puente = {
  // Con agua debajo conecta también por los lados (con el arroyo: sin pared entre los dos)
  sides: (p) => (p.fondo === 'agua' ? [FLAT, FLAT, FLAT, FLAT] : [FLAT, null, FLAT, null]),
  defaultMaterial: 'madera', // tablones (con material: '…' se puede cambiar)
  build(ctx) {
    const w = bridgeHalfWidth(ctx.params);
    const railing = BRIDGE_RAILINGS.includes(ctx.params.baranda) ? ctx.params.baranda : 'cuerda';
    const deck = [
      { x: -w, z: -HALF },
      { x: w, z: -HALF },
      { x: w, z: HALF },
      { x: -w, z: HALF },
    ];
    const water = ctx.params.fondo === 'agua';
    const parts = {
      suelo: [polygon(deck)],
      // Canto y cara de abajo de los tablones, y dos largueros debajo (sin agua)
      tablas: water
        ? [block({ x0: -w, x1: w, z0: -HALF, z1: HALF, bottom: -WATER_DECK, top: 0, withTop: false })]
        : [
            block({ x0: -w, x1: w, z0: -HALF, z1: HALF, bottom: -DECK, top: 0, withTop: false }),
            ...[-1, 1].map((s) => block({ x0: s * (w - 0.12) - 0.05, x1: s * (w - 0.12) + 0.05, z0: -HALF, z1: HALF, bottom: -DECK - 0.1, top: -DECK })),
          ],
    };
    if (water) {
      parts.agua = [polygon(SQUARE, [], -WATER_DROP)];
      parts.base = [bottomPlate(SQUARE, ctx)];
    }
    // Prompt 17a: sin baranda baja (la única que para la bola), sus lados son bordes peligrosos
    if (railing !== 'baja') parts.borde = edgeStrips(w);
    if (railing === 'ninguna') return { parts };

    // Postes por FUERA del tablero, metidos 2 cm desde los bordes N y S (no rozan la casilla vecina)
    const postX = w + 0.01 + POST / 2;
    const postZ = HALF - 0.02 - POST / 2;
    const top = railing === 'baja' ? LOW_RAIL + 0.06 : POST_HEIGHT;
    parts['soporte-madera'] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * postX;
        const z = sz * postZ;
        parts['soporte-madera'].push(block({ x0: x - POST / 2, x1: x + POST / 2, z0: z - POST / 2, z1: z + POST / 2, bottom: -0.35, top }));
      }
    }
    if (railing === 'baja') {
      // Listón bajo a cada lado, pegado al borde del tablero: la bola rebota en él
      parts.baranda = [-1, 1].map((s) => block({ x0: s > 0 ? w : -w - 0.06, x1: s > 0 ? w + 0.06 : -w, z0: -HALF, z1: HALF, bottom: 0, top: LOW_RAIL }));
      return { parts };
    }
    // Cuerdas o cadenas colgando entre los postes (curva de catenaria aproximada con una parábola)
    for (const sx of [-1, 1]) {
      for (const [height, sag] of [[POST_HEIGHT - 0.04, 0.14], [POST_HEIGHT * 0.5, 0.06]]) {
        const line = Array.from({ length: 17 }, (_, i) => {
          const u = i / 16;
          const z = -postZ + 2 * postZ * u;
          return { x: sx * postX, y: height - sag * 4 * u * (1 - u), z };
        });
        if (railing === 'cuerda') (parts.cuerda ??= []).push(tubeAlong(line, 0.018));
        else (parts.cadena ??= []).push(...chainLinks(line));
      }
    }
    return { parts };
  },
};

// Eslabones de cadena a lo largo de una línea: aros pequeños, uno tumbado y otro de pie
function chainLinks(line) {
  const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
  const count = Math.round(curve.getLength() / 0.055);
  const links = [];
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    const link = new THREE.TorusGeometry(0.026, 0.008, 3, 6);
    link.scale(1.5, 1, 1); // eslabón alargado
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent);
    if (i % 2) quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    link.applyQuaternion(quaternion);
    link.translate(point.x, point.y, point.z);
    links.push(link);
  }
  return links;
}

// --- arco ---
// Casilla de suelo con paredes a los lados (las de su estilo) y un arco de piedra que la cruza por
// encima: pilares sobre la línea de las paredes (por fuera de la zona de juego) y medio círculo.
// Luz libre: 0,7 m junto a los pilares y 1,7 m en el centro. Todo el arco es 'techo'.
const ARCH_SPRING = 0.7; // altura donde empieza la curva
const ARCH_THICK = 0.26; // grosor del anillo
const ARCH_DEPTH = 0.4; // fondo (a lo largo del camino)
const PILLAR_WIDTH = 0.3;

const arco = {
  sides: [FLAT, null, FLAT, null],
  build(ctx) {
    const walls = sideWalls(ctx, () => 0, { segments: 4 });
    const d = ARCH_DEPTH / 2;
    const pillars = [-1, 1].map((s) =>
      block({ x0: s > 0 ? HALF : -HALF - PILLAR_WIDTH, x1: s > 0 ? HALF + PILLAR_WIDTH : -HALF, z0: -d - 0.04, z1: d + 0.04, bottom: ctx.bottom, top: ARCH_SPRING }),
    );
    return {
      parts: mergeParts(walls, {
        suelo: [polygon(SQUARE)],
        base: [bottomPlate(SQUARE, ctx)],
        techo: [...pillars, archRing(HALF, HALF + ARCH_THICK, ARCH_SPRING, d)],
      }),
    };
  },
};

// Anillo de medio círculo en el plano XY (radio interior r0 y exterior r1, centro a la altura y0),
// de -d a +d en z, con una dovela clave (un poco más alta) arriba
function archRing(r0, r1, y0, d) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1, 0, Math.PI, false);
  shape.lineTo(-r0, 0);
  shape.absarc(0, 0, r0, Math.PI, 0, true);
  shape.lineTo(r1, 0);
  const ring = new THREE.ExtrudeGeometry(shape, { depth: 2 * d, bevelEnabled: false, curveSegments: 10 });
  ring.translate(0, y0, -d);
  const key = block({ x0: -0.13, x1: 0.13, z0: -d - 0.03, z1: d + 0.03, bottom: y0 + r0 - 0.04, top: y0 + r1 + 0.06 });
  return mergeTwo(ring, key);
}

// ExtrudeGeometry trae uv y normales con índice: se deja solo la posición (como el resto)
function mergeTwo(a, b) {
  const positions = [];
  for (const g of [a, b]) {
    const flat = g.index ? g.toNonIndexed() : g;
    positions.push(...flat.attributes.position.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.computeVertexNormals();
  return out;
}

// --- tunel ---
// Casilla cubierta: paredes bajas normales (las de su estilo), cuatro columnas sobre las esquinas y
// tejado a TUNNEL_HEIGHT. Abierta por los lados entre la pared y el tejado, así la cámara ve dentro.
// Columnas y tejado son 'techo'.
const TUNNEL_HEIGHT = 1.0;
const COLUMN = 0.2;
const ROOF = 0.12;
const RIDGE = 0.32; // altura del caballete del tejado

const tunel = {
  sides: [FLAT, null, FLAT, null],
  build(ctx) {
    const walls = sideWalls(ctx, () => 0, { segments: 4 });
    const columns = [];
    for (const s of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x0 = s > 0 ? HALF : -HALF - COLUMN;
        const z0 = sz > 0 ? HALF - COLUMN : -HALF;
        columns.push(block({ x0, x1: x0 + COLUMN, z0, z1: z0 + COLUMN, bottom: ctx.bottom, top: TUNNEL_HEIGHT }));
      }
    }
    const eave = HALF + COLUMN + 0.06;
    const slab = block({ x0: -eave, x1: eave, z0: -HALF, z1: HALF, bottom: TUNNEL_HEIGHT, top: TUNNEL_HEIGHT + ROOF });
    const ridge = gableRoof(eave, HALF, TUNNEL_HEIGHT + ROOF, RIDGE);
    return {
      parts: mergeParts(walls, {
        suelo: [polygon(SQUARE)],
        base: [bottomPlate(SQUARE, ctx)],
        techo: [...columns, slab, ridge],
      }),
    };
  },
};

// Tejado a dos aguas: prisma triangular a lo largo del camino (z), con el caballete en x = 0
function gableRoof(halfWidth, halfLength, bottom, rise) {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const out = [];
  const top = bottom + rise;
  for (const s of [-1, 1]) {
    // Faldón de cada lado
    pushQuad(out, v(s * halfWidth, bottom, -halfLength), v(0, top, -halfLength), v(0, top, halfLength), v(s * halfWidth, bottom, halfLength), v(s, 1, 0));
    // Hastial (el triángulo de cada punta)
    pushTriangle(out, v(-halfWidth, bottom, s * halfLength), v(halfWidth, bottom, s * halfLength), v(0, top, s * halfLength), v(0, 0, s));
  }
  return geometryFromPositions(out);
}

// --- hueco ---
// Casilla SIN suelo que conecta por los 4 lados: así no salen paredes entre ella y el camino (y sí
// en sus bordes exteriores). Para el puente levadizo y la trampilla. Parámetros:
// - fondo: 'vacio' (la bola cae y se sale) | 'agua' (foso: "¡Al agua!");
// - profundidad: a cuánto por debajo del suelo está el agua (por defecto 0,3 m; en el nivel más
//   bajo del hoyo, no más de 0,35, o la taparía el terreno de la isla).
// Por dentro de sus bordes lleva un faldón (tag 'base'), para que no se vea el hueco entre el suelo
// y el borde de las piezas de al lado.
export const PIT_BOTTOMS = ['vacio', 'agua'];

const hueco = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    const water = ctx.params.fondo === 'agua';
    const depth = clamp(ctx.params.profundidad ?? 0.3, 0.1, 2);
    const bottom = water ? -depth - 0.05 : ctx.bottom;
    const t = 0.02;
    // Prompt 22a: sin faldón entre dos huecos seguidos al mismo nivel (un lago de varias casillas se veía
    // como una cuadrícula de piscinas). Lados locales: 0 = N, 1 = E, 2 = S, 3 = O
    const level = ctx.params.nivel ?? 0;
    const open = (side) => {
      const next = ctx.neighbor(side);
      return next?.type === hueco && next.level === level;
    };
    const skirts = [
      !open(0) && block({ x0: -HALF, x1: HALF, z0: -HALF, z1: -HALF + t, bottom, top: -0.002, withTop: false }),
      !open(2) && block({ x0: -HALF, x1: HALF, z0: HALF - t, z1: HALF, bottom, top: -0.002, withTop: false }),
      !open(3) && block({ x0: -HALF, x1: -HALF + t, z0: -HALF, z1: HALF, bottom, top: -0.002, withTop: false }),
      !open(1) && block({ x0: HALF - t, x1: HALF, z0: -HALF, z1: HALF, bottom, top: -0.002, withTop: false }),
    ].filter(Boolean);
    // Faldones de piedra si las paredes son de piedra (como el zócalo de los muros), de tierra si no
    const parts = { [skirtTag(ctx.wallStyle)]: skirts };
    if (water) parts.agua = [polygon(SQUARE, [], -depth)];
    return { parts };
  },
};

// --- muralla (prompt 16a) ---
// Lienzo de muralla: un bloque macizo de piedra a su `nivel`, con almenas por arriba, que NO conecta
// con nada. Las casillas de juego de al lado llevan pared contra él, sin aviso (es a propósito:
// `wallBlock`). Es inalcanzable: todo él es "pared" (si la bola se para encima, está fuera). Debajo
// lleva soporte de muralla (si la pieza no pide otro). Entre dos murallas seguidas no hay almenas.
const murallaPiece = {
  sides: [null, null, null, null],
  wallBlock: true,
  defaultSupport: 'muralla',
  build(ctx) {
    const block_ = block({ x0: -HALF, x1: HALF, z0: -HALF, z1: HALF, bottom: ctx.bottom, top: 0, withBottom: false });
    const parts = { macizo: [block_] };
    const style = ctx.wallStyle === 'madera' ? 'almena' : ctx.wallStyle;
    const inset = HALF - 0.075; // las almenas, por el borde
    const edges = [
      [{ x: -HALF, y: 0, z: -inset }, { x: HALF, y: 0, z: -inset }], // N
      [{ x: inset, y: 0, z: -HALF }, { x: inset, y: 0, z: HALF }], // E
      [{ x: -HALF, y: 0, z: inset }, { x: HALF, y: 0, z: inset }], // S
      [{ x: -inset, y: 0, z: -HALF }, { x: -inset, y: 0, z: HALF }], // O
    ];
    edges.forEach((line, side) => {
      const next = ctx.neighbor(side);
      if (next?.type?.wallBlock && next.level === (ctx.params.nivel ?? 0)) return; // sigue la muralla
      addWallCap(parts, line, style);
    });
    return { parts };
  },
};

export const CASTLE_PIECES = { puente, arco, tunel, hueco, muralla: murallaPiece };
// Piezas sin soportes debajo (supports.js): el puente cuelga y el hueco no tiene suelo
export const NO_SUPPORT_PIECES = ['puente', 'hueco'];
