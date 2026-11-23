// Modelos low-poly de la decoración del torneo (prompt 23a): tienda, puesto, banderines, escudo, lanza clavada
// y gradas de madera. Igual que castleModels.js: UNA geometría con colores de vértice por modelo, para dibujar
// muchos con un solo InstancedMesh. Lo que va en blanco toma el color del ejemplar (la lona de la tienda).
// Solo se ven: no tienen física y la cámara no choca.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WOOD = 0x8a5a33;
const DARK_WOOD = 0x5e4026;
const PLANK = 0xb98a55;
const IRON = 0x6a7078;
const GOLD = 0xe6b84a;
const FESTIVE = [0xc0392b, 0xf2c230, 0x2f6fb0, 0x3f9b4a];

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

// Tienda de campaña (~3 m): paredes bajas de lona, tejado en pirámide, mástil y banderín
export function tentGeometry() {
  return mergeGeometries([
    paint(new THREE.BoxGeometry(2.2, 1.0, 2.2).translate(0, 0.5, 0), 0xffffff),
    paint(new THREE.ConeGeometry(1.75, 1.2, 4).rotateY(Math.PI / 4).translate(0, 1.6, 0), 0xffffff),
    paint(new THREE.BoxGeometry(0.7, 0.8, 0.05).translate(0, 0.4, 1.11), DARK_WOOD), // la entrada
    paint(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5).translate(0, 2.7, 0), WOOD),
    paint(new THREE.BoxGeometry(0.5, 0.28, 0.02).translate(0.27, 3.0, 0), GOLD),
  ]);
}

// Puesto del mercado: mesa con frutas y un toldo a rayas inclinado sobre dos postes
export function stallGeometry() {
  const parts = [
    paint(new THREE.BoxGeometry(1.8, 0.7, 0.7).translate(0, 0.35, 0), PLANK),
    paint(new THREE.BoxGeometry(0.1, 2.0, 0.1).translate(-0.85, 1.0, -0.4), DARK_WOOD),
    paint(new THREE.BoxGeometry(0.1, 2.0, 0.1).translate(0.85, 1.0, -0.4), DARK_WOOD),
    paint(new THREE.BoxGeometry(2.1, 0.06, 1.2).rotateX(0.25).translate(0, 2.0, -0.15), 0xffffff), // toldo
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(paint(new THREE.SphereGeometry(0.1, 5, 4).translate(-0.6 + i * 0.4, 0.78, 0), FESTIVE[i % FESTIVE.length]));
  }
  return mergeGeometries(parts);
}

// Cuerda de banderines entre dos mástiles de 4 m: ocho triángulos de colores que ondean (client/holeDecor.js
// les mueve la punta con el tiempo, según el atributo `wave`)
export function buntingGeometry() {
  const parts = [
    paint(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 5).translate(-2, 1.3, 0), WOOD),
    paint(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 5).translate(2, 1.3, 0), WOOD),
  ];
  for (let i = 0; i < 8; i++) {
    const x = -1.75 + i * 0.5;
    const y = 2.5; // cuelgan de la cuerda
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, y, 0, 0.17, y, 0, 0, y - 0.4, 0], 3));
    triangle.computeVertexNormals();
    // `wave`: 0 en la cuerda y 1 en la punta, para que solo la punta ondee
    triangle.setAttribute('wave', new THREE.Float32BufferAttribute([0, 0, 1], 1));
    parts.push(paint(triangle, FESTIVE[i % FESTIVE.length]));
  }
  parts.push(paint(new THREE.BoxGeometry(3.9, 0.025, 0.025).translate(0, 2.52, 0), 0x8a7a5a));
  // Todas las partes llevan `wave` (los postes y la cuerda, 0)
  for (const part of parts) {
    if (!part.attributes.wave) part.setAttribute('wave', new THREE.Float32BufferAttribute(new Float32Array(part.attributes.position.count), 1));
  }
  return mergeGeometries(parts);
}

