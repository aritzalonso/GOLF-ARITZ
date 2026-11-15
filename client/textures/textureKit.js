// Herramientas comunes de las texturas generadas con canvas (sin archivos ni internet).
//
// Cada superficie (césped, arena, madera…) se dibuja en DOS canvas a la vez: el de color y el de
// ALTURA (gris: claro = alto, oscuro = hundido). El mapa de normales sale de la altura, así color y
// relieve coinciden siempre y la luz hace resaltar briznas, juntas, clavos o grietas.
//
// - Los dibujos se piensan en un lienzo de 256 × 256 y se escalan al tamaño de la calidad elegida
//   (256 / 512 / 1024): a más calidad, el mismo dibujo con más nitidez.
// - Son REPETIBLES: lo que sale por un borde entra por el otro (`wrap`), sin costuras.
// - Se generan UNA sola vez (caché) y se comparten entre materiales y entre hoyos. Si cambia la
//   calidad, se redibujan en el mismo objeto Texture: los materiales ni se enteran.
// Usan números aleatorios con semilla, así salen siempre iguales.

import * as THREE from 'three';
import { createRandom } from '@shared/course/random.js';

export const REF = 256; // tamaño de referencia de los dibujos

let maxAnisotropy = 1;
let textureSize = 512;
const cache = new Map(); // clave → { key, seed, draw, strength, map, normalMap }

// Para el panel F1: cuántas superficies hay generadas y cuánto ha costado (ms)
export const textureStats = { surfaces: 0, ms: 0, detail: [] };

// La anisotropía hace que las texturas vistas muy de lado (el césped a lo lejos) no se emborronen
export function setMaxAnisotropy(value) {
  maxAnisotropy = Math.min(8, value);
}

export const getTextureSize = () => textureSize;

// Cambia el tamaño de las texturas (calidad). Redibuja las que ya existen, en el mismo objeto
export function setTextureSize(size) {
  if (size === textureSize) return;
  textureSize = size;
  for (const entry of cache.values()) render(entry);
}

