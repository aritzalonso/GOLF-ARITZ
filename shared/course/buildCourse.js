// Constructor de recorridos: convierte los datos de un hoyo en geometría etiquetada.
//
// Lo usan el cliente (para dibujar) y, más adelante, la física y el servidor (para crear los
// colisionadores). Por eso solo usa el núcleo de Three.js y addons sin navegador.
//
// Salida:
//   parts    [{ tag, geometry, material? }]
//                                 tags con física: suelo, pared, copa, terreno (y agua,
//                                 zona-fuera, preparados para piezas futuras); sin física:
//                                 sensor-hoyo, base (zócalo), decoracion (alfombrilla),
//                                 remate (parte de arriba redondeada de las paredes), marcador.
//                                 Hay una parte "pared" por cada material de pared (con
//                                 material); el suelo es UNA sola malla aunque tenga varios
//                                 materiales (así no hay costuras): su material se pregunta
//                                 con materialAt
//   materialAt(x, z)              material del suelo en ese punto (el de la pieza de esa casilla)
//   spawn    Vector3              punto de inicio de la bola
//   hole     { position, radius } centro del agujero (a la altura del suelo) y su radio
//   bounds   Box3                 caja que envuelve el recorrido (sin el terreno)
//   terrain  { heightAt, distanceToCourse, waterLevel, center, radii, seed } datos de la isla
//   obstacles [instancia]          obstáculos (ver shared/obstacles/buildObstacles.js)
//   killY    número               por debajo de esta altura la bola está fuera
//   warnings [texto]              avisos de piezas mal colocadas

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TILE_SIZE,
  RAMP_RISE,
  CUP_RADIUS,
  CUP_DEPTH,
  BASE_DEPTH,
  BASE_RIM,
  KILL_MARGIN,
  SURFACES,
  DEFAULT_FLOOR_MATERIAL,
  DEFAULT_WALL_MATERIAL,
} from '../constants.js';
import { PIECE_TYPES } from './pieces.js';
import { buildWalls, buildWaterRims } from './walls.js';
import { buildTerrain, terrainFlatY } from './terrain.js';
import { buildSupports } from './supports.js';
import { cleanForMerge, splitTJunctions } from './geometry.js';
import { VALID_ROTATIONS, SIDE_NAMES, SIDE_DIRS, cellKey, cellCenter, describePiece, localToWorldSide } from './grid.js';
import { buildObstacles } from '../obstacles/buildObstacles.js';

