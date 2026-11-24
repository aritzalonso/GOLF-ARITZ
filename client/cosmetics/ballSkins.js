// Dibujos de la bola (prompt 25): rayas, lunares, estrellas, cuadros, espiral, carita y medio y medio.
//
// Cada dibujo se pinta con canvas CON EL COLOR REAL del jugador (no multiplicando una textura gris), así las
// estrellas o los lunares pueden ser blancos sobre cualquier color. Se guarda una textura por pareja (dibujo,
// color): como mucho una por bola en juego más la vista previa. Con 'lisa' se usa la de siempre (blanca, que se
// multiplica por el color del material). El dibujo va en la propia malla de la bola, así que GIRA con ella.
//
// La textura de una esfera se envuelve de izquierda a derecha y de polo a polo: cerca de los polos cada píxel
// ocupa menos, así que los dibujos redondos se ensanchan (1 / cos(latitud)) para verse redondos en la bola.

import * as THREE from 'three';
import { ballPatternTexture } from '../ballTextures.js';

const W = 512;
const H = 256;
const cache = new Map(); // 'dibujo:color' → textura
let plainTexture = null;

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Tono para las marcas: blanco sobre colores oscuros y azul noche sobre los claros (el amarillo)
function markColor(colorHex) {
  const c = new THREE.Color(colorHex);
  const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return luminance > 0.62 ? '#2a3550' : '#ffffff';
}

// Segundo color de "medio y medio": el tono opuesto, algo más claro
function otherColor(colorHex) {
  const hsl = {};
  new THREE.Color(colorHex).getHSL(hsl);
  return new THREE.Color().setHSL((hsl.h + 0.5) % 1, Math.min(1, hsl.s + 0.1), Math.min(0.62, hsl.l + 0.05)).getHex();
}

// Elipse (u, v en píxeles) que se ve redonda en la esfera: más ancha cerca de los polos
function blob(ctx, u, v, radius, draw = 'fill') {
  const lat = (v / H - 0.5) * Math.PI;
  const stretch = Math.min(1 / Math.max(Math.cos(lat), 0.01), 6);
  for (const offset of [-W, 0, W]) {
    ctx.save();
    ctx.translate(u + offset, v);
    ctx.scale(stretch, 1);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    if (draw === 'fill') ctx.fill();
    else ctx.stroke();
    ctx.restore();
  }
}

function star(ctx, u, v, outer, inner = outer * 0.45, points = 5) {
  const lat = (v / H - 0.5) * Math.PI;
  const stretch = Math.min(1 / Math.max(Math.cos(lat), 0.01), 6);
  for (const offset of [-W, 0, W]) {
    ctx.save();
    ctx.translate(u + offset, v);
    ctx.scale(stretch, 1);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

const painters = {
  // Franjas verticales de polo a polo
  rayas(ctx, color, marks) {
    ctx.fillStyle = marks;
    const n = 8;
    for (let i = 0; i < n; i++) ctx.fillRect(((i + 0.25) / n) * W, 0, W / n / 2, H);
  },
  // Lunares repartidos en filas desencajadas
  lunares(ctx, color, marks) {
    ctx.fillStyle = marks;
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const v = ((r + 0.5) / rows) * H;
      const lat = (v / H - 0.5) * Math.PI;
      const count = Math.max(3, Math.round(8 * Math.cos(lat)));
      for (let i = 0; i < count; i++) blob(ctx, ((i + (r % 2) * 0.5) / count) * W, v, 11);
    }
  },
  estrellas(ctx, color, marks) {
    ctx.fillStyle = marks;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const v = ((r + 0.55) / (rows + 0.1)) * H;
      const lat = (v / H - 0.5) * Math.PI;
      const count = Math.max(2, Math.round(6 * Math.cos(lat)));
      for (let i = 0; i < count; i++) star(ctx, ((i + (r % 2) * 0.5) / count) * W, v, 17);
    }
  },
  // Tablero: 8 casillas alrededor y 4 de polo a polo
  cuadros(ctx, color, marks) {
    ctx.fillStyle = marks;
    const cols = 8;
    const rows = 4;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2 === 0) ctx.fillRect((c / cols) * W, (r / rows) * H, W / cols, H / rows);
  },
  // Rayas inclinadas: dan la vuelta a la bola como una espiral de polo a polo
  espiral(ctx, color, marks) {
    ctx.fillStyle = marks;
    const turns = 3;
    for (let k = -turns; k < turns + 8; k++) {
      ctx.beginPath();
      const x0 = (k / 8) * W;
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + W / 16, 0);
      ctx.lineTo(x0 + W / 16 + W * 0.5, H);
      ctx.lineTo(x0 + W * 0.5, H);
      ctx.closePath();
      ctx.fill();
    }
  },
  // Una carita a cada lado (así se ve una sea cual sea el lado que mira)
  carita(ctx, color, marks) {
    ctx.fillStyle = marks;
    ctx.strokeStyle = marks;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const u of [W * 0.25, W * 0.75]) {
      blob(ctx, u - 20, H * 0.42, 9);
      blob(ctx, u + 20, H * 0.42, 9);
      ctx.beginPath();
      ctx.arc(u, H * 0.5, 30, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  },
};

// Canvas del dibujo con el color del jugador (también lo usan las miniaturas de la pantalla de personalización)
export function skinCanvas(dibujo, colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const base = hex(colorHex);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  if (dibujo === 'mitades') {
    // Una mitad del color elegido y la otra de su opuesto
    ctx.fillStyle = hex(otherColor(colorHex));
    ctx.fillRect(W * 0.5, 0, W * 0.5, H);
  } else {
    painters[dibujo]?.(ctx, base, markColor(colorHex));
  }
  return canvas;
}

function paint(dibujo, colorHex) {
  const canvas = skinCanvas(dibujo, colorHex);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Pone en `mesh` (una bola de golf) el color y el dibujo. Con 'lisa': la textura de siempre y el color en el material;
// con otro dibujo: la textura ya lleva el color y el material queda blanco
export function applyBallLook(mesh, { color, dibujo = 'lisa' }) {
  const { material } = mesh;
  mesh.userData.look = `${dibujo}:${color}`;
  if (dibujo === 'lisa' || !painters[dibujo] && dibujo !== 'mitades') {
    plainTexture ??= ballPatternTexture();
    material.map = plainTexture;
    material.color.setHex(color);
  } else {
    const key = `${dibujo}:${color}`;
    if (!cache.has(key)) cache.set(key, paint(dibujo, color));
    material.map = cache.get(key);
    material.color.setHex(0xffffff);
  }
  material.needsUpdate = true;
  mesh.userData.color = color;
}

// Color con el que "brilla" la bola en los temas oscuros (halo y emisivo): siempre el del jugador
export const lookKey = (look) => `${look.dibujo ?? 'lisa'}:${look.color}`;

export function disposeBallSkins() {
  for (const texture of cache.values()) texture.dispose();
  cache.clear();
}
