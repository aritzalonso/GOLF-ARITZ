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
import { WALL_STYLES, DEFAULT_WALL_STYLE, wallMaterialFor } from './wallStyles.js';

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
  'brasas', // prompt 23b: zona prohibida de la herrería (carbón al rojo)
  'tubo', // tubos cerrados (con física; se dibujan semitransparentes)
  'soporte-roca', // soportes bajo el recorrido (con física: tocarlos es estar fuera)
  'soporte-madera',
  'soporte-muralla', // prompt 15: muralla de sillería (con física, como los otros soportes)
  'aros', // aros de los tubos (solo se ven)
  // Prompt 15, solo se ven:
  'albardilla', // parte de arriba de las paredes de piedra y almenas
  'saetera', // rendijas de la muralla
  'tablas', // tablones del puente vistos por el canto y por debajo
  'cuerda', // cuerdas y cadenas del puente
  'cadena',
  'zocalo', // faldón de piedra bajo las paredes de piedra y almenas
  // Prompt 17a, solo se ve: franja fina a ras del suelo en los bordes peligrosos (caídas, lados
  // abiertos, junto a un hueco, lados de pasarelas y puentes). El cliente solo la dibuja en los temas
  // que la piden (theme.visibility.edges)
  'borde',
];

// Aspectos del suelo (cómo se ve; la física es la del material). Sin `aspecto`, el del material
export const FLOOR_LOOKS = ['cesped', 'losas', 'adoquines', 'tablones', 'alfombra', 'tierra']; // 18b: tierra
const DEFAULT_LOOKS = { cesped: 'cesped', piedra: 'losas', madera: 'tablones', alfombra: 'alfombra' };

