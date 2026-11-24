// La vista previa semitransparente de lo que se va a colocar (prompt 26a). Se hace con la propia geometría de la pieza (su
// `build` suelto, sin reconstruir el hoyo) o del obstáculo, y se guarda en una caché: mover el ratón por la cuadrícula
// solo mueve la malla, no calcula nada.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PIECE_TYPES } from '@shared/course/pieces.js';
import { cleanForMerge } from '@shared/course/geometry.js';
import { buildObstacles } from '@shared/obstacles/buildObstacles.js';
import { BASE_RIM, TILE_SIZE, RAMP_RISE } from '@shared/constants.js';

const cache = new Map();
const MAX_CACHE = 80;

// Lo que cambia la forma de una pieza u obstáculo (no su sitio): todo menos x, z, nivel y rot
const shapeKey = (kind, data) => {
  const { x, z, nivel, rot, ...rest } = data;
  return `${kind}|${JSON.stringify(rest)}`;
};

function marker() {
  const box = new THREE.BoxGeometry(1.1, 1.1, 1.1);
  box.translate(0, 0.55, 0);
  return box;
}

function pieceGeometry(data) {
  const type = PIECE_TYPES[data.tipo];
  const result = type.build({ bottom: -BASE_RIM, params: data, neighbor: () => null, wallStyle: data.estiloPared ?? 'madera' });
  const list = [];
  for (const geometries of Object.values(result.parts)) for (const geometry of geometries) list.push(cleanForMerge(geometry.clone()));
  return list.length ? mergeGeometries(list) : null;
}

function obstacleGeometry(data) {
  const instances = buildObstacles({ obstaculos: [{ ...data, x: 0, z: 0, nivel: 0, rot: 0 }] }, () => {});
  const instance = instances[0];
  if (!instance) return null;
  const poses = instance.poseAt(0);
  const list = [];
  for (const body of instance.bodies) {
    const { position, rotation } = poses.get(body.name);
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(position.x, position.y, position.z), new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w), new THREE.Vector3(1, 1, 1));
    for (const { geometry } of body.parts) list.push(cleanForMerge(geometry.clone().applyMatrix4(matrix)));
  }
  return list.length ? mergeGeometries(list) : null;
}

// Geometría "local" de un elemento ({ kind, ...datos }): el origen es el centro de su casilla (a su nivel). La caché la
// comparte entre colocar y colocar. Nunca falla: si algo no se puede, un cubo.
export function ghostGeometry(kind, data) {
  const key = shapeKey(kind, data);
  if (cache.has(key)) return cache.get(key);
  let geometry = null;
  try {
    if (kind === 'piezas' && Object.hasOwn(PIECE_TYPES, data.tipo)) geometry = pieceGeometry(data);
    else if (kind === 'obstaculos') geometry = obstacleGeometry(data);
  } catch {
    geometry = null;
  }
  geometry ??= marker();
  if (cache.size >= MAX_CACHE) {
    cache.get(cache.keys().next().value)?.dispose();
    cache.delete(cache.keys().next().value);
  }
  cache.set(key, geometry);
  return geometry;
}

// Dónde va la malla: el centro de su casilla y su giro (rot en grados, en sentido horario visto desde arriba)
export function ghostPlacement(data) {
  return {
    x: (data.x ?? 0) * TILE_SIZE,
    y: (data.nivel ?? 0) * RAMP_RISE,
    z: (data.z ?? 0) * TILE_SIZE,
    rotationY: -THREE.MathUtils.degToRad(data.rot ?? 0),
  };
}

export function disposeGhostCache() {
  for (const geometry of cache.values()) geometry.dispose();
  cache.clear();
}
