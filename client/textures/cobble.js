// Adoquines (2 × 2 m, prompt 15): piedras redondeadas de ~20 cm en filas algo desordenadas, con
// juntas de tierra hundidas, cada piedra de un tono y abombada (mucho relieve, que la luz resalte),
// y alguna hierbita entre las juntas. Colores del tema: theme.stone.

import { surfaceMaps, css, mix, gray } from './textureKit.js';

const ROWS = 10; // 20 cm por fila en una textura de 2 m
const ROW = 256 / ROWS;
const TAU = Math.PI * 2;

export const cobbleMaps = (theme) =>
  surfaceMaps(
    `cobble:${theme.name}`,
    61,
    (s) => {
      const { c, h, random, wrap } = s;
      const { light, dark, mortar, moss } = theme.stone;
      // Juntas de tierra, no muy oscuras: si contrastan mucho, de lejos los adoquines parecen lunares
      c.fillStyle = css(mix(mix(mortar, 0x4a3b2a, 0.35), light, 0.3));
      c.fillRect(0, 0, 256, 256);
      h.fillStyle = gray(30);
      h.fillRect(0, 0, 256, 256);

      for (let row = 0; row < ROWS; row++) {
        const count = 9 + Math.floor(random() * 3);
        const shift = random() * (256 / count);
        for (let k = 0; k < count; k++) {
          const w = 256 / count;
          const x = shift + k * w + (random() - 0.5) * 3;
          const y = row * ROW + ROW / 2 + (random() - 0.5) * 2.5;
          const rx = w / 2 - 0.6 - random() * 0.8;
          const ry = ROW / 2 - 0.6 - random() * 0.8;
          const tone = mix(light, random() < 0.6 ? dark : 0xffffff, random() * 0.4);
          // Contorno irregular: 7 puntos alrededor con el radio algo cambiado, unidos con curvas
          const corners = Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * TAU + random() * 0.4;
            const k = 0.82 + random() * 0.18;
            return [Math.cos(a) * rx * k, Math.sin(a) * ry * k];
          });
          const outline = (ctx, px, py) => {
            ctx.beginPath();
            const mid = (i) => {
              const [ax, ay] = corners[i % 7];
              const [bx, by] = corners[(i + 1) % 7];
              return [px + (ax + bx) / 2, py + (ay + by) / 2];
            };
            ctx.moveTo(...mid(6));
            for (let i = 0; i < 7; i++) ctx.quadraticCurveTo(px + corners[i][0], py + corners[i][1], ...mid(i));
            ctx.closePath();
          };
          wrap(x, y, Math.max(rx, ry) + 2, (px, py) => {
            c.fillStyle = css(tone);
            outline(c, px, py);
            c.fill();
            // Un poco más claro arriba (se lee redondeado aun sin luz), sin brillo de "botón"
            const shade = c.createLinearGradient(px, py - ry, px, py + ry);
            shade.addColorStop(0, 'rgba(255,255,255,0.10)');
            shade.addColorStop(1, 'rgba(0,0,0,0.12)');
            c.fillStyle = shade;
            c.fill();
            // Relieve: cúpula suave (degradado del centro al borde), sin escalones
            const dome = h.createRadialGradient(px, py, 0, px, py, Math.max(rx, ry));
            dome.addColorStop(0, gray(200));
            dome.addColorStop(0.6, gray(175));
            dome.addColorStop(1, gray(105));
            h.fillStyle = dome;
            outline(h, px, py);
            h.fill();
          });
        }
      }
      // Hierbitas y musgo en algunas juntas
      for (let i = 0; i < 40; i++) {
        const x = random() * 256;
        const y = Math.round(random() * ROWS) * ROW;
        wrap(x, y, 4, (px, py) => {
          c.fillStyle = css(mix(moss, 0x000000, random() * 0.3));
          c.beginPath();
          c.ellipse(px, py, 2.5 + random() * 2, 1.2, 0, 0, TAU);
          c.fill();
        });
      }
    },
    { strength: 2.4 },
  );
