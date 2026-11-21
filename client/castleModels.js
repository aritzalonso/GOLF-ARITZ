// Modelos low-poly de la decoración del castillo (prompt 15): torre, estandarte, barril y caja.
// Igual que vegetationModels.js: UNA geometría con colores de vértice por modelo, para dibujar
// muchos con un solo InstancedMesh. El color de cada ejemplar se multiplica por estos colores: lo
// que va en blanco toma el color del ejemplar (la tela del estandarte, por ejemplo).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STONE = 0xc9bfae;
const SLATE = 0x55607a; // pizarra de los tejados
const WOOD = 0x8a5a33;
const DARK_WOOD = 0x5e4026;
const IRON = 0x4a4f57;
const GOLD = 0xe6b84a;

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

// Torre redonda (~5,6 m con escala 1): cuerpo de piedra, almenas, tejado cónico de pizarra con un
// remate dorado y unas saeteras oscuras
export function towerGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(1.1, 1.3, 4, 10).translate(0, 2, 0), STONE)];
  parts.push(paint(new THREE.CylinderGeometry(1.25, 1.2, 0.3, 10).translate(0, 4.15, 0), STONE));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(paint(new THREE.BoxGeometry(0.4, 0.35, 0.25).rotateY(-a).translate(Math.cos(a) * 1.12, 4.47, Math.sin(a) * 1.12), STONE));
  }
  parts.push(paint(new THREE.ConeGeometry(1.05, 1.5, 10).translate(0, 5.05, 0), SLATE));
  parts.push(paint(new THREE.SphereGeometry(0.1, 6, 4).translate(0, 5.85, 0), GOLD));
  for (const [a, y] of [[0.3, 1.6], [2.4, 2.6], [4.4, 1.9]]) {
    parts.push(paint(new THREE.BoxGeometry(0.09, 0.5, 0.12).rotateY(-a).translate(Math.cos(a) * 1.2, y, Math.sin(a) * 1.2), 0x1a1512));
  }
  return merge(parts);
}

// Estandarte: mástil, travesaño y una tela larga con cola de golondrina (blanca: toma el color
// del ejemplar, rojo o azul)
export function bannerGeometry() {
  const cloth = new THREE.Shape();
  cloth.moveTo(-0.3, 0);
  cloth.lineTo(0.3, 0);
  cloth.lineTo(0.3, -1.05);
  cloth.lineTo(0, -0.82);
  cloth.lineTo(-0.3, -1.05);
  cloth.lineTo(-0.3, 0);
  const clothGeometry = new THREE.ExtrudeGeometry(cloth, { depth: 0.02, bevelEnabled: false }).translate(0, 2.35, 0.03);
  return merge([
    paint(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 6).translate(0, 1.3, 0), DARK_WOOD),
    paint(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6).rotateZ(Math.PI / 2).translate(0, 2.35, 0.03), DARK_WOOD),
    paint(new THREE.SphereGeometry(0.06, 6, 4).translate(0, 2.65, 0), GOLD),
    paint(clothGeometry, 0xffffff),
    // Franja dorada abajo de la tela (un poco por delante)
    paint(new THREE.BoxGeometry(0.6, 0.05, 0.01).translate(0, 1.6, 0.06), GOLD),
  ]);
}

// Barril: duelas con panza (Lathe) y dos aros de hierro
export function barrelGeometry() {
  const profile = [];
  for (let i = 0; i <= 6; i++) {
    const y = (i / 6) * 0.8;
    profile.push(new THREE.Vector2(0.26 + Math.sin((i / 6) * Math.PI) * 0.06, y));
  }
  return merge([
    paint(new THREE.LatheGeometry(profile, 10), WOOD),
    paint(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 10).translate(0, 0.8, 0), DARK_WOOD),
    paint(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10, 1, true).translate(0, 0.18, 0), IRON),
    paint(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10, 1, true).translate(0, 0.62, 0), IRON),
  ]);
}

// Caja de madera con un marco más oscuro
export function crateGeometry() {
  const parts = [paint(new THREE.BoxGeometry(0.6, 0.6, 0.6).translate(0, 0.3, 0), 0xa0703f)];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    parts.push(paint(new THREE.BoxGeometry(0.07, 0.62, 0.07).translate(sx * 0.28, 0.3, sz * 0.28), DARK_WOOD));
  }
  for (const y of [0.03, 0.57]) {
    parts.push(paint(new THREE.BoxGeometry(0.62, 0.07, 0.62).translate(0, y, 0), DARK_WOOD));
  }
  return merge(parts);
}

// Prompt 17a, mazmorras. Reja de celda (1,6 m de ancho y 1,8 m de alto, de cara a +Z): barrotes de
// hierro y dos travesaños, dentro de un marco de piedra. Se pone contra un muro, fuera del camino
export function gateGeometry() {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    parts.push(paint(new THREE.CylinderGeometry(0.022, 0.022, 1.7, 5).translate(-0.7 + i * 0.175, 0.9, 0), IRON));
  }
  for (const y of [0.35, 1.5]) parts.push(paint(new THREE.BoxGeometry(1.5, 0.05, 0.05).translate(0, y, 0), IRON));
  parts.push(paint(new THREE.BoxGeometry(0.16, 1.9, 0.2).translate(-0.83, 0.95, 0), STONE));
  parts.push(paint(new THREE.BoxGeometry(0.16, 1.9, 0.2).translate(0.83, 0.95, 0), STONE));
  parts.push(paint(new THREE.BoxGeometry(1.82, 0.18, 0.2).translate(0, 1.9, 0), STONE));
  return merge(parts);
}

// Cadena que cuelga (1 m de largo, de y = 0 hacia ARRIBA; se estira en y con la escala): eslabones
// alternados, con un grillete abajo
export function hangingChainGeometry() {
  const parts = [];
  for (let i = 0; i < 14; i++) {
    const link = new THREE.TorusGeometry(0.03, 0.009, 4, 8).scale(1, 1.5, 1);
    if (i % 2) link.rotateY(Math.PI / 2);
    parts.push(paint(link.translate(0, 0.04 + i * 0.07, 0), IRON));
  }
  parts.push(paint(new THREE.TorusGeometry(0.06, 0.014, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, 0.02, 0), IRON));
  return merge(parts);
}