const MIN_TERRAIN_GAP_BELOW_CUP = 0.05; // más que el rayo de suelo de la bola sobre su radio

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
  'tubo', // tubos cerrados (con física; se dibujan semitransparentes)
  'soporte-roca', // soportes bajo el recorrido (con física: tocarlos es estar fuera)
  'soporte-madera',
  'aros', // aros de los tubos (solo se ven)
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

  // Construye cada pieza en su sitio. Las paredes se agrupan por material: material → [geometrías]
  const byTag = Object.fromEntries(TAGS.map((tag) => [tag, []]));
  const wallsByMaterial = new Map();
  const addWall = (material, geometry) => {
    if (!wallsByMaterial.has(material)) wallsByMaterial.set(material, []);
    wallsByMaterial.get(material).push(geometry);
  };
  let spawn = null;
  let holePosition = null;

  for (const piece of pieces) {
    const origin = cellCenter(piece.x, piece.z, piece.level);
    // rot va en sentido horario visto desde arriba; en Three.js el giro positivo en Y es
    // antihorario, por eso va con signo menos
    const matrix = new THREE.Matrix4()
      .makeRotationY(THREE.MathUtils.degToRad(-piece.rot))
      .setPosition(origin.x, origin.y, origin.z);

    // La pieza vecina por un lado LOCAL de esta pieza (o null): el tubo la mira para saber si
    // necesita "boca"
    const neighbor = (localSide) => {
      const { dx, dz } = SIDE_DIRS[localToWorldSide(localSide, piece.rot)];
      return grid.get(cellKey(piece.x + dx, piece.z + dz)) ?? null;
    };
    // ctx.bottom: hasta dónde baja el borde de la pieza (un borde fino; debajo van los soportes)
    const result = piece.type.build({ bottom: -BASE_RIM, params: piece.params, neighbor });
    for (const [tag, geometries] of Object.entries(result.parts)) {
      for (const geometry of geometries) {
        geometry.applyMatrix4(matrix);
        if (tag === 'pared') addWall(piece.wallMaterial, geometry);
        else byTag[tag].push(geometry);
      }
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

  const walls = buildWalls(grid, pieces, warn);
  for (const { material, geometry } of walls.pared) addWall(material, geometry);
  byTag.base.push(...walls.base);
  byTag.remate.push(...walls.remate);
  byTag.base.push(...buildWaterRims(grid, pieces));
  // Soportes de roca o madera bajo cada pieza, hasta el terreno
  const supports = buildSupports({ holeData, grid, pieces, walls: walls.walls, flatY: terrainFlatY(minLevel), holePosition });
  byTag['soporte-roca'].push(...supports.roca);
  byTag['soporte-madera'].push(...supports.madera);

  // Fusiona todas las geometrías de cada tag en una sola (las paredes, una por material)
  const merge = (geometries) => mergeGeometries(geometries.map((g) => cleanForMerge(g)));
  const parts = [];
  for (const tag of TAGS) {
    if (tag === 'pared') {
      for (const [material, geometries] of wallsByMaterial) parts.push({ tag, material, geometry: merge(geometries) });
      continue;
    }
    if (byTag[tag].length === 0) continue;
    parts.push({ tag, geometry: tag === 'suelo' || tag === 'tubo' ? mergeFloor(byTag[tag]) : merge(byTag[tag]) });
  }

  // Material del suelo en un punto: el de la pieza que ocupa esa casilla
  function materialAt(x, z) {
    const piece = grid.get(cellKey(Math.round(x / TILE_SIZE), Math.round(z / TILE_SIZE)));
    return piece ? piece.material : DEFAULT_FLOOR_MATERIAL;
  }

  // Límites del recorrido (antes de añadir el terreno, que es mucho más grande)
  const bounds = new THREE.Box3();
  for (const { geometry } of parts) {
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox);
  }

  // Obstáculos (molinos, barras…): también cuentan para los límites, tal como están en t = 0
  const obstacles = buildObstacles(holeData, warn);
  for (const obstacle of obstacles) {
    const poses = obstacle.poseAt(0);
    for (const body of obstacle.bodies) {
      const { position, rotation } = poses.get(body.name);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(position.x, position.y, position.z),
        new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
        new THREE.Vector3(1, 1, 1),
      );
      for (const { geometry } of body.parts) {
        geometry.computeBoundingBox();
        bounds.union(geometry.boundingBox.clone().applyMatrix4(matrix));
      }
    }
  }

  // Isla alrededor del recorrido
  const { geometry: terrainGeometry, ...terrain } = buildTerrain({ holeId: holeData.id, pieces, minLevel });
  parts.push({ tag: 'terreno', geometry: terrainGeometry });
  // El terreno no puede llegar a la copa: si la bola lo tocara al caer dentro, saldría "fuera"
  if (holePosition) {
    const gap = holePosition.y - CUP_DEPTH - terrain.heightAt(holePosition.x, holePosition.z);
    if (gap < MIN_TERRAIN_GAP_BELOW_CUP) warn(`el terreno queda a ${Math.round(gap * 100)} cm del fondo de la copa (mínimo ${MIN_TERRAIN_GAP_BELOW_CUP * 100} cm)`);
  }

  return {
    parts,
    materialAt,
    obstacles,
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
  // Un material desconocido (por ejemplo una falta de ortografía) se cambia por el de por defecto
  const checkMaterial = (name, fallback) => {
    if (name === undefined) return fallback;
    if (SURFACES[name] && !['copa', 'agua', 'tubo'].includes(name)) return name;
    warn(`material "${name}" desconocido; se usa "${fallback}"`);
    return fallback;
  };

  for (const raw of rawPieces) {
    const piece = {
      tipo: raw.tipo,
      type: PIECE_TYPES[raw.tipo],
      x: raw.x,
      z: raw.z,
      rot: raw.rot ?? 0,
      level: raw.nivel ?? 0,
      material: checkMaterial(raw.material, DEFAULT_FLOOR_MATERIAL),
      wallMaterial: checkMaterial(raw.materialPared, DEFAULT_WALL_MATERIAL),
      open: new Set(), // lados del mundo ('N', 'E', 'S', 'O') que no llevan pared automática
      params: raw, // los datos tal cual: cada tipo lee los suyos (inclinacion, ancho, sube…)
    };
    for (const side of raw.abierto ?? []) {
      if (SIDE_NAMES.includes(side)) piece.open.add(side);
      else warn(`${describePiece(piece)}: lado abierto "${side}" no válido (usa N, E, S u O)`);
    }
    if (!piece.type) {
      warn(`${describePiece(piece)}: tipo de pieza desconocido, se ignora`);
      continue;
    }
    // Lados de la pieza: fijos, o calculados con sus parámetros (por ejemplo, si sube un nivel)
    piece.sides = typeof piece.type.sides === 'function' ? piece.type.sides(raw) : piece.type.sides;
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

// El suelo (y los tubos) se fusionan solo con posiciones (sin normales) para que mergeVertices
// pueda unir los vértices repetidos entre piezas, también donde la rampa se junta con un suelo
// plano. Después se reparan las uniones en T (ver splitTJunctions en geometry.js). Así la física
// tiene una única malla sin costuras.
function mergeFloor(geometries) {
  const merged = mergeGeometries(geometries.map((g) => cleanForMerge(g, false)));
  const welded = splitTJunctions(mergeVertices(merged));
  welded.computeVertexNormals();
  return welded;
}
