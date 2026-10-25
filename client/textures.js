// Texturas generadas por código con canvas (sin archivos ni internet).
// Usan números aleatorios con semilla, así salen siempre iguales.

import * as THREE from 'three';
import { createRandom } from '@shared/course/random.js';

let maxAnisotropy = 1;

// La anisotropía hace que las texturas vistas muy de lado (el césped a lo lejos) no se emborronen
export function setMaxAnisotropy(value) {
  maxAnisotropy = Math.min(8, value);
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, { repeat = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const css = (hex) => `#${new THREE.Color(hex).getHexString()}`;

// Mezcla dos colores hex (t entre 0 y 1) y lo devuelve como texto CSS
function mix(hexA, hexB, t) {
  return `#${new THREE.Color(hexA).lerp(new THREE.Color(hexB), t).getHexString()}`;
}

// Césped: dos franjas de "cortacésped" (claro/oscuro) con un ruido sutil de briznas.
// La textura representa 2 × 2 m del suelo (UV = coordenadas del mundo / 2).
export function grassTexture(theme) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = css(theme.course.grassLight);
  ctx.fillRect(0, 0, size, size / 2);
  ctx.fillStyle = css(theme.course.grassDark);
  ctx.fillRect(0, size / 2, size, size / 2);

  const random = createRandom(11);
  for (let i = 0; i < 2600; i++) {
    const x = random() * size;
    const y = random() * size;
    const light = random() < 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.07)' : 'rgba(0,40,0,0.08)';
    ctx.fillRect(x, y, 1 + random() * 2, 1);
  }
  return toTexture(canvas);
}

// Madera pintada con vetas horizontales sutiles. 1 × 1 m.
export function woodTexture(theme) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = css(theme.course.wall);
  ctx.fillRect(0, 0, size, size);
  const random = createRandom(23);
  // Vetas: líneas onduladas más oscuras y algo más claras
  for (let i = 0; i < 46; i++) {
    const y0 = random() * size;
    const amplitude = 1 + random() * 3;
    const frequency = 0.01 + random() * 0.03;
    ctx.strokeStyle = random() < 0.65 ? mix(theme.course.wall, theme.course.wallGrain, 0.35 + random() * 0.3) : mix(theme.course.wall, 0xffffff, 0.12);
    ctx.globalAlpha = 0.35 + random() * 0.35;
    ctx.lineWidth = 0.7 + random() * 1.6;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = y0 + Math.sin(x * frequency + i) * amplitude;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Separación entre tablas (cada 25 cm)
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = css(theme.course.wallGrain);
  for (let y = 0; y < size; y += size / 4) ctx.fillRect(0, y, size, 2);
  ctx.globalAlpha = 1;
  return toTexture(canvas);
}

// Aspecto de los materiales especiales (hielo, arena…): color base, color de los detalles y
// dibujo. El césped y la madera tienen sus propias texturas (grassTexture y woodTexture).
const SURFACE_LOOKS = {
  piedra: { base: 0x9c9a94, detail: 0x6f6d68, pattern: 'losas' },
  hielo: { base: 0xbfe6fb, detail: 0xffffff, pattern: 'grietas' },
  nieve: { base: 0xf3f7fc, detail: 0xc9d9ee, pattern: 'motas' },
  goma: { base: 0x5a4bb8, detail: 0x8f84e0, pattern: 'puntos' },
  arena: { base: 0xe6cc8a, detail: 0xc9a865, pattern: 'ondas' },
};

// Textura de un material especial. Representa 2 × 2 m (como la del césped)
export function surfaceTexture(material) {
  const look = SURFACE_LOOKS[material] ?? SURFACE_LOOKS.piedra;
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const random = createRandom(material.length * 97 + material.charCodeAt(0));
  ctx.fillStyle = css(look.base);
  ctx.fillRect(0, 0, size, size);
  // Ruido fino común a todos: puntitos más claros y más oscuros
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  ctx.strokeStyle = css(look.detail);
  ctx.fillStyle = css(look.detail);
  if (look.pattern === 'losas') {
    // Losas de 50 cm con juntas, cada una de un tono algo distinto
    const tile = size / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = mix(look.base, look.detail, random() * 0.25);
        ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
      }
    }
  } else if (look.pattern === 'grietas') {
    // Brillos y grietas finas en diagonal
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 26; i++) {
      ctx.lineWidth = 0.6 + random() * 1.2;
      ctx.beginPath();
      let x = random() * size;
      let y = random() * size;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (random() - 0.3) * 40;
        y += (random() - 0.3) * 40;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (look.pattern === 'motas') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 140; i++) {
      ctx.beginPath();
      ctx.arc(random() * size, random() * size, 2 + random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (look.pattern === 'puntos') {
    // Suelo de goma de parque: granitos de colores
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = random() < 0.7 ? css(look.detail) : 'rgba(255,255,255,0.5)';
      ctx.fillRect(random() * size, random() * size, 2, 2);
    }
  } else if (look.pattern === 'ondas') {
    // Ondas de arena
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    for (let y0 = 8; y0 < size; y0 += 18) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const y = y0 + Math.sin((x / size) * Math.PI * 4 + y0) * 3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas);
}

