// Madera (1 × 1 m): tablones de 25 cm con vetas que serpentean, nudos con anillos, una junta de
// testa por tablón y clavos con cabeza brillante. La usan las paredes y los soportes de madera
// (woodMaps, colores de la baranda del tema) y los suelos de tablones (prompt 15: floorPlankMaps,
// con los colores theme.course.planks).

import { surfaceMaps, css, mix, gray } from './textureKit.js';

const PLANKS = 4;
const PLANK_HEIGHT = 256 / PLANKS;
const TAU = Math.PI * 2;

export const woodMaps = (theme) => plankMaps(`wood:${theme.name}`, theme.course.wall, theme.course.wallGrain);
export const floorPlankMaps = (theme) => plankMaps(`planks:${theme.name}`, theme.course.planks, theme.course.planksGrain);

// key: nombre en la caché; wall / grain: color de la madera y de sus vetas
const plankMaps = (key, wall, grain) =>
  surfaceMaps(
    key,
    23,
    (s) => {
      const { c, h, random, wrap } = s;

      for (let row = 0; row < PLANKS; row++) {
        const y0 = row * PLANK_HEIGHT;
        // Cada tablón, de un tono algo distinto
        c.fillStyle = css(mix(wall, random() < 0.5 ? grain : 0xffffff, 0.04 + random() * 0.14));
        c.fillRect(0, y0, 256, PLANK_HEIGHT);
        h.fillStyle = gray(150);
        h.fillRect(0, y0, 256, PLANK_HEIGHT);

        // Vetas: ciclos enteros, para que repitan sin costura
        for (let i = 0; i < 11; i++) {
          const gy = y0 + 4 + random() * (PLANK_HEIGHT - 8);
          const cycles = 1 + Math.floor(random() * 3);
          const phase = random() * TAU;
          const amplitude = 0.8 + random() * 2.2;
          const dark = random() < 0.7;
          c.strokeStyle = dark ? mix(wall, grain, 0.4 + random() * 0.4) : mix(wall, 0xffffff, 0.16);
          c.globalAlpha = 0.35 + random() * 0.4;
          c.lineWidth = 0.7 + random() * 1.4;
          h.strokeStyle = gray(dark ? 105 : 175, 0.8);
          h.lineWidth = 0.9;
          for (const ctx of [c, h]) {
            ctx.beginPath();
            for (let x = 0; x <= 256; x += 8) {
              const y = gy + Math.sin((x / 256) * TAU * cycles + phase) * amplitude;
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }

        // Nudo: anillos oscuros y claros alrededor de un punto oscuro
        if (random() < 0.7) {
          const kx = 20 + random() * 216;
          const ky = y0 + 14 + random() * (PLANK_HEIGHT - 28);
          wrap(kx, ky, 10, (px, py) => {
            c.fillStyle = css(mix(wall, grain, 0.55));
            c.beginPath();
            c.ellipse(px, py, 8, 5, 0, 0, TAU);
            c.fill();
            c.strokeStyle = css(mix(wall, grain, 0.9));
            c.lineWidth = 1;
            c.beginPath();
            c.ellipse(px, py, 5.5, 3.3, 0, 0, TAU);
            c.stroke();
            c.fillStyle = css(mix(grain, 0x000000, 0.45));
            c.beginPath();
            c.ellipse(px, py, 2.2, 1.4, 0, 0, TAU);
            c.fill();
            h.fillStyle = gray(112);
            h.beginPath();
            h.ellipse(px, py, 8, 5, 0, 0, TAU);
            h.fill();
            h.strokeStyle = gray(80);
            h.lineWidth = 1.2;
            h.beginPath();
            h.ellipse(px, py, 5.5, 3.3, 0, 0, TAU);
            h.stroke();
          });
        }

        // Junta de testa del tablón (en cada fila en un sitio distinto) y sus clavos
        const seam = (row * 83 + 40) % 256;
        const mid = y0 + PLANK_HEIGHT / 2;
        wrap(seam, mid, 20, (px) => {
          c.fillStyle = css(mix(grain, 0x000000, 0.45));
          c.fillRect(px - 0.9, y0, 1.8, PLANK_HEIGHT);
          h.fillStyle = gray(40);
          h.fillRect(px - 1.2, y0, 2.4, PLANK_HEIGHT);
          for (const dx of [-13, 13]) {
            c.fillStyle = '#3b3b3f';
            c.beginPath();
            c.arc(px + dx, mid, 2.4, 0, TAU);
            c.fill();
            c.fillStyle = 'rgba(235,235,240,0.85)';
            c.beginPath();
            c.arc(px + dx - 0.7, mid - 0.8, 0.9, 0, TAU);
            c.fill();
            h.fillStyle = gray(235);
            h.beginPath();
            h.arc(px + dx, mid, 2.4, 0, TAU);
            h.fill();
          }
        });

        // Hendidura entre tablones (arriba de cada uno)
        c.fillStyle = css(mix(grain, 0x000000, 0.4));
        c.fillRect(0, y0, 256, 1.8);
        h.fillStyle = gray(35);
        h.fillRect(0, y0, 256, 2.6);
      }

      // Rasguños y desgaste
      for (let i = 0; i < 40; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const length = 4 + random() * 12;
        wrap(x, y, length, (px, py) => {
          c.strokeStyle = 'rgba(255,240,210,0.25)';
          c.lineWidth = 0.6;
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(px + length, py + (random() - 0.5) * 2);
          c.stroke();
        });
      }
    },
    { strength: 1.9 },
  );
