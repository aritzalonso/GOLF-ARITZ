// Alfombra (2 × 2 m, prompt 15): tela roja con un dibujo de rombos dorados que se repite (sin
// costuras), pequeñas flores de lis en los cruces, trama de tela fina en el relieve y algo de
// desgaste. Colores del tema: theme.carpet = { base, pattern }.

import { surfaceMaps, css, mix, gray, softBlob } from './textureKit.js';

const CELLS = 4; // rombos por lado de la textura
const CELL = 256 / CELLS;
const TAU = Math.PI * 2;

export const carpetMaps = (theme) =>
  surfaceMaps(
    `carpet:${theme.name}`,
    71,
    (s) => {
      const { c, h, random } = s;
      const { base, pattern } = theme.carpet;
      c.fillStyle = css(base);
      c.fillRect(0, 0, 256, 256);
      h.fillStyle = gray(140);
      h.fillRect(0, 0, 256, 256);

      // Trama: líneas finas en las dos direcciones (en el color y en el relieve)
      for (let i = 0; i < 256; i += 2) {
        c.fillStyle = i % 4 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.035)';
        c.fillRect(0, i, 256, 1);
        h.fillStyle = gray(i % 4 ? 128 : 152, 0.6);
        h.fillRect(i, 0, 1, 256);
      }
      // Rombos: líneas diagonales dobles (oscura por fuera, dorada por dentro)
      for (const [color, width, height] of [[mix(base, 0x000000, 0.35), 4.5, 165], [pattern, 2.2, 175]]) {
        c.strokeStyle = css(color);
        c.lineWidth = width;
        h.strokeStyle = gray(height);
        h.lineWidth = width;
        for (let k = -CELLS; k <= CELLS * 2; k++) {
          for (const ctx of [c, h]) {
            ctx.beginPath();
            ctx.moveTo(k * CELL, 0);
            ctx.lineTo(k * CELL + 256, 256);
            ctx.moveTo(k * CELL, 256);
            ctx.lineTo(k * CELL + 256, 0);
            ctx.stroke();
          }
        }
      }
      // Flor en cada cruce de las líneas: cuatro pétalos y un punto
      for (let i = 0; i < CELLS; i++) {
        for (let j = 0; j < CELLS; j++) {
          const x = (i + 0.5) * CELL;
          const y = (j + 0.5) * CELL;
          c.fillStyle = css(mix(pattern, base, 0.15));
          h.fillStyle = gray(170);
          for (let p = 0; p < 4; p++) {
            const a = (p * TAU) / 4;
            for (const ctx of [c, h]) {
              ctx.beginPath();
              ctx.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.5, 2.2, a, 0, TAU);
              ctx.fill();
            }
          }
          c.fillStyle = css(mix(base, 0x000000, 0.3));
          c.beginPath();
          c.arc(x, y, 1.8, 0, TAU);
          c.fill();
        }
      }
      // Desgaste: zonas algo más claras y alguna mancha
      for (let i = 0; i < 10; i++) {
        softBlob(s, random() * 256, random() * 256, 20 + random() * 40, random() < 0.6 ? 'rgba(255,230,210,0.07)' : 'rgba(0,0,0,0.08)');
      }
    },
    { strength: 1.2 },
  );