export function buildCourse(holeData) {
  const warnings = [];
  const warn = (message) => {
    warnings.push(message);
    console.warn(`Aviso (${holeData.id}): ${message}`);
  };
  // Prompt 24: un hoyo desplazado (shiftHole, campos `semilla` y `desplazamiento`) genera la MISMA isla y los
  // mismos soportes que el original: la semilla y el ruido se calculan como en su sitio de siempre
  const seedId = holeData.semilla ?? holeData.id;
  const shift = { x: (holeData.desplazamiento?.x ?? 0) * TILE_SIZE, z: (holeData.desplazamiento?.z ?? 0) * TILE_SIZE };

  const { grid, pieces } = indexPieces(holeData, warn);
  if (pieces.length === 0) throw new Error(`El hoyo "${holeData.id}" no tiene ninguna pieza válida`);

  const minLevel = Math.min(...pieces.map((p) => p.level));
  const bottomY = minLevel * RAMP_RISE - BASE_DEPTH;
  const killY = minLevel * RAMP_RISE - KILL_MARGIN;

  // Construye cada pieza en su sitio. Las paredes se agrupan por material y estilo:
  // "material|estilo" → { material, style, geometries }. El estilo 'techo' es la piedra del arco y
  // del túnel (castlePieces.js): física de pared, pero la cámara no choca con ella
  const byTag = Object.fromEntries(TAGS.map((tag) => [tag, []]));
  const wallsByMaterial = new Map();
  const addWall = (material, geometry, style) => {
    const key = `${material}|${style}`;
    if (!wallsByMaterial.has(key)) wallsByMaterial.set(key, { material, style, geometries: [] });
    wallsByMaterial.get(key).geometries.push(geometry);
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
    // ctx.wallStyle: estilo de sus paredes (lo de encima: remate o albardilla, ver wallStyles.js)
    const result = piece.type.build({ bottom: -BASE_RIM, params: piece.params, neighbor, wallStyle: piece.wallStyle });
    for (const [tag, geometries] of Object.entries(result.parts)) {
      for (const geometry of geometries) {
        geometry.applyMatrix4(matrix);
        if (tag === 'pared') addWall(piece.wallMaterial, geometry, piece.wallStyle);
        else if (tag === 'techo') addWall('piedra', geometry, 'techo');
        else if (tag === 'macizo') addWall('piedra', geometry, 'piedra'); // lienzo de muralla (castlePieces.js)
        else if (tag === 'baranda') addWall('madera', geometry, 'madera');
        else if (byTag[tag]) byTag[tag].push(geometry);
        else throw new Error(`La pieza "${piece.tipo}" devuelve un tag desconocido: "${tag}"`);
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
  for (const { material, style, geometry } of walls.pared) addWall(material, geometry, style);
  byTag.base.push(...walls.base);
  byTag.borde.push(...walls.borde);
  for (const [tag, geometries] of Object.entries(walls.caps)) byTag[tag].push(...geometries);
  byTag.base.push(...buildWaterRims(grid, pieces));
  // Soportes de roca, madera o muralla bajo cada pieza, hasta el terreno
  const supports = buildSupports({ holeData, grid, pieces, walls: walls.walls, flatY: terrainFlatY(minLevel), holePosition, seedId, shift });
  byTag['soporte-roca'].push(...supports.roca);
  byTag['soporte-madera'].push(...supports.madera);
  byTag['soporte-muralla'].push(...supports.muralla);
  byTag.saetera.push(...supports.saeteras);

  // Fusiona todas las geometrías de cada tag en una sola (las paredes, una por material y estilo)
  const merge = (geometries) => mergeGeometries(geometries.map((g) => cleanForMerge(g)));
  const parts = [];
  for (const tag of TAGS) {
    if (tag === 'pared') {
      for (const { material, style, geometries } of wallsByMaterial.values()) parts.push({ tag, material, style, geometry: merge(geometries) });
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
  // Aspecto del suelo en un punto (solo para dibujarlo: losas, adoquines, tablones…)
  function lookAt(x, z) {
    const piece = grid.get(cellKey(Math.round(x / TILE_SIZE), Math.round(z / TILE_SIZE)));
    return piece ? piece.look : DEFAULT_FLOOR_MATERIAL;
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
  const { geometry: terrainGeometry, ...terrain } = buildTerrain({ holeId: seedId, shift, pieces, minLevel, hills: Math.min(Math.max(holeData.terreno?.colinas ?? 1, 0), 3) });
  parts.push({ tag: 'terreno', geometry: terrainGeometry });
  // El terreno no puede llegar a la copa: si la bola lo tocara al caer dentro, saldría "fuera"
  if (holePosition) {
    const gap = holePosition.y - CUP_DEPTH - terrain.heightAt(holePosition.x, holePosition.z);
    if (gap < MIN_TERRAIN_GAP_BELOW_CUP) warn(`el terreno queda a ${Math.round(gap * 100)} cm del fondo de la copa (mínimo ${MIN_TERRAIN_GAP_BELOW_CUP * 100} cm)`);
  }

  return {
    parts,
    materialAt,
    lookAt,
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
function indexPieces(holeData, warn) {
  const grid = new Map();
  const pieces = [];
  // Un material desconocido (por ejemplo una falta de ortografía) se cambia por el de por defecto
  const checkMaterial = (name, fallback) => {
    if (name === undefined) return fallback;
    if (SURFACES[name] && !['copa', 'agua', 'tubo'].includes(name)) return name;
    warn(`material "${name}" desconocido; se usa "${fallback}"`);
    return fallback;
  };
  // Lo mismo con el estilo de pared y el aspecto del suelo
  const checkOption = (name, options, fallback, what) => {
    if (name === undefined) return fallback;
    if (options.includes(name)) return name;
    warn(`${what} "${name}" desconocido (usa ${options.join(', ')}); se usa "${fallback}"`);
    return fallback;
  };

  for (const raw of holeData.piezas) {
    // Estilo de pared: el de la pieza, el del hoyo o 'madera'. El material de la pared, si no se
    // dice, sigue al estilo (piedra en los de piedra)
    const wallStyle = checkOption(raw.estiloPared ?? holeData.estiloPared, WALL_STYLES, DEFAULT_WALL_STYLE, 'estilo de pared');
    // Material del suelo: el de la pieza, o el de su tipo (el puente es de madera), o césped
    const material = checkMaterial(raw.material, PIECE_TYPES[raw.tipo]?.defaultMaterial ?? DEFAULT_FLOOR_MATERIAL);
    const piece = {
      tipo: raw.tipo,
      type: PIECE_TYPES[raw.tipo],
      x: raw.x,
      z: raw.z,
      rot: raw.rot ?? 0,
      level: raw.nivel ?? 0,
      material,
      // El tipo puede tener su aspecto (prompt 18b: el sendero, de tierra)
      look: checkOption(raw.aspecto, FLOOR_LOOKS, PIECE_TYPES[raw.tipo]?.defaultLook ?? DEFAULT_LOOKS[material] ?? material, 'aspecto de suelo'),
      wallStyle,
      wallMaterial: checkMaterial(raw.materialPared ?? holeData.materialPared, wallStyle === DEFAULT_WALL_STYLE ? DEFAULT_WALL_MATERIAL : wallMaterialFor(wallStyle)),
      open: new Set(), // lados del mundo ('N', 'E', 'S', 'O') que no llevan pared automática
      params: raw, // los datos tal cual: cada tipo lee los suyos (inclinacion, ancho, sube…)
    };
    for (const side of raw.abierto ?? []) {
      if (SIDE_NAMES.includes(side)) piece.open.add(side);
      else warn(`${describePiece(piece)}: lado abierto "${side}" no válido (usa N, E, S u O)`);
    }
    // Lados con pared a propósito contra un vecino de otra altura (prompt 16b, sin aviso; walls.js)
    for (const side of raw.pared ?? []) {
      if (!SIDE_NAMES.includes(side)) warn(`${describePiece(piece)}: lado con pared "${side}" no válido (usa N, E, S u O)`);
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
