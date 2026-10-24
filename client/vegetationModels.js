// Modelos low-poly de la decoración, hechos solo con geometrías de Three.js.
// Cada modelo es UNA geometría con colores de vértice (tronco marrón, copa verde…), para
// dibujar muchos ejemplares con un solo InstancedMesh. El color de cada ejemplar (instanceColor)
// se multiplica por estos colores: por eso las partes que cambian de color van en blanco/claro.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '@shared/course/random.js';

const TRUNK = 0x8a5a33;

// Pinta toda una geometría de un color (atributo de color por vértice)
function paint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const color = new THREE.Color(hex);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals(); // todas las piezas deben tener los mismos atributos
  return g;
}

function merge(parts) {
  const geometry = mergeGeometries(parts);
  geometry.computeVertexNormals();
  return geometry;
}

// Mueve un poco cada vértice (con semilla) para que no parezcan formas perfectas
function roughen(geometry, amount, seed) {
  const random = createRandom(seed);
  const position = geometry.attributes.position;
  // Los vértices repetidos (misma posición) se mueven igual, para no abrir grietas
  const moved = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    if (!moved.has(key)) moved.set(key, [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount]);
    const [dx, dy, dz] = moved.get(key);
    position.setXYZ(i, position.getX(i) + dx, position.getY(i) + dy, position.getZ(i) + dz);
  }
  return geometry;
}

// Pino: tronco y tres conos (unos 2,3 m de alto con escala 1)
export function pineGeometry() {
  return merge([
    paint(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6).translate(0, 0.3, 0), TRUNK),
    paint(new THREE.ConeGeometry(0.75, 1.1, 7).translate(0, 1.0, 0), 0xffffff),
    paint(new THREE.ConeGeometry(0.58, 0.95, 7).translate(0, 1.5, 0), 0xffffff),
    paint(new THREE.ConeGeometry(0.4, 0.8, 7).translate(0, 1.95, 0), 0xffffff),
  ]);
}

// Árbol redondo: tronco y copa de bolas facetadas
export function roundTreeGeometry() {
  return merge([
    paint(new THREE.CylinderGeometry(0.09, 0.14, 0.9, 6).translate(0, 0.45, 0), TRUNK),
    paint(roughen(new THREE.IcosahedronGeometry(0.75, 0), 0.12, 1).translate(0, 1.35, 0), 0xffffff),
    paint(roughen(new THREE.IcosahedronGeometry(0.5, 0), 0.1, 2).translate(0.45, 1.15, 0.2), 0xffffff),
    paint(roughen(new THREE.IcosahedronGeometry(0.48, 0), 0.1, 3).translate(-0.35, 1.2, -0.3), 0xffffff),
  ]);
}

// Arbusto: dos o tres bolas aplastadas
export function bushGeometry() {
  return merge([
    paint(roughen(new THREE.IcosahedronGeometry(0.42, 0), 0.08, 4).scale(1, 0.75, 1).translate(0, 0.25, 0), 0xffffff),
    paint(roughen(new THREE.IcosahedronGeometry(0.3, 0), 0.06, 5).scale(1, 0.75, 1).translate(0.32, 0.18, 0.1), 0xffffff),
    paint(roughen(new THREE.IcosahedronGeometry(0.28, 0), 0.06, 6).scale(1, 0.75, 1).translate(-0.28, 0.17, -0.12), 0xffffff),
  ]);
}

// Roca: dodecaedro deformado y algo aplastado
export function rockGeometry() {
  const rock = roughen(new THREE.DodecahedronGeometry(0.5, 0), 0.22, 7).scale(1, 0.62, 0.85);
  return merge([paint(rock, 0xffffff)]);
}

// Flores: unas cabecitas de color a ras de suelo (el color lo pone cada ejemplar)
export function flowerGeometry() {
  const heads = [
    [0, 0.1, 0],
    [0.09, 0.07, 0.05],
    [-0.07, 0.08, 0.07],
    [0.02, 0.06, -0.09],
  ].map(([x, y, z]) => paint(new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.7, 1).translate(x, y * 0.6, z), 0xffffff));
  return merge(heads);
}

// Mata de hierba: unas hojas finas en abanico
export function grassTuftGeometry() {
  const blades = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const lean = 0.07;
    const blade = new THREE.BufferGeometry();
    const height = 0.11 + (i % 3) * 0.035;
    blade.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [-0.025, 0, 0, 0.025, 0, 0, Math.cos(angle) * lean, height, Math.sin(angle) * lean],
        3,
      ),
    );
    blade.rotateY(angle);
    blades.push(paint(blade, 0xffffff));
  }
  return merge(blades);
}
