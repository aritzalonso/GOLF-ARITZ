// Tierra (2 × 2 m, prompt 18b): camino de tierra apisonada con manchas, rodadas suaves y piedrecitas
// (aspecto de suelo 'tierra', los senderos de los campos de trigo), y tierra de labranza en surcos
// (debajo del trigo, la zona-fuera de los trigales).

import { surfaceMaps, css, gray, softBlob } from './textureKit.js';

const BASE = 0xb08a5c;
const DARK = 0x8a6842;
const LIGHT = 0xcaa676;
const PEBBLE = [0xd8cbb4, 0x9c9184, 0xbfb29c];

export const dirtMaps = () =>
  surfaceMaps('dirt', 71, (s) => {
    const { c, h, random } = s;
    c.fillStyle = css(BASE);
    c.fillRect(0, 0, 256, 256);
    h.fillStyle = gray(128);
    h.fillRect(0, 0, 256, 256);
    // Manchas claras y oscuras (tierra más seca o más húmeda)
    for (let i = 0; i < 30; i++) softBlob(s, random() * 256, random() * 256, 16 + random() * 34, random() < 0.5 ? 'rgba(212,178,128,0.28)' : 'rgba(120,88,52,0.25)');
    // Dos rodadas suaves a lo largo (hundidas y un poco más oscuras), que repiten sin costura
    for (const x0 of [70, 186]) {
      for (let y = 0; y < 256; y += 2) {
        const x = x0 + Math.sin((y / 256) * Math.PI * 2) * 4;
        c.fillStyle = 'rgba(110,80,48,0.08)';
        c.fillRect(x - 9, y, 18, 2);
        h.fillStyle = gray(96, 0.25);
        h.fillRect(x - 8, y, 16, 2);
      }
    }
    // Grumos y piedrecitas (salientes)
    for (let i = 0; i < 260; i++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = 0.8 + random() * (random() < 0.12 ? 3.2 : 1.4);
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        c.fillStyle = css(r > 2.2 ? PEBBLE[Math.floor(random() * PEBBLE.length)] : random() < 0.5 ? DARK : LIGHT);
        c.beginPath();
        c.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        c.fill();
        h.fillStyle = gray(r > 2.2 ? 230 : 170);
        h.beginPath();
        h.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        h.fill();
      }
    }
  }, { strength: 1.4 });

// Tierra de labranza (2 × 2 m): surcos suaves y algo ondulados, con terrones (con surcos rectos y
// marcados parecía un suelo de tablones)
export const furrowMaps = () =>
  surfaceMaps('furrow', 83, (s) => {
    const { c, h, random } = s;
    c.fillStyle = css(0x7a5a38);
    c.fillRect(0, 0, 256, 256);
    h.fillStyle = gray(128);
    h.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 36; i++) softBlob(s, random() * 256, random() * 256, 14 + random() * 26, random() < 0.5 ? 'rgba(60,40,22,0.3)' : 'rgba(150,115,72,0.25)');
    // Surcos: bandas onduladas (ciclos enteros: repiten sin costura), claras y altas en la cresta
    for (let x0 = 0; x0 < 256; x0 += 21.33) {
      for (let y = 0; y < 256; y += 2) {
        const x = x0 + Math.sin((y / 256) * Math.PI * 4 + x0) * 2.5;
        c.fillStyle = 'rgba(150,112,70,0.22)';
        c.fillRect(x, y, 8, 2);
        h.fillStyle = gray(175, 0.5);
        h.fillRect(x, y, 8, 2);
      }
    }
    // Terrones
    for (let i = 0; i < 320; i++) {
      const x = random() * 256;
      const y = random() * 256;
      const r = 1 + random() * 2.2;
      c.fillStyle = random() < 0.5 ? 'rgba(95,68,40,0.9)' : 'rgba(140,104,66,0.9)';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      h.fillStyle = gray(210);
      h.beginPath();
      h.arc(x, y, r, 0, Math.PI * 2);
      h.fill();
    }
  }, { strength: 1.4 });
