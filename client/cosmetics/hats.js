// Gorros de la bola (prompt 25), hechos con geometrías de Three.js, estilo cartoon (nada de marcas ni personajes).
//
// Cada gorro se construye UNA vez en "unidades de bola" (radio de la bola = 1, el centro en el origen y el frente
// hacia +Z) y se fusiona en una sola geometría con colores por vértice: una llamada de dibujo por gorro. Al
// dibujarlo se escala por BALL_RADIUS. El gorro NO rueda con la bola: lo coloca ballsView.js recto encima de ella.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALL_RADIUS } from '@shared/constants.js';

const TOP = 1; // la parte alta de la bola, en unidades de bola
const SINK = 0.14; // cuánto se hunde el gorro en la bola (que no flote)

// Una pieza: geometría + color (por vértice) + posición, giro (x, y, z en radianes) y escala
function part(geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale),
  );
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

const sphere = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
// Semiesfera (cúpula) hacia arriba
const dome = (r, w = 18) => new THREE.SphereGeometry(r, w, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (rTop, rBottom, h, seg = 18, open = false) => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open);
const cone = (r, h, seg = 16) => new THREE.ConeGeometry(r, h, seg);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const torus = (r, tube, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 8, 24, arc);

const GOLD = 0xffc83a;
const RED = 0xe5484d;
const WHITE = 0xfdfdfd;
const DARK = 0x2b2b3a;
const GREY = 0xb8c0cc;

// y de la base del gorro (el borde que toca la bola)
const BASE = TOP - SINK;

