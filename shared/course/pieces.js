// Tipos de pieza del recorrido.
//
// Cada tipo tiene:
// - sides: sus 4 lados locales en orden [N, E, S, O], con la pieza sin girar (rot 0).
//     { height: 0 | 1 } → el borde conecta, a esa altura relativa (en niveles).
//                         El constructor pone pared automática si no hay vecino que conecte.
//     null              → no conecta: la propia pieza dibuja su pared por ese lado.
//   sides también puede ser una función (datos de la pieza) => [N, E, S, O], por ejemplo para las
//   piezas que suben un nivel solo si llevan sube: true.
// - build(ctx): crea la geometría en coordenadas locales (centro en el origen, suelo a y = 0)
//   y la devuelve agrupada por tag. ctx.bottom es hasta dónde baja su borde (fino, -BASE_RIM);
//   ctx.params, los datos de la pieza tal cual (inclinacion, ancho…); ctx.neighbor(ladoLocal), la
//   pieza vecina por ese lado (o null).
//   Opcionalmente devuelve spawn (punto de inicio) y hole (centro del agujero).

import { FIELD_PIECES } from './fieldPieces.js'; // prompt 18b: trigal y sendero
import * as THREE from 'three';
import {
  TILE_SIZE,
  RAMP_RISE,
  BALL_RADIUS,
  CUP_RADIUS,
  CUP_DEPTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
  HOLE_SENSOR_RADIUS,
  HOLE_SENSOR_HEIGHT,
  WATER_DROP,
} from '../constants.js';
import {
  UP,
  pushQuad,
  geometryFromPositions,
  block,
  polygon,
  circlePoints,
  cup,
  extrudeXZ,
  sphereAt,
} from './geometry.js';
import { CAP_RADIUS, addWallCap, skirtTag } from './wallStyles.js';
import { HALF, FLAT, HIGH, SQUARE, bottomPlate, mergeParts } from './pieceKit.js';
// Piezas del prompt 12, en sus propios archivos
import { JUMP_PIECES } from './jumpPieces.js';
import { BANKED_PIECES } from './bankedPieces.js';
import { TUBE_PIECES } from './tubePieces.js';
import { CASTLE_PIECES } from './castlePieces.js'; // prompt 15

const CUP_SEGMENTS = 32; // lados del agujero y de la copa
const ARC_SEGMENTS = 24; // trozos del arco de la curva

const suelo = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    return {
      parts: {
        suelo: [polygon(SQUARE)],
        base: [bottomPlate(SQUARE, ctx)],
      },
    };
  },
};

const salida = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    // Alfombrilla rectangular, un pelo por encima del suelo (solo se ve, no choca)
    const mat = [
      { x: -0.45, z: -0.3 },
      { x: 0.45, z: -0.3 },
      { x: 0.45, z: 0.3 },
      { x: -0.45, z: 0.3 },
    ];
    // Dos marcadores de salida a los lados de la alfombrilla (solo se ven)
    const markers = [-1, 1].map((side) => sphereAt({ x: side * 0.62, y: 0.035, z: 0 }, 0.06));
    return {
      parts: {
        suelo: [polygon(SQUARE)],
        base: [bottomPlate(SQUARE, ctx)],
        decoracion: [polygon(mat, [], 0.002)],
        marcador: markers,
      },
      spawn: new THREE.Vector3(0, BALL_RADIUS, 0),
    };
  },
};

const hoyo = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    // Sensor: disco bajito en el fondo de la copa que detectará que la bola ha entrado
    const sensor = new THREE.CylinderGeometry(HOLE_SENSOR_RADIUS, HOLE_SENSOR_RADIUS, HOLE_SENSOR_HEIGHT, 16);
    sensor.translate(0, -CUP_DEPTH + HOLE_SENSOR_HEIGHT / 2, 0);

    return {
      parts: {
        // Suelo cuadrado con un agujero circular de verdad en el centro
        suelo: [polygon(SQUARE, [circlePoints(CUP_RADIUS, CUP_SEGMENTS)])],
        copa: [cup(CUP_RADIUS, CUP_DEPTH, CUP_SEGMENTS)],
        'sensor-hoyo': [sensor],
        base: [bottomPlate(SQUARE, ctx)],
      },
      hole: new THREE.Vector3(0, 0, 0),
    };
  },
};

// Altura del suelo de la rampa: 0 en el borde S (z = +HALF) y RAMP_RISE en el borde N (z = -HALF)
function rampHeight(x, z) {
  return RAMP_RISE * (0.5 - z / TILE_SIZE);
}

