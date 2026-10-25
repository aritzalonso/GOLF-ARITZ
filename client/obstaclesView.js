// Dibuja los obstáculos del hoyo (course.obstacles) y los mueve en cada fotograma con la misma
// función pose(t) que usa el servidor. No llegan por red: basta con conocer el tiempo del hoyo.
//
// Cada cuerpo (las aspas de un molino, la casa…) es un grupo con una malla por tag de color
// (las geometrías del mismo tag se fusionan para gastar pocos draw calls).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROUGHNESS = { metal: 0.35, acento: 0.45, peligro: 0.5, rojo: 0.5, ventana: 0.2 };

export function createObstaclesView(obstacles, theme) {
  const group = new THREE.Group();
  const colors = theme.obstacles;
  const materials = new Map();
  const materialFor = (tag) => {
    if (!materials.has(tag)) {
      const color = colors[tag] ?? 0xff00ff; // magenta: falta el color en el tema
      materials.set(tag, new THREE.MeshStandardMaterial({ color, roughness: ROUGHNESS[tag] ?? 0.8, metalness: tag === 'metal' ? 0.5 : 0 }));
    }
    return materials.get(tag);
  };

  const views = []; // [{ obstacle, name, object }]
  for (const obstacle of obstacles) {
    for (const body of obstacle.bodies) {
      const object = new THREE.Group();
      object.name = `${obstacle.id}/${body.name}`;
      const byTag = new Map();
      for (const { tag, geometry } of body.parts) {
        if (!byTag.has(tag)) byTag.set(tag, []);
        byTag.get(tag).push(geometry.index ? geometry.toNonIndexed() : geometry);
      }
      for (const [tag, geometries] of byTag) {
        const merged = mergeGeometries(geometries.map(stripToBasics));
        merged.computeVertexNormals();
        const mesh = new THREE.Mesh(merged, materialFor(tag));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        object.add(mesh);
      }
      group.add(object);
      views.push({ obstacle, name: body.name, object });
    }
  }

  // t: tiempo del hoyo (s)
  function update(t) {
    const cache = new Map();
    for (const { obstacle, name, object } of views) {
      if (!cache.has(obstacle)) cache.set(obstacle, obstacle.poseAt(t));
      const { position, rotation } = cache.get(obstacle).get(name);
      object.position.set(position.x, position.y, position.z);
      object.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    }
  }

  update(0);
  return { object: group, update };
}

// Para fusionar, todas las geometrías tienen que tener los mismos atributos: nos quedamos con
// la posición (las normales se recalculan, planas, al fusionar)
function stripToBasics(geometry) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geometry.attributes.position);
  return g;
}