// readback: se van a leer sus pixeles (getImageData). Se le dice al navegador para que lo dibuje en la
// CPU: en un canvas acelerado por la tarjeta gráfica, cada lectura obliga a esperar a la GPU
export function makeCanvas(width, height = width, { readback = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d', readback ? { willReadFrequently: true } : undefined) };
}

export function toTexture(canvas, { repeat = true, normal = false } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  // Un mapa de normales guarda direcciones, no colores: no se convierte de espacio de color
  texture.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export const css = (hex) => `#${new THREE.Color(hex).getHexString()}`;

// Mezcla dos colores hex (t entre 0 y 1) y lo devuelve como texto CSS
export function mix(hexA, hexB, t) {
  return `#${new THREE.Color(hexA).lerp(new THREE.Color(hexB), t).getHexString()}`;
}

// Gris para el canvas de altura (0 = hundido, 255 = alto)
export const gray = (v, alpha = 1) => `rgba(${Math.round(v)},${Math.round(v)},${Math.round(v)},${alpha})`;

// Superficie lista para dibujar: coordenadas de 0 a 256 en los dos canvas
function newSurface(size, seed) {
  const k = size / REF;
  const color = makeCanvas(size);
  const height = makeCanvas(size, size, { readback: true }); // de él sale el mapa de normales
  color.ctx.scale(k, k);
  height.ctx.scale(k, k);
  height.ctx.fillStyle = gray(128);
  height.ctx.fillRect(0, 0, REF, REF);
  return {
    size,
    colorCanvas: color.canvas,
    heightCanvas: height.canvas,
    c: color.ctx,
    h: height.ctx,
    random: createRandom(seed),
    // Llama a draw(x, y) en la posición y en las copias necesarias para que algo que se sale por un
    // borde (radio r) entre por el contrario
    wrap(x, y, r, draw) {
      const xs = [0];
      if (x - r < 0) xs.push(REF);
      if (x + r > REF) xs.push(-REF);
      const ys = [0];
      if (y - r < 0) ys.push(REF);
      if (y + r > REF) ys.push(-REF);
      for (const ox of xs) for (const oy of ys) draw(x + ox, y + oy);
    },
  };
}

// El mismo color con opacidad 0. Un degradado que acaba en "negro transparente" (rgba(0,0,0,0))
// se oscurece por el camino (el canvas interpola hacia el negro): los halos salen grises
function fade(style) {
  if (style.startsWith('rgba(')) return style.replace(/,\s*[\d.]+\)$/, ',0)');
  if (style.startsWith('#') && style.length === 9) return `${style.slice(0, 7)}00`; // #rrggbbaa
  return style;
}

// Mancha suave (degradado radial) repetible: del color a transparente. heightStyle: lo mismo en el
// canvas de altura (un gris con alfa), si se le da
export function softBlob(s, x, y, r, colorStyle, heightStyle = null) {
  s.wrap(x, y, r, (px, py) => {
    for (const [ctx, style] of [[s.c, colorStyle], [s.h, heightStyle]]) {
      if (!style) continue;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, style);
      g.addColorStop(1, fade(style));
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  });
}

// Línea de (x, y) con un ángulo y largo, en el contexto dado
export function stroke(ctx, x, y, angle, length, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
  ctx.stroke();
}

// Mapa de normales a partir del canvas de altura (Sobel con envoltura: sin costuras al repetirse).
// `strength`: cuánto relieve (la pendiente se mide por texel, así que se ajusta con el tamaño para
// que se vea igual a cualquier resolución)
export function normalFromHeight(heightCanvas, strength) {
  const n = heightCanvas.width;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, n, n).data;
  const height = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) height[i] = src[i * 4] / 255;

  const out = makeCanvas(n);
  const image = out.ctx.createImageData(n, n);
  const data = image.data;
  const scale = strength * (n / REF);
  for (let y = 0; y < n; y++) {
    const up = ((y - 1 + n) % n) * n;
    const row = y * n;
    const down = ((y + 1) % n) * n;
    for (let x = 0; x < n; x++) {
      const left = (x - 1 + n) % n;
      const right = (x + 1) % n;
      // Convención de Three.js (OpenGL): +X a la derecha, +Y hacia arriba de la imagen
      const nx = -(height[row + right] - height[row + left]) * scale;
      const ny = (height[down + x] - height[up + x]) * scale;
      const inverse = 1 / Math.hypot(nx, ny, 1);
      const i = (row + x) * 4;
      data[i] = (nx * inverse * 0.5 + 0.5) * 255;
      data[i + 1] = (ny * inverse * 0.5 + 0.5) * 255;
      data[i + 2] = (inverse * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  out.ctx.putImageData(image, 0, 0);
  return out.canvas;
}

function render(entry) {
  const start = performance.now();
  const surface = newSurface(textureSize, entry.seed);
  entry.draw(surface);
  const drawn = performance.now();
  const normalCanvas = normalFromHeight(surface.heightCanvas, entry.strength);
  // Cuánto ha costado cada fase de cada superficie (golf.texturas.detalle en desarrollo)
  textureStats.detail.push({ key: entry.key, size: textureSize, drawMs: Math.round(drawn - start), normalMs: Math.round(performance.now() - drawn) });
  if (!entry.map) {
    entry.map = toTexture(surface.colorCanvas);
    entry.normalMap = toTexture(normalCanvas, { normal: true });
  } else {
    // Mismo objeto, otra imagen: los materiales que lo usan siguen valiendo
    for (const [texture, canvas] of [[entry.map, surface.colorCanvas], [entry.normalMap, normalCanvas]]) {
      texture.image = canvas;
      texture.dispose(); // libera la copia de la tarjeta gráfica (tamaño antiguo)
      texture.needsUpdate = true;
    }
  }
  textureStats.ms += performance.now() - start;
}

// Superficie con color y relieve, de la caché (se genera la primera vez que se pide).
// key: nombre único (incluye el tema si depende de sus colores); draw(s) dibuja con s.c (color),
// s.h (altura), s.random y s.wrap. Devuelve { map, normalMap }
export function surfaceMaps(key, seed, draw, { strength = 2 } = {}) {
  let entry = cache.get(key);
  if (!entry) {
    entry = { key, seed, draw, strength, map: null, normalMap: null };
    cache.set(key, entry);
    textureStats.surfaces = cache.size;
    render(entry);
  }
  return { map: entry.map, normalMap: entry.normalMap };
}

// Libera todas las superficies de la caché (para pruebas o si se quisiera empezar de cero)
export function clearTextureCache() {
  for (const entry of cache.values()) {
    entry.map.dispose();
    entry.normalMap.dispose();
  }
  cache.clear();
  textureStats.surfaces = 0;
}