const rampa = {
  sides: [HIGH, null, FLAT, null],
  build(ctx) {
    const floor = [];
    const corner = (x, z) => new THREE.Vector3(x, rampHeight(x, z), z);
    pushQuad(floor, corner(-HALF, -HALF), corner(HALF, -HALF), corner(HALF, HALF), corner(-HALF, HALF), UP);

    // Paredes laterales (E y O) por fuera del borde, siguiendo la pendiente,
    // y debajo de cada una su faldón hasta el fondo del zócalo
    const walls = [];
    const skirts = [];
    const caps = {};
    for (const [x0, x1] of [
      [HALF, HALF + WALL_THICKNESS],
      [-HALF - WALL_THICKNESS, -HALF],
    ]) {
      const strip = { x0, x1, z0: -HALF, z1: HALF };
      walls.push(
        block({ ...strip, bottom: rampHeight, top: (x, z) => rampHeight(x, z) + WALL_HEIGHT, withBottom: false }),
      );
      skirts.push(block({ ...strip, bottom: ctx.bottom, top: rampHeight, withTop: false }));
      // Remate inclinado siguiendo la pendiente
      const x = (x0 + x1) / 2;
      addWallCap(caps, [
        { x, y: rampHeight(x, HALF) + WALL_HEIGHT, z: HALF },
        { x, y: rampHeight(x, -HALF) + WALL_HEIGHT, z: -HALF },
      ], ctx.wallStyle);
    }

    return {
      parts: {
        suelo: [geometryFromPositions(floor)],
        pared: walls,
        // Los faldones, de tierra bajo la madera y de piedra bajo los muros de piedra (wallStyles.js)
        ...mergeParts(caps, { base: [bottomPlate(SQUARE, ctx)] }, { [skirtTag(ctx.wallStyle)]: skirts }),
      },
    };
  },
};

// Puntos de un arco de radio r centrado en la esquina SE (x = +HALF, z = +HALF),
// desde la esquina NE (ángulo 0) hasta la esquina SO (ángulo 90°)
function arcPoints(radius) {
  const points = [];
  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    const angle = (i / ARC_SEGMENTS) * (Math.PI / 2);
    points.push({ x: HALF - radius * Math.sin(angle), z: HALF - radius * Math.cos(angle) });
  }
  return points;
}

const curva = {
  sides: [null, FLAT, FLAT, null],
  build(ctx) {
    // Suelo: cuarto de círculo de radio TILE_SIZE centrado en la esquina SE
    const quarter = [{ x: HALF, z: HALF }, ...arcPoints(TILE_SIZE)];
    // Pared: la franja entre el arco del suelo y otro arco WALL_THICKNESS más grande
    const ring = [...arcPoints(TILE_SIZE + WALL_THICKNESS), ...arcPoints(TILE_SIZE).reverse()];
    // Remate: un tubo por el centro de la pared curva, cerrado con una bolita en cada punta
    const capLine = arcPoints(TILE_SIZE + CAP_RADIUS).map((p) => ({ x: p.x, y: WALL_HEIGHT, z: p.z }));

    return {
      parts: {
        suelo: [polygon(quarter)],
        pared: [extrudeXZ(ring, 0, WALL_HEIGHT, { withBottom: false })],
        ...addWallCap({}, capLine, ctx.wallStyle),
        ...mergeParts({ base: [bottomPlate(quarter, ctx)] }, { [skirtTag(ctx.wallStyle)]: [extrudeXZ(ring, ctx.bottom, 0, { withTop: false })] }),
      },
    };
  },
};

// Agua: casilla con agua en vez de césped, un poco más baja (WATER_DROP). Conecta por los 4 lados
// como un suelo (lleva paredes automáticas igual). La física decide qué pasa al tocarla: rebote
// de piedra si la bola va rápida y rasante, o se hunde (shared/physics/water.js).
// Los bordes de piedra entre el agua y el suelo de al lado los pone buildCourse (waterRims).
const agua = {
  sides: [FLAT, FLAT, FLAT, FLAT],
  build(ctx) {
    return {
      parts: {
        agua: [polygon(SQUARE, [], -WATER_DROP)],
        base: [bottomPlate(SQUARE, ctx)],
      },
    };
  },
};

export const PIECE_TYPES = { suelo, salida, hoyo, rampa, curva, agua, ...JUMP_PIECES, ...BANKED_PIECES, ...TUBE_PIECES, ...CASTLE_PIECES, ...FIELD_PIECES };
