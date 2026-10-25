// Convierte los obstáculos de los datos de un hoyo en instancias listas para dibujar y simular.
//
// Datos: obstaculos: [{ tipo, x, z, nivel, rot, desfase, ...parámetros del tipo }]
// - x, z: casilla de la cuadrícula (se permiten decimales: x: 1.5 = entre dos casillas)
// - nivel: altura en niveles (como las piezas); rot: grados en sentido horario (como las piezas)
// - desfase: segundos que se adelanta su movimiento (para que dos iguales no vayan a la par)
//
// Cada instancia:
//   { id, tipo, params, bodies: [{ name, movil, parts, colliders }], poseAt(t), toLocal, toWorld }
//   poseAt(t) → Map nombreDelCuerpo → { position: {x,y,z}, rotation: {x,y,z,w} } en el mundo.
// pose(t) depende SOLO del tiempo del hoyo: es igual en el servidor y en todos los clientes.

import * as THREE from 'three';
import { TILE_SIZE, RAMP_RISE } from '../constants.js';
import { OBSTACLE_TYPES } from './index.js';
import { resolveParams } from './params.js';

// Parámetros que tienen todos los tipos
const COMMON_PARAMS = {
  desfase: { default: 0, min: -1000, max: 1000 },
  nombre: { default: '', string: true }, // para que otro obstáculo lo encuentre (portales)
};

export function buildObstacles(holeData, warn) {
  const obstacles = [];
  (holeData.obstaculos ?? []).forEach((raw, index) => {
    const obstacle = createObstacle(raw, index, warn);
    if (obstacle) obstacles.push(obstacle);
  });
  return obstacles;
}

function createObstacle(raw, index, warn) {
  const label = `obstáculo "${raw.tipo}" (x=${raw.x}, z=${raw.z})`;
  const type = OBSTACLE_TYPES[raw.tipo];
  if (!type) {
    warn(`${label}: tipo desconocido (hay ${Object.keys(OBSTACLE_TYPES).join(', ')}), se ignora`);
    return null;
  }
  if (![raw.x, raw.z].every(Number.isFinite)) {
    warn(`${label}: x y z tienen que ser números, se ignora`);
    return null;
  }
  const params = resolveParams({ ...COMMON_PARAMS, ...type.params }, raw, warn, label);
  const level = Number.isFinite(raw.nivel) ? raw.nivel : 0;
  const rot = Number.isFinite(raw.rot) ? raw.rot : 0;

  // Dónde está el obstáculo y hacia dónde mira (rot en sentido horario → signo menos en Three.js)
  const frame = new THREE.Matrix4()
    .makeRotationY(THREE.MathUtils.degToRad(-rot))
    .setPosition(raw.x * TILE_SIZE, level * RAMP_RISE, raw.z * TILE_SIZE);

  const built = type.build(params);
  const bodies = Object.entries(built.cuerpos).map(([name, body]) => ({ name, ...body }));

  // Matriz de cada cuerpo en el mundo en el instante t (con una caché del último t pedido)
  const matrices = new Map(bodies.map((b) => [b.name, new THREE.Matrix4()]));
  const local = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const ONE = new THREE.Vector3(1, 1, 1);
  let cachedTime = null;

  function bodyMatrices(t) {
    if (t === cachedTime) return matrices;
    const poses = type.pose(params, t + params.desfase);
    for (const body of bodies) {
      const pose = poses[body.name];
      if (pose) local.compose(position.set(...pose.position), rotation.set(...pose.rotation), ONE);
      else local.identity(); // cuerpo fijo: en el sitio del obstáculo
      matrices.get(body.name).multiplyMatrices(frame, local);
    }
    cachedTime = t;
    return matrices;
  }

  function poseAt(t) {
    const result = new Map();
    for (const [name, matrix] of bodyMatrices(t)) {
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      matrix.decompose(p, q, new THREE.Vector3());
      result.set(name, { position: { x: p.x, y: p.y, z: p.z }, rotation: { x: q.x, y: q.y, z: q.z, w: q.w } });
    }
    return result;
  }

  // Punto del mundo → coordenadas del cuerpo en el instante t, y al revés
  function toLocal(bodyName, point, t) {
    const inverse = bodyMatrices(t).get(bodyName).clone().invert();
    const p = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(inverse);
    return { x: p.x, y: p.y, z: p.z };
  }
  function toWorld(bodyName, point, t) {
    const p = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(bodyMatrices(t).get(bodyName));
    return { x: p.x, y: p.y, z: p.z };
  }

  // Lo mismo para direcciones (vectores de velocidad): solo se giran, no se desplazan
  function directionToWorld(bodyName, dir, t) {
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).transformDirection(bodyMatrices(t).get(bodyName));
    const size = Math.hypot(dir.x, dir.y, dir.z); // transformDirection normaliza: devolvemos el tamaño
    if (size === 0) return { x: 0, y: 0, z: 0 };
    return { x: d.x * size, y: d.y * size, z: d.z * size };
  }
  function directionToLocal(bodyName, dir, t) {
    const inverse = bodyMatrices(t).get(bodyName).clone().invert();
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).transformDirection(inverse);
    const size = Math.hypot(dir.x, dir.y, dir.z);
    if (size === 0) return { x: 0, y: 0, z: 0 };
    return { x: d.x * size, y: d.y * size, z: d.z * size };
  }

  return {
    id: `${raw.tipo}-${index + 1}`,
    tipo: raw.tipo,
    params,
    bodies,
    poseAt,
    toLocal,
    toWorld,
    directionToWorld,
    directionToLocal,
  };
}
