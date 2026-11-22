// Dibuja los obstáculos del hoyo (course.obstacles) y los mueve en cada fotograma con la misma
// función pose(t) que usa el servidor. No llegan por red: basta con conocer el tiempo del hoyo.
//
// Cada cuerpo (las aspas de un molino, la casa…) es un grupo con una malla por tag de color
// (las geometrías del mismo tag se fusionan para gastar pocos draw calls).
// Los tags con textura animada (flechas, cinta, portal) tienen un material propio en cada
// obstáculo, para que obstacleEffects.js los anime por separado.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arrowsTexture, beltTexture, currentTexture } from './textures.js';

const ROUGHNESS = { metal: 0.35, acento: 0.45, peligro: 0.5, rojo: 0.5, ventana: 0.2, trampolin: 0.6, tubo: 0.4, hierro: 0.45, cadena: 0.4, hoja: 0.25, sillar: 0.95 };
const METALLIC = ['metal', 'tubo', 'hierro', 'cadena', 'hoja'];
const GLOWING = ['runa']; // se dibujan sin luz (brillan)

// Materiales especiales: se crean de nuevo para cada obstáculo
const SPECIAL = {
  flechas: () => new THREE.MeshStandardMaterial({ map: arrowsTexture(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
  cinta: () => new THREE.MeshStandardMaterial({ map: beltTexture(), roughness: 0.8 }),
  // Prompt 22a: agua de la corriente (brilla un poco: roughness baja)
  corriente: () => new THREE.MeshStandardMaterial({ map: currentTexture(), roughness: 0.12, metalness: 0.05 }),
  portal: () =>
    new THREE.MeshBasicMaterial({ color: 0xc9a2ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
};

export function createObstaclesView(obstacles, theme) {
  const group = new THREE.Group();
  const colors = theme.obstacles;
  const shared = new Map();
  const materialFor = (tag) => {
    if (SPECIAL[tag]) return SPECIAL[tag]();
    if (!shared.has(tag) && GLOWING.includes(tag)) {
      // Prompt 17b: las runas de los portales brillan solas (sin luz: se ven igual en la oscuridad)
      shared.set(tag, new THREE.MeshBasicMaterial({ color: colors[tag] ?? 0xff00ff, toneMapped: false }));
    }
    if (!shared.has(tag)) {
      const color = colors[tag] ?? 0xff00ff; // magenta: falta el color en el tema
      const material = new THREE.MeshStandardMaterial({ color, roughness: ROUGHNESS[tag] ?? 0.8, metalness: METALLIC.includes(tag) ? (tag === 'hoja' ? 0.75 : 0.5) : 0 });
      // Prompt 17a: en los temas oscuros, el metal brilla un poco por sí mismo (cuchillas, hachas,
      // cadenas, rejas): sin entorno que reflejar, el metal se veía negro
      const glow = theme.visibility?.obstacleGlow ?? 0;
      if (glow > 0 && METALLIC.includes(tag)) material.emissive.setHex(color).multiplyScalar(glow * (tag === 'hoja' ? 1.6 : 1));
      shared.set(tag, material);
    }
    return shared.get(tag);
  };

  // [{ obstacle, name, object, meshes: Map tag → malla }]
  const views = [];
  for (const obstacle of obstacles) {
    for (const body of obstacle.bodies) {
      const object = new THREE.Group();
      object.name = `${obstacle.id}/${body.name}`;
      const byTag = new Map();
      for (const { tag, geometry } of body.parts) {
        if (!byTag.has(tag)) byTag.set(tag, []);
        byTag.get(tag).push(geometry.index ? geometry.toNonIndexed() : geometry);
      }
      const meshes = new Map();
      for (const [tag, geometries] of byTag) {
        const merged = mergeGeometries(geometries.map(stripToBasics));
        merged.computeVertexNormals();
        const mesh = new THREE.Mesh(merged, materialFor(tag));
        mesh.castShadow = tag !== 'portal' && tag !== 'flechas';
        mesh.receiveShadow = true;
        object.add(mesh);
        meshes.set(tag, mesh);
      }
      group.add(object);
      views.push({ obstacle, name: body.name, object, meshes });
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
  return { object: group, update, views };
}

// Para fusionar, todas las geometrías tienen que tener los mismos atributos: nos quedamos con
// la posición y las coordenadas de textura (las normales se recalculan, planas, al fusionar)
function stripToBasics(geometry) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geometry.attributes.position);
  const uv = geometry.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2);
  g.setAttribute('uv', uv);
  return g;
}
