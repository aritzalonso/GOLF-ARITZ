// Modelos low-poly de la decoración de Las Cascadas (prompt 22a): roca musgosa, helecho, nenúfar
// pequeño y tronco caído. Igual que ruralModels.js: UNA geometría con colores de vértice por modelo,
// para dibujar muchos con un solo InstancedMesh. Solo se ven: no tienen física y la cámara no choca.
// La cascada (agua que cae, espuma y bruma) es aparte: waterfall.js.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '@shared/course/random.js';

const STONE = 0x8e8c86;
const STONE_DARK = 0x6f6e69;
const MOSS = 0x5f8f3e;
const FERN = 0x4f9a3c;
const FERN_LIGHT = 0x77b84f;
const LILY = 0x4c9e45;
const PETAL = 0xffb7cc;
const BARK = 0x5e4330;
const RINGS = 0xcfae7f;

function paint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const color = new THREE.Color(hex);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

const merge = (parts) => {
  const geometry = mergeGeometries(parts);
  geometry.computeVertexNormals();
  return geometry;
};

// Roca musgosa (~1 m): un poliedro abollado, gris, con musgo verde en lo que mira hacia arriba
export function mossyRockGeometry() {
  const random = createRandom(311);
  // Pocas caras y poca deformación (con más, parecía papel arrugado). Se deforma por vértice compartido
  // (mismo punto = mismo empuje), así las caras no se separan
  const g = new THREE.DodecahedronGeometry(0.55, 0).toNonIndexed();
  const pos = g.attributes.position;
  const pushes = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!pushes.has(key)) pushes.set(key, 0.9 + random() * 0.2);
    const k = pushes.get(key);
    pos.setXYZ(i, pos.getX(i) * k * 1.25, pos.getY(i) * k * 0.8, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  g.translate(0, 0.25, 0);
  const colors = new Float32Array(pos.count * 3);
  const stone = new THREE.Color(STONE);
  const dark = new THREE.Color(STONE_DARK);
  const moss = new THREE.Color(MOSS);
  const c = new THREE.Color();
  const normal = g.attributes.normal;
  for (let i = 0; i < pos.count; i += 3) {
    const up = (normal.getY(i) + normal.getY(i + 1) + normal.getY(i + 2)) / 3; // por cara (low-poly)
    c.copy(up > 0.55 ? moss : random() < 0.5 ? stone : dark);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

// Helecho (~0,9 m): siete hojas largas y estrechas que salen del centro y se arquean hacia fuera
export function fernGeometry() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.ConeGeometry(0.09, 0.85, 3, 1).scale(1, 1, 0.25).translate(0, 0.42, 0);
    leaf.rotateX(0.85 + (i % 2) * 0.2); // se abre hacia fuera
    leaf.rotateY((i / 7) * Math.PI * 2);
    parts.push(paint(leaf, i % 2 ? FERN : FERN_LIGHT));
  }
  return merge(parts);
}

// Nenúfar pequeño (~0,6 m): una hoja redonda con su muesca, casi a ras del agua, y a veces una flor
export function lilyPadGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14, 1, false, 0.3, Math.PI * 2 - 0.6), LILY)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(paint(new THREE.SphereGeometry(0.045, 5, 3).scale(1, 0.6, 1.8).rotateY(-a).translate(0.08 + Math.cos(a) * 0.05, 0.03, 0.05 + Math.sin(a) * 0.05), PETAL));
  }
  return merge(parts);
}

// Tronco caído (~2,4 m): cilindro de corteza tumbado a lo largo de X, con los anillos en las puntas
export function fallenLogGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.24, 0.28, 2.4, 10).rotateZ(Math.PI / 2).translate(0, 0.22, 0), BARK)];
  for (const s of [-1, 1]) parts.push(paint(new THREE.CircleGeometry(0.235, 10).rotateY((s * Math.PI) / 2).translate(s * 1.205, 0.22, 0), RINGS));
  parts.push(paint(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6).rotateZ(-0.9).translate(0.4, 0.42, 0.12), BARK)); // una rama
  return merge(parts);
}