const BUILDERS = {
  gorra: () => [
    part(dome(1.06), 0x3b82f6, { at: [0, BASE - 0.05, 0] }),
    part(cyl(0.14, 0.14, 0.08, 10), WHITE, { at: [0, BASE + 1.02, 0] }),
    part(box(1.3, 0.09, 0.95), 0x1e5fd1, { at: [0, BASE + 0.05, 1.05], rot: [0.12, 0, 0] }),
  ],
  copa: () => [
    part(cyl(1.28, 1.28, 0.07, 24), DARK, { at: [0, BASE + 0.04, 0] }),
    part(cyl(0.78, 0.82, 1.15, 22), DARK, { at: [0, BASE + 0.6, 0] }),
    part(cyl(0.83, 0.83, 0.2, 22), RED, { at: [0, BASE + 0.22, 0] }),
  ],
  vaquero: () => [
    part(cyl(1.7, 1.7, 0.07, 26), 0xa0643a, { at: [0, BASE + 0.05, 0] }),
    part(torus(1.7, 0.06), 0x8a512b, { at: [0, BASE + 0.07, 0], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.62, 0.78, 0.55, 22), 0xb9763f, { at: [0, BASE + 0.33, 0] }),
    part(dome(0.64, 22), 0xb9763f, { at: [0, BASE + 0.6, 0], scale: [1, 0.55, 1] }),
    part(cyl(0.8, 0.8, 0.14, 22), 0x5b3a22, { at: [0, BASE + 0.16, 0] }),
  ],
  mago: () => [
    part(cyl(1.25, 1.25, 0.07, 24), 0x5b3fc4, { at: [0, BASE + 0.04, 0] }),
    part(cone(0.88, 1.9, 20), 0x6f4fe0, { at: [0, BASE + 1.0, 0] }),
    part(cyl(0.9, 0.9, 0.15, 20), GOLD, { at: [0, BASE + 0.15, 0] }),
    part(sphere(0.13), GOLD, { at: [0.3, BASE + 0.9, 0.65] }),
    part(sphere(0.1), GOLD, { at: [-0.35, BASE + 0.55, 0.62] }),
    part(sphere(0.11), GOLD, { at: [0.05, BASE + 1.35, 0.3] }),
  ],
  caballero: () => [
    part(dome(1.1, 20), 0x9aa5b4, { at: [0, BASE - 0.1, 0] }),
    part(cyl(1.1, 1.1, 0.34, 20), 0x9aa5b4, { at: [0, BASE - 0.25, 0] }),
    part(box(1.0, 0.1, 0.1), DARK, { at: [0, BASE - 0.12, 1.06] }),
    part(box(0.12, 0.55, 0.12), DARK, { at: [0, BASE - 0.3, 1.06] }),
    part(box(0.14, 0.4, 0.5), RED, { at: [0, BASE + 1.15, 0], rot: [0.25, 0, 0] }),
    part(box(1.25, 0.1, 0.12), 0x7c8797, { at: [0, BASE - 0.05, 0] }),
  ],
  vikingo: () => [
    part(dome(1.08, 20), 0x8e98a6, { at: [0, BASE - 0.08, 0] }),
    part(cyl(1.08, 1.08, 0.22, 20), 0x8e98a6, { at: [0, BASE - 0.19, 0] }),
    part(torus(1.08, 0.06), 0x6b4a2b, { at: [0, BASE - 0.1, 0], rot: [Math.PI / 2, 0, 0] }),
    part(cone(0.2, 1.0, 10), 0xf3ead2, { at: [-1.15, BASE + 0.5, 0], rot: [0, 0, 0.55] }),
    part(cone(0.2, 1.0, 10), 0xf3ead2, { at: [1.15, BASE + 0.5, 0], rot: [0, 0, -0.55] }),
    part(cone(0.1, 0.3, 8), 0x6b4a2b, { at: [0, BASE - 0.12, 1.08], rot: [Math.PI / 2, 0, 0] }),
  ],
  pirata: () => [
    part(sphere(1.0, 20, 10), DARK, { at: [0, BASE + 0.25, 0], scale: [1.5, 0.42, 1.0] }),
    part(sphere(0.9, 20, 10), DARK, { at: [0, BASE + 0.55, 0], scale: [1.1, 0.5, 0.9] }),
    part(sphere(0.2), WHITE, { at: [0, BASE + 0.5, 0.78], scale: [1, 1, 0.5] }),
    part(box(0.5, 0.06, 0.05), WHITE, { at: [0, BASE + 0.32, 0.8], rot: [0, 0, 0.5] }),
    part(box(0.5, 0.06, 0.05), WHITE, { at: [0, BASE + 0.32, 0.8], rot: [0, 0, -0.5] }),
    part(torus(1.4, 0.05, Math.PI), GOLD, { at: [0, BASE + 0.18, 0], rot: [Math.PI / 2, 0, 0] }),
  ],
  chef: () => [
    part(cyl(0.82, 0.78, 0.55, 22), WHITE, { at: [0, BASE + 0.28, 0] }),
    part(sphere(0.95, 20, 12), WHITE, { at: [0, BASE + 0.8, 0], scale: [1, 0.72, 1] }),
    part(cyl(0.83, 0.83, 0.1, 22), 0xe0e4ea, { at: [0, BASE + 0.1, 0] }),
  ],
  lana: () => [
    part(dome(1.06, 20), 0xe0508a, { at: [0, BASE - 0.1, 0] }),
    part(cyl(1.07, 1.07, 0.38, 20), 0xf3a9c6, { at: [0, BASE - 0.1, 0] }),
    part(sphere(0.34, 14, 10), WHITE, { at: [0, BASE + 1.0, 0] }),
    part(torus(0.58, 0.07), 0xf3a9c6, { at: [0, BASE + 0.62, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1] }),
  ],
  fiesta: () => [
    part(cyl(0.45, 0.62, 0.45, 18), 0xff5fa2, { at: [0.05, BASE + 0.25, 0], rot: [0, 0, -0.1] }),
    part(cyl(0.25, 0.45, 0.45, 18), 0xffd83a, { at: [0.1, BASE + 0.65, 0], rot: [0, 0, -0.1] }),
    part(cone(0.25, 0.55, 18), 0x4cc9f0, { at: [0.16, BASE + 1.12, 0], rot: [0, 0, -0.1] }),
    part(sphere(0.14), 0xff5fa2, { at: [0.2, BASE + 1.42, 0] }),
  ],
  helice: () => [
    part(dome(1.0, 20), 0xffb12b, { at: [0, BASE - 0.08, 0] }),
    part(cyl(0.05, 0.05, 0.3, 8), GREY, { at: [0, BASE + 0.98, 0] }),
    part(sphere(0.1), RED, { at: [0, BASE + 1.15, 0] }),
    part(box(1.35, 0.04, 0.2), 0x3b82f6, { at: [0, BASE + 1.1, 0], rot: [0, 0.5, 0] }),
    part(box(1.35, 0.04, 0.2), RED, { at: [0, BASE + 1.1, 0], rot: [0, 0.5 + Math.PI / 2, 0] }),
  ],
  flor: () => {
    const parts = [part(sphere(0.2), 0xffd83a, { at: [0, BASE + 0.32, 0.05], scale: [1, 0.7, 1] })];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(part(sphere(0.2), 0xff7ab8, { at: [Math.cos(a) * 0.36, BASE + 0.27, 0.05 + Math.sin(a) * 0.36], scale: [1, 0.55, 1] }));
    }
    parts.push(part(sphere(0.14), 0x4cc46a, { at: [0.55, BASE + 0.1, -0.3], scale: [1.6, 0.4, 0.8], rot: [0, 0.6, 0] }));
    return parts;
  },
  orejas: () => {
    const parts = [part(torus(1.04, 0.07, Math.PI), 0x2b2b3a, { at: [0, 0, 0], rot: [0, 0, 0] })];
    for (const sign of [-1, 1]) {
      parts.push(part(cone(0.34, 0.7, 3), 0xf0a04b, { at: [sign * 0.62, 0.95, 0], rot: [0, 0, -sign * 0.35] }));
      parts.push(part(cone(0.2, 0.45, 3), 0xffc6d9, { at: [sign * 0.62, 0.93, 0.1], rot: [0, 0, -sign * 0.35] }));
    }
    return parts;
  },
  // --- Premios ---
  corona: () => {
    const parts = [part(cyl(0.78, 0.7, 0.42, 20, true), GOLD, { at: [0, BASE + 0.2, 0] }), part(cyl(0.7, 0.7, 0.05, 20), 0xb98a1f, { at: [0, BASE + 0.0, 0] })];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(part(cone(0.16, 0.45, 8), GOLD, { at: [Math.cos(a) * 0.74, BASE + 0.55, Math.sin(a) * 0.74] }));
      parts.push(part(sphere(0.09), i % 2 ? 0xff4d6d : 0x4cc9f0, { at: [Math.cos(a) * 0.74, BASE + 0.82, Math.sin(a) * 0.74] }));
    }
    return parts;
  },
  aureola: () => [part(torus(0.6, 0.075), 0xfff2a6, { at: [0, BASE + 0.75, 0], rot: [Math.PI / 2, 0, 0] })],
  bufon: () => [
    part(torus(1.0, 0.1), 0xffd83a, { at: [0, BASE - 0.1, 0], rot: [Math.PI / 2, 0, 0] }),
    part(cone(0.42, 1.5, 12), 0xe5484d, { at: [-0.78, BASE + 0.55, 0], rot: [0, 0, 0.95] }),
    part(cone(0.42, 1.5, 12), 0x3b82f6, { at: [0.78, BASE + 0.55, 0], rot: [0, 0, -0.95] }),
    part(sphere(0.19), GOLD, { at: [-1.45, BASE + 1.1, 0] }),
    part(sphere(0.19), GOLD, { at: [1.45, BASE + 1.1, 0] }),
    part(sphere(0.2), 0x4cc46a, { at: [0, BASE + 0.3, 0.2], scale: [1.4, 0.6, 1.2] }),
  ],
  medalla: () => [
    part(cyl(0.5, 0.5, 0.1, 22), GOLD, { at: [0, BASE + 0.35, 0], rot: [0.0, 0, 0] }),
    part(cyl(0.34, 0.34, 0.13, 22), 0xfff0b0, { at: [0, BASE + 0.35, 0] }),
    part(box(0.34, 0.6, 0.05), RED, { at: [-0.16, BASE + 0.1, 0.1], rot: [0, 0, 0.35] }),
    part(box(0.34, 0.6, 0.05), 0x3b82f6, { at: [0.16, BASE + 0.1, 0.1], rot: [0, 0, -0.35] }),
  ],
};

