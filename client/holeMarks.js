// Marcas de medida en el suelo (campo "marcas" de un hoyo, por ejemplo en el laboratorio):
// una línea blanca de lado a lado de la pista y, justo delante, su número ("4 m").
//
// Para gastar pocos draw calls, todas las líneas van en una sola malla y todos los números en
// otra, con los textos dibujados en una única textura (un "atlas": una tira por texto distinto).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE_SIZE } from '@shared/constants.js';

const LINE_WIDTH = 0.05;
const LABEL_SIZE = { width: 0.6, height: 0.24 }; // tamaño del número en el suelo (m)
const LIFT = 0.003; // un pelo por encima del suelo

// marcas: [{ x, y, z, texto }] (la línea va de oeste a este, de lado a lado de la casilla)
export function createHoleMarks(marcas = []) {
  const group = new THREE.Group();
  if (marcas.length === 0) return group;

  // Líneas
  const lines = marcas.map(({ x, y, z }) =>
    new THREE.PlaneGeometry(TILE_SIZE * 0.9, LINE_WIDTH).rotateX(-Math.PI / 2).translate(x, y + LIFT, z),
  );
  const flat = { polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.6 };
  const lineMesh = new THREE.Mesh(mergeGeometries(lines), new THREE.MeshStandardMaterial({ color: 0xffffff, ...flat }));
  lineMesh.receiveShadow = true;
  group.add(lineMesh);

  // Números: atlas con una tira por texto distinto
  const texts = [...new Set(marcas.map((m) => m.texto))];
  const row = 64;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = row * texts.length;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 44px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(30, 60, 30, 0.85)';
  ctx.fillStyle = '#ffffff';
  texts.forEach((text, i) => {
    ctx.strokeText(text, canvas.width / 2, row * i + row / 2);
    ctx.fillText(text, canvas.width / 2, row * i + row / 2);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const labels = marcas.map(({ x, y, z, texto }) => {
    const plane = new THREE.PlaneGeometry(LABEL_SIZE.width, LABEL_SIZE.height);
    // Cada número usa su tira del atlas (v = 1 arriba del lienzo, 0 abajo)
    const i = texts.indexOf(texto);
    const top = 1 - i / texts.length;
    const bottom = 1 - (i + 1) / texts.length;
    const uv = plane.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setY(v, uv.getY(v) > 0.5 ? top : bottom);
    // Tumbado en el suelo, legible mirando hacia el norte, justo antes de la línea
    return plane.rotateX(-Math.PI / 2).translate(x, y + LIFT, z + LABEL_SIZE.height / 2 + 0.05);
  });
  const labelMesh = new THREE.Mesh(
    mergeGeometries(labels),
    new THREE.MeshStandardMaterial({ map: texture, transparent: true, ...flat }),
  );
  labelMesh.receiveShadow = true;
  group.add(labelMesh);
  return group;
}
