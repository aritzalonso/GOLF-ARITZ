// Texturas generadas por código con canvas (sin archivos ni internet).
// Las SUPERFICIES con relieve (césped, arena, hielo, nieve, goma, piedra, madera y roca) están en
// client/textures/: cada una dibuja color + altura y sale con mapa de normales (ver textureKit.js).
// Aquí quedan las texturas pequeñas (flechas, cinta, zócalo, alfombrilla, mástil y bandera) y las
// funciones por las que el resto del cliente pide las superficies.
// Usan números aleatorios con semilla, así salen siempre iguales.

import { createRandom } from '@shared/course/random.js';
import { makeCanvas, toTexture, css, mix } from './textures/textureKit.js';
import { grassMaps } from './textures/grass.js';
import { sandMaps } from './textures/sand.js';
import { iceMaps } from './textures/ice.js';
import { snowMaps } from './textures/snow.js';
import { rubberMaps } from './textures/rubber.js';
import { stoneMaps } from './textures/stone.js';
import { woodMaps, floorPlankMaps } from './textures/wood.js';
import { sillarMaps } from './textures/sillar.js';
import { cobbleMaps } from './textures/cobble.js';
import { carpetMaps } from './textures/carpet.js';
import { dirtMaps, furrowMaps } from './textures/dirt.js';

export { setMaxAnisotropy, setTextureSize, getTextureSize, textureStats } from './textures/textureKit.js';
export { grassMaps, woodMaps, sillarMaps };
export { createRockMaterial } from './textures/rockMaterial.js';

// Superficie (color + relieve) de un aspecto del suelo o de una pared: 'hielo', 'arena', 'goma',
// 'nieve', 'piedra' o 'losas', y del prompt 15 'adoquines', 'tablones' y 'alfombra'. Lo desconocido
// se dibuja como losas de piedra. Devuelve { map, normalMap }
const SURFACE_MAPS = {
  piedra: stoneMaps,
  losas: stoneMaps,
  hielo: iceMaps,
  nieve: snowMaps,
  goma: rubberMaps,
  arena: sandMaps,
  adoquines: cobbleMaps,
  tablones: floorPlankMaps,
  madera: floorPlankMaps,
  alfombra: carpetMaps,
  tierra: dirtMaps, // prompt 18b: senderos de los campos de trigo
};
export { furrowMaps };
export const surfaceMaps = (look, theme) => (SURFACE_MAPS[look] ?? stoneMaps)(theme);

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

// Corriente de río (prompt 22a, cinta con aspecto 'corriente'): agua turquesa con vetas de espuma a lo
// largo (en la dirección en que corre: v) y ondas atravesadas. Repetible: la desplaza obstacleEffects.js.
export function currentTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const random = createRandom(22);
  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, '#1f9fb0');
  g.addColorStop(0.5, '#38c6cf');
  g.addColorStop(1, '#1f9fb0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Ondas: arcos claros atravesados que se repiten (envolviendo el borde de arriba y de abajo)
  ctx.strokeStyle = 'rgba(210, 250, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const y = random() * size;
    const x = random() * size;
    for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x, y + dy, 14 + random() * 10, 4, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Vetas de espuma a lo largo de la corriente
  for (let i = 0; i < 26; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 10 + random() * 28;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + random() * 0.4})`;
    for (const dy of [-size, 0, size]) ctx.fillRect(x, y + dy, 1.5 + random() * 1.5, length);
  }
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
