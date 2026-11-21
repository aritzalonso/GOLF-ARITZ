// Modelos low-poly de la decoración del Valle de los Molinos (prompt 18a): oveja, vaca, tramo de
// valla, molino de fondo (cuerpo y aspas por separado: las aspas giran) y una mata de trigo.
// Igual que vegetationModels.js y castleModels.js: UNA geometría con colores de vértice por modelo,
// para dibujar muchos con un solo InstancedMesh. Lo que va en blanco toma el color del ejemplar.
// Solo se ven: no tienen física y la cámara no choca con ellos.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WOOL = 0xf4f1e8;
const DARK = 0x2e2a28; // cara y patas de la oveja, morro de la vaca
const PINK = 0xe8a3a0;
const HORN = 0xe9dcc0;
const WOOD = 0x9a6a3c;
const PLASTER = 0xf3ead8; // paredes encaladas del molino
const ROOF = 0xb5473a;
const SAIL = 0xf7f0de;
const WHEAT = 0xe3c15a;
const STALK = 0xb9a24a;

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

// Cuatro patas finas en las esquinas de un cuerpo de ancho w y largo l
const legs = (w, l, height, thick, hex) =>
  [-1, 1].flatMap((sx) => [-1, 1].map((sz) => paint(new THREE.BoxGeometry(thick, height, thick).translate((sx * w) / 2.6, height / 2, (sz * l) / 2.8), hex)));

// Oveja (~0,7 m de largo): cuerpo de lana (una bola achatada), cabeza oscura y patas negras.
// Mira hacia +X
export function sheepGeometry() {
  const parts = [paint(new THREE.IcosahedronGeometry(0.32, 1).scale(1.25, 0.95, 0.95).translate(0, 0.5, 0), WOOL)];
  parts.push(paint(new THREE.BoxGeometry(0.2, 0.2, 0.17).translate(0.44, 0.62, 0), DARK));
  parts.push(paint(new THREE.BoxGeometry(0.06, 0.05, 0.22).translate(0.4, 0.7, 0), DARK)); // orejas
  parts.push(...legs(0.5, 0.36, 0.3, 0.07, DARK).map((g) => g.rotateY(Math.PI / 2)));
  return merge(parts);
}

// Vaca (~1,4 m de largo): cuerpo blanco (el color del ejemplar pone las manchas: blanco, marrón o
// negro), morro rosa, cuernos y patas. Mira hacia +X
export function cowGeometry() {
  const parts = [paint(new THREE.BoxGeometry(1.1, 0.55, 0.55).translate(0, 0.85, 0), 0xffffff)];
  parts.push(paint(new THREE.BoxGeometry(0.34, 0.34, 0.36).translate(0.68, 1.0, 0), 0xffffff));
  parts.push(paint(new THREE.BoxGeometry(0.12, 0.18, 0.3).translate(0.88, 0.92, 0), PINK));
  for (const s of [-1, 1]) parts.push(paint(new THREE.ConeGeometry(0.035, 0.16, 5).rotateX((s * Math.PI) / 2.6).translate(0.66, 1.22, s * 0.16), HORN));
  for (const [x, z, sx, sz] of [[0.1, 0.28, 0.4, 0.02], [-0.25, -0.28, 0.35, 0.02]]) parts.push(paint(new THREE.BoxGeometry(sx, 0.3, sz).translate(x, 0.9, z), DARK)); // manchas
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.11, 0.6, 0.11).translate(sx * 0.4, 0.3, sz * 0.18), 0xffffff));
  parts.push(paint(new THREE.BoxGeometry(0.04, 0.5, 0.04).rotateZ(0.3).translate(-0.62, 0.78, 0), 0xffffff)); // cola
  return merge(parts);
}

// Tramo de valla de 2 m (a lo largo de X): dos postes y dos travesaños
export function fenceGeometry() {
  const parts = [];
  for (const x of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.1, 0.75, 0.1).translate(x * 0.95, 0.37, 0), WOOD));
  for (const y of [0.28, 0.58]) parts.push(paint(new THREE.BoxGeometry(2, 0.09, 0.05).translate(0, y, 0), WOOD));
  return merge(parts);
}

// Molino de fondo (~7 m): torre encalada, tejado cónico y el eje. Las aspas van aparte
// (windmillSailsGeometry), centradas en WINDMILL_HUB, para que giren
export const WINDMILL_HUB = new THREE.Vector3(0, 5.6, 1.15);
export function windmillGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.85, 1.2, 5.4, 8).translate(0, 2.7, 0), PLASTER)];
  parts.push(paint(new THREE.ConeGeometry(1.05, 1.6, 8).translate(0, 6.2, 0), ROOF));
  parts.push(paint(new THREE.BoxGeometry(0.4, 0.7, 0.05).translate(0, 0.35, 1.18), WOOD)); // puerta
  for (const [y, a] of [[2.6, 0.5], [4.2, -0.4]]) parts.push(paint(new THREE.BoxGeometry(0.25, 0.35, 0.05).rotateY(a).translate(Math.sin(a) * 1.0, y, Math.cos(a) * 1.0), 0x5a7fa0));
  parts.push(paint(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6).rotateX(Math.PI / 2).translate(0, WINDMILL_HUB.y, WINDMILL_HUB.z - 0.25), DARK));
  return merge(parts);
}
// Aspas (4, de 2,6 m), en el plano X-Y y centradas en el origen: giran alrededor de Z
export function windmillSailsGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8).rotateX(Math.PI / 2), DARK)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sail = new THREE.BoxGeometry(0.5, 2.3, 0.03).translate(0.18, 1.45, 0);
    const spar = new THREE.BoxGeometry(0.06, 2.6, 0.06).translate(0, 1.3, 0.03);
    parts.push(paint(sail.rotateZ(a), SAIL), paint(spar.rotateZ(a), WOOD));
  }
  return merge(parts);
}

// Mata de trigo (~0,6 m): unos tallos con su espiga, un poco inclinados
export function wheatGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.cos(a) * 0.06;
    const z = Math.sin(a) * 0.06;
    const tilt = 0.12 * (i % 2 ? 1 : -1);
    parts.push(paint(new THREE.CylinderGeometry(0.008, 0.012, 0.5, 3).translate(0, 0.25, 0).rotateZ(tilt).translate(x, 0, z), STALK));
    parts.push(paint(new THREE.CylinderGeometry(0.025, 0.018, 0.14, 4).translate(0, 0.56, 0).rotateZ(tilt).translate(x, 0, z), WHEAT));
  }
  return merge(parts);
}