export const HAT_IDS = Object.keys(BUILDERS);

const geometries = new Map();
// Geometría fusionada de un gorro (con colores por vértice), o null si no existe ('ninguno')
export function hatGeometry(id) {
  if (!Object.hasOwn(BUILDERS, id)) return null;
  if (!geometries.has(id)) {
    const merged = mergeGeometries(BUILDERS[id]());
    merged.computeVertexNormals();
    geometries.set(id, merged);
  }
  return geometries.get(id);
}

// Gorros con brillo propio (los de oro)
const SHINY = new Set(['corona', 'aureola', 'medalla']);

// Malla de un gorro lista para añadir a la escena (ya escalada al tamaño de la bola), o null si es 'ninguno'.
// glow: brillo propio (0–1) para los temas oscuros (theme.visibility.ballGlow)
export function createHatMesh(id, { glow = 0 } = {}) {
  const geometry = hatGeometry(id);
  if (!geometry) return null;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: SHINY.has(id) ? 0.3 : 0.6,
    metalness: SHINY.has(id) ? 0.55 : 0.05,
    emissive: new THREE.Color(0xffffff).multiplyScalar(glow * 0.28 + (SHINY.has(id) ? 0.12 : 0)),
    side: THREE.DoubleSide, // conos y cúpulas abiertas se ven por dentro
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(BALL_RADIUS);
  mesh.userData.hat = id;
  return mesh;
}

export function disposeHats() {
  for (const g of geometries.values()) g.dispose();
  geometries.clear();
}