// Flechas del acelerador: chevrones amarillos sobre fondo transparente, apuntando "arriba" de la
// textura (hacia el norte de la placa). El cliente la desplaza para que parezcan avanzar.
export function arrowsTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = 'rgba(40, 40, 40, 0.55)';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const y of [size * 0.3, size * 0.8]) {
    ctx.beginPath();
    ctx.moveTo(size * 0.18, y + size * 0.16);
    ctx.lineTo(size * 0.5, y - size * 0.12);
    ctx.lineTo(size * 0.82, y + size * 0.16);
    ctx.stroke();
  }
  return toTexture(canvas);
}

// Cinta: goma oscura con listones claros a lo ancho. El cliente la desplaza a la velocidad de la cinta
export function beltTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#34383d';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#5a6068';
  for (let y = 0; y < size; y += size / 4) ctx.fillRect(0, y, size, size / 12);
  ctx.fillStyle = 'rgba(255, 210, 63, 0.9)'; // bordes amarillos
  ctx.fillRect(0, 0, size / 16, size);
  ctx.fillRect(size - size / 16, 0, size / 16, size);
  return toTexture(canvas);
}

// Zócalo: capas de tierra con piedrecitas. 1 × 1 m.
export function dirtTexture(theme) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const random = createRandom(37);
  // Estratos horizontales de tonos de tierra
  let y = 0;
  while (y < size) {
    const height = 10 + random() * 26;
    ctx.fillStyle = mix(theme.course.base, theme.course.baseDark, random() * 0.6);
    ctx.fillRect(0, y, size, height + 1);
    y += height;
  }
  // Grumos de tierra
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,230,200,0.07)';
    ctx.fillRect(random() * size, random() * size, 2 + random() * 3, 1 + random() * 2);
  }
  // Piedrecitas redondeadas
  for (let i = 0; i < 38; i++) {
    const x = random() * size;
    const py = random() * size;
    const r = 2 + random() * 6;
    ctx.fillStyle = mix(theme.course.baseStone, 0x000000, random() * 0.25);
    ctx.beginPath();
    ctx.ellipse(x, py, r * 1.3, r, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, py - r * 0.3, r * 0.5, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

// Alfombrilla de salida: goma con puntitos y un borde claro (la textura cubre toda la alfombrilla)
export function matTexture(theme) {
  const { canvas, ctx } = makeCanvas(192, 128);
  ctx.fillStyle = css(theme.course.matBorder);
  ctx.fillRect(0, 0, 192, 128);
  ctx.fillStyle = css(theme.course.mat);
  ctx.fillRect(8, 8, 176, 112);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 16; x < 184; x += 10) {
    for (let y = 16; y < 120; y += 10) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(canvas, { repeat: false });
}

// Mástil a rayas (se repite a lo largo del mástil)
export function poleTexture(theme) {
  const { canvas, ctx } = makeCanvas(8, 64);
  const [a, b] = theme.course.flagPole;
  ctx.fillStyle = css(a);
  ctx.fillRect(0, 0, 8, 32);
  ctx.fillStyle = css(b);
  ctx.fillRect(0, 32, 8, 32);
  return toTexture(canvas);
}

// Banderín con el número del hoyo
export function flagTexture(theme, number) {
  const { canvas, ctx } = makeCanvas(256, 160);
  ctx.fillStyle = css(theme.course.flagCloth);
  ctx.fillRect(0, 0, 256, 160);
  // Ribete junto al mástil
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 14, 160);
  ctx.font = '700 112px Fredoka, system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.strokeText(String(number), 136, 86);
  ctx.fillStyle = css(theme.course.flagNumber);
  ctx.fillText(String(number), 136, 86);
  return toTexture(canvas, { repeat: false });
}
