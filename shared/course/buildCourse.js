// Constructor de recorridos: convierte los datos de un hoyo en geometría etiquetada.
//
// Lo usan el cliente (para dibujar) y, más adelante, la física y el servidor (para crear los
// colisionadores). Por eso solo usa el núcleo de Three.js y addons sin navegador.
//
// Salida:
//   parts    [{ tag, geometry }]  tags con física: suelo, pared, copa, terreno (y agua,
//                                 zona-fuera, preparados para piezas futuras); sin física:
//                                 sensor-hoyo, base (zócalo), decoracion (alfombrilla),
//                                 remate (parte de arriba redondeada de las paredes), marcador
//   spawn    Vector3              punto de inicio de la bola
//   hole     { position, radius } centro del agujero (a la altura del suelo) y su radio
//   bounds   Box3                 caja que envuelve el recorrido (sin el terreno)
//   terrain  { heightAt, distanceToCourse, waterLevel, center, radii, seed } datos de la isla
//   killY    número               por debajo de esta altura la bola está fuera
//   warnings [texto]              avisos de piezas mal colocadas

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RAMP_RISE, CUP_RADIUS, BASE_DEPTH, KILL_MARGIN } from '../constants.js';
import { PIECE_TYPES } from './pieces.js';
import { buildWalls } from './walls.js';
import { buildTerrain } from './terrain.js';
import { cleanForMerge } from './geometry.js';
import { VALID_ROTATIONS, cellKey, cellCenter, describePiece } from './grid.js';

export const TAGS = [
  'suelo',
  'pared',
  'copa',
  'sensor-hoyo',
  'base',
  'decoracion',
  'remate',
  'marcador',
  'agua',
  'zona-fuera',
];

export function buildCourse(holeData) {
  const warnings = [];
  const warn = (message) => {
    warnings.push(message);
    console.warn(`Aviso (${holeData.id}): ${message}`);
  };

  const { grid, pieces } = indexPieces(holeData.piezas, warn);
  if (pieces.length === 0) throw new Error(`El hoyo "${holeData.id}" no tiene ninguna pieza válida`);

  const minLevel = Math.min(...pieces.map((p) => p.level));
  const bottomY = minLevel * RAMP_RISE - BASE_DEPTH;
  const killY = minLevel * RAMP_RISE - KILL_MARGIN;

  // Construye cada pieza en su sitio
  const byTag = Object.fromEntries(TAGS.map((tag) => [tag, []]));
  let spawn = null;
  let holePosition = null;

  for (const piece of pieces) {
    const origin = cellCenter(piece.x, piece.z, piece.level);
    // rot va en sentido horario visto desde arriba; en Three.js el giro positivo en Y es
    // antihorario, por eso va con signo menos
    const matrix = new THREE.Matrix4()
      .makeRotationY(THREE.MathUtils.degToRad(-piece.rot))
      .setPosition(origin.x, origin.y, origin.z);

    const result = piece.type.build({ bottom: bottomY - origin.y });
    for (const [tag, geometries] of Object.entries(result.parts)) {
      for (const geometry of geometries) byTag[tag].push(geometry.applyMatrix4(matrix));
    }

    if (result.spawn) {
      if (spawn) warn(`hay más de una salida; se usa la primera y se ignora ${describePiece(piece)}`);
      else spawn = result.spawn.clone().applyMatrix4(matrix);
    }
    if (result.hole) {
      if (holePosition) warn(`hay más de un hoyo; se usa el primero y se ignora ${describePiece(piece)}`);
      else holePosition = result.hole.clone().applyMatrix4(matrix);
    }
  }
  if (!spawn) warn('no hay ninguna pieza "salida"');
  if (!holePosition) warn('no hay ninguna pieza "hoyo"');

  const walls = buildWalls(grid, pieces, bottomY, warn);
  byTag.pared.push(...walls.pared);
  byTag.base.push(...walls.base);
  byTag.remate.push(...walls.remate);

  // Fusiona todas las geometrías de cada tag en una sola
  const parts = [];
  for (const tag of TAGS) {
    if (byTag[tag].length === 0) continue;
    const geometry = tag === 'suelo' ? mergeFloor(byTag[tag]) : mergeGeometries(byTag[tag].map((g) => cleanForMerge(g)));
    parts.push({ tag, geometry });
  }

  // Límites del recorrido (antes de añadir el terreno, que es mucho más grande)
  const bounds = new THREE.Box3();
  for (const { geometry } of parts) {
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox);
  }

  // Isla alrededor del recorrido
  const { geometry: terrainGeometry, ...terrain } = buildTerrain({ holeId: holeData.id, pieces, minLevel });
  parts.push({ tag: 'terreno', geometry: terrainGeometry });

  return {
    parts,
    spawn,
    hole: holePosition ? { position: holePosition, radius: CUP_RADIUS } : null,
    bounds,
    terrain,
    killY,
    warnings,
  };
}

// Revisa los datos de las piezas y las guarda en un mapa por casilla ("x,z" → pieza)
function indexPieces(rawPieces, warn) {
  const grid = new Map();
  const pieces = [];

  for (const raw of rawPieces) {
    const piece = {
      tipo: raw.tipo,
      type: PIECE_TYPES[raw.tipo],
      x: raw.x,
      z: raw.z,
      rot: raw.rot ?? 0,
      level: raw.nivel ?? 0,
    };
    if (!piece.type) {
      warn(`${describePiece(piece)}: tipo de pieza desconocido, se ignora`);
      continue;
    }
    if (!VALID_ROTATIONS.includes(piece.rot)) {
      warn(`${describePiece(piece)}: rot ${piece.rot} no válida (usa 0, 90, 180 o 270), se ignora`);
      continue;
    }
    const key = cellKey(piece.x, piece.z);
    if (grid.has(key)) {
      warn(`${describePiece(piece)} se pisa con ${describePiece(grid.get(key))}: se ignora la segunda`);
      continue;
    }
    grid.set(key, piece);
    pieces.push(piece);
  }
  return { grid, pieces };
}

// El suelo se fusiona solo con posiciones (sin normales) para que mergeVertices pueda unir
// los vértices repetidos entre piezas, también donde la rampa se junta con un suelo plano.
// Así la física tendrá una única malla sin costuras.
function mergeFloor(geometries) {
  const merged = mergeGeometries(geometries.map((g) => cleanForMerge(g, false)));
  const welded = mergeVertices(merged);
  welded.computeVertexNormals();
  return welded;
}