// Escudo de armas sobre un soporte de madera (blanco: toma el color del ejemplar), con una cruz dorada
export function shieldGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.3, 0.35);
  shape.lineTo(0.3, 0.35);
  shape.lineTo(0.3, 0);
  shape.lineTo(0, -0.38);
  shape.lineTo(-0.3, 0);
  shape.closePath();
  const face = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }).translate(0, 1.0, 0);
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 5).translate(0, 0.37, 0), DARK_WOOD),
    paint(new THREE.BoxGeometry(0.5, 0.05, 0.3).translate(0, 0.03, 0), DARK_WOOD),
    paint(face, 0xffffff),
    paint(new THREE.BoxGeometry(0.1, 0.55, 0.02).translate(0, 1.0, 0.07), GOLD),
    paint(new THREE.BoxGeometry(0.4, 0.1, 0.02).translate(0, 1.08, 0.07), GOLD),
  ]);
}

// Lanza clavada en el suelo, un poco inclinada, con la punta de hierro y un banderín
export function plantedLanceGeometry() {
  const lance = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.035, 0.05, 2.6, 6).translate(0, 1.3, 0), DARK_WOOD),
    paint(new THREE.ConeGeometry(0.06, 0.32, 6).translate(0, 2.76, 0), IRON),
    paint(new THREE.BoxGeometry(0.42, 0.2, 0.015).translate(0.22, 2.4, 0), 0xffffff),
  ]);
  lance.rotateZ(0.08);
  return lance;
}

// Gradas de madera (6 m de largo, 3 filas de 0,45 m, 0,8 m de fondo), con las filas subiendo hacia -z (hacia
// el norte con rot 0) y una barandilla. Escalable con `escala`. Los espectadores
// (client/crowd.js) se sientan en las filas.
export const BLEACHER = { length: 6, rows: 3, rise: 0.45, depth: 0.8 };
export function bleachersGeometry() {
  const { length, rows, rise, depth } = BLEACHER;
  const parts = [];
  for (let r = 0; r < rows; r++) {
    const top = rise * (r + 1);
    parts.push(paint(new THREE.BoxGeometry(length, top, depth).translate(0, top / 2, -depth * r - depth / 2), r % 2 ? PLANK : WOOD)); // bloque de la fila
    parts.push(paint(new THREE.BoxGeometry(length + 0.1, 0.06, depth + 0.02).translate(0, top + 0.03, -depth * r - depth / 2), 0xd2a06a)); // tablón del asiento
  }
  // Barandilla delante y dos postes bajos con una bola dorada (sin toldo: desde arriba taparía al público)
  parts.push(paint(new THREE.BoxGeometry(length, 0.08, 0.06).translate(0, 0.9, depth * 0.1), DARK_WOOD));
  for (const x of [-length / 2 + 0.1, length / 2 - 0.1]) {
    parts.push(paint(new THREE.BoxGeometry(0.08, 0.9, 0.08).translate(x, 0.45, depth * 0.1), DARK_WOOD));
    parts.push(paint(new THREE.SphereGeometry(0.09, 6, 4).translate(x, 0.95, depth * 0.1), GOLD));
  }
  return mergeGeometries(parts);
}

// Figura del público (~1 m sentada): cuerpo y cabeza (los brazos van aparte, para poder levantarlos)
export function spectatorBodyGeometry() {
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 6).translate(0, 0.25, 0), 0xffffff), // cuerpo: color del ejemplar
    paint(new THREE.SphereGeometry(0.15, 7, 5).translate(0, 0.65, 0), 0xf0c8a0),
    paint(new THREE.ConeGeometry(0.16, 0.14, 6).translate(0, 0.82, 0), 0xffffff), // gorro: color del ejemplar
  ]);
}
// Un brazo (se coloca en el hombro; cuelga hacia abajo)
export function spectatorArmGeometry() {
  return paint(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 5).translate(0, -0.17, 0), 0xffffff);
}
