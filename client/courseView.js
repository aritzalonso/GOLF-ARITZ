// Dibuja un hoyo a partir de las partes que devuelve buildCourse().
// Cada tag tiene su material. El sensor del hoyo no se dibuja.

import * as THREE from 'three';
import { TILE_SIZE } from '@shared/constants.js';

const GRASS_LIGHT = new THREE.Color(0x5cc94a);
const GRASS_DARK = new THREE.Color(0x48b039);

function cartoonMaterial(options) {
  return new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, ...options });
}

const MATERIALS = {
  suelo: cartoonMaterial({ vertexColors: true }),
  pared: cartoonMaterial({ color: 0xe8c48a }),
  base: cartoonMaterial({ color: 0x7a4f2e }),
  copa: cartoonMaterial({ color: 0x3a3a3a }),
  // polygonOffset adelanta un poco la alfombrilla para que no parpadee contra el suelo
  decoracion: cartoonMaterial({ color: 0xe0533d, polygonOffset: true, polygonOffsetFactor: -1 }),
  // Preparados para piezas futuras (aún no hay ninguna que los use)
  agua: cartoonMaterial({ color: 0x3fa7e0, roughness: 0.2 }),
  'zona-fuera': cartoonMaterial({ color: 0xb5523b }),
};

const CASTS_SHADOW = new Set(['pared']);

export function createCourseView(course) {
  const group = new THREE.Group();

  for (const { tag, geometry } of course.parts) {
    const material = MATERIALS[tag];
    if (!material) continue; // sensor-hoyo y cualquier tag sin material: no se dibuja

    const mesh = new THREE.Mesh(tag === 'suelo' ? paintGrass(geometry) : geometry, material);
    mesh.name = tag;
    mesh.castShadow = CASTS_SHADOW.has(tag);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// El suelo fusionado comparte vértices entre piezas, así que no puede llevar un color por pieza.
// Para dibujarlo hacemos una copia con los triángulos separados (toNonIndexed) y pintamos cada
// triángulo según la casilla en la que cae su centro: verde claro u oscuro, en damero.
// La geometría original (la que usará la física) no se toca.
function paintGrass(floorGeometry) {
  const geometry = floorGeometry.toNonIndexed();
  geometry.computeVertexNormals(); // sin vértices compartidos, cada triángulo queda plano

  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 3) {
    const centerX = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const centerZ = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const tileX = Math.round(centerX / TILE_SIZE);
    const tileZ = Math.round(centerZ / TILE_SIZE);
    const color = (tileX + tileZ) % 2 === 0 ? GRASS_LIGHT : GRASS_DARK;
    for (let v = i; v < i + 3; v++) color.toArray(colors, v * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
