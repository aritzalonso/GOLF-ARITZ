// Miniaturas de la pantalla de personalización (prompt 25): cómo se ve cada dibujo de la bola y cada estela, en
// pequeño. Se dibujan con canvas 2D (sin WebGL) y se guardan en una caché.

import * as THREE from 'three';
import { skinCanvas } from './ballSkins.js';
import { pointLook } from './trailStyles.js';
import { SHAPE } from '../effects/pointsMaterial.js';

const SIZE = 56;
const cache = new Map();

// Un trozo de la textura como si fuera la bola vista de frente: un círculo con el dibujo y un brillo
export function skinThumbnail(dibujo, colorHex) {
  const key = `skin:${dibujo}:${colorHex}`;
  if (cache.has(key)) return cache.get(key);
  const source = skinCanvas(dibujo, colorHex);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * 2;
  const ctx = canvas.getContext('2d');
  const r = SIZE - 3;
  ctx.save();
  ctx.beginPath();
  ctx.arc(SIZE, SIZE, r, 0, Math.PI * 2);
  ctx.clip();
  // La parte central de la textura (la que mira al frente) un poco ampliada; "medio y medio" se ve por la mitad
  const sw = source.width * 0.5;
  const sx = dibujo === 'mitades' ? source.width * 0.25 : source.width * 0.0;
  ctx.drawImage(source, sx, source.height * 0.1, sw, source.height * 0.8, SIZE - r, SIZE - r, r * 2, r * 2);
  const shade = ctx.createRadialGradient(SIZE - r * 0.35, SIZE - r * 0.4, r * 0.1, SIZE, SIZE, r);
  shade.addColorStop(0, 'rgba(255,255,255,0.45)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, SIZE * 2, SIZE * 2);
  ctx.restore();
  ctx.strokeStyle = '#0f1d2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(SIZE, SIZE, r, 0, Math.PI * 2);
  ctx.stroke();
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

function drawStar(ctx, x, y, r, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + rotation;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

// Una estela: una hilera de puntos con la receta de verdad (trailStyles.js), de izquierda (vieja) a derecha (nueva)
export function trailThumbnail(style, colorHex) {
  const key = `trail:${style}:${colorHex}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE * 2;
  canvas.height = SIZE * 2;
  const ctx = canvas.getContext('2d');
  const base = new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.35);
  const out = { r: 0, g: 0, b: 0, alpha: 0, size: 0, shape: 0, dx: 0, dy: 0, dz: 0 };
  const n = 11;
  if (style === 'ninguna') {
    // Un círculo tachado
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(SIZE, SIZE, SIZE * 0.5, 0, Math.PI * 2);
    ctx.moveTo(SIZE - SIZE * 0.36, SIZE + SIZE * 0.36);
    ctx.lineTo(SIZE + SIZE * 0.36, SIZE - SIZE * 0.36);
    ctx.stroke();
  } else {
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n;
      // La de la izquierda es la más vieja (casi apagada); a la derecha, la bola
      const age = (1 - k) * 0.36;
      pointLook(style, { age, life: 0.5, k, seed: (i * 0.381 + 0.13) % 1, time: 0.4 + i * 0.05, base }, out);
      const x = SIZE * 0.2 + k * SIZE * 1.6;
      const y = SIZE + (Math.sin(i * 0.9) * 0.1 - out.dy * 1.3) * SIZE;
      const r = Math.min(Math.max(out.size * 95, 4), 17);
      ctx.globalAlpha = Math.min(1, out.alpha * 1.25 + 0.25);
      ctx.fillStyle = `rgb(${Math.round(out.r * 255)},${Math.round(out.g * 255)},${Math.round(out.b * 255)})`;
      const kind = Math.floor(out.shape);
      if (kind === SHAPE.STAR) drawStar(ctx, x, y, r * 1.25, 0);
      else if (kind === SHAPE.LEAF) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((out.shape - kind) * Math.PI * 2);
        ctx.scale(1.5, 0.6);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (kind === SHAPE.BUBBLE) {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}
