// Piedra (2 × 2 m): losas desiguales en filas desplazadas (cada una de 50 cm de alto), con juntas
// hundidas, tonos distintos por losa, bordes biselados, grietas y astillas.

// Prompt 15: los colores salen del tema (theme.stone: light = las losas, dark = el detalle), así las
// losas del castillo son de su piedra cálida y las de las mazmorras, húmedas. Pradera conserva los de
// antes (0x9c9a94 y 0x6f6d68).

import { surfaceMaps, css, mix, gray } from './textureKit.js';

const ROWS = 4;
const ROW_HEIGHT = 256 / ROWS;

export const stoneMaps = (theme) =>
  surfaceMaps(
    `stone:${theme.name}`,
    41,
    (s) => {
      const { c, h, random, wrap } = s;
      const BASE = theme.stone.light;
      const DETAIL = theme.stone.dark;
      // Todo es junta; las losas se dibujan encima
      c.fillStyle = css(mix(DETAIL, 0x000000, 0.4));
      c.fillRect(0, 0, 256, 256);
      h.fillStyle = gray(40);
      h.fillRect(0, 0, 256, 256);

      for (let row = 0; row < ROWS; row++) {
        const shift = row * 61 + random() * 10;
        const cuts = [0, 1, 2].map((k) => (shift + k * (256 / 3) + (random() - 0.5) * 22 + 256) % 256).sort((a, b) => a - b);
        const y = row * ROW_HEIGHT;
        for (let k = 0; k < 3; k++) {
          const x0 = cuts[k];
          const x1 = k < 2 ? cuts[k + 1] : cuts[0] + 256; // la última pasa por el borde y sigue por el otro lado
          const width = x1 - x0;
          const tint = random() < 0.5 ? 0xb8b2a2 : 0x8e9aa2; // unas cálidas y otras frías
          const tone = mix(BASE, tint, 0.15 + random() * 0.45);
          const dome = 150 + random() * 28;
          const cracked = random() < 0.3;
          // Grieta: un camino que baja serpenteando (puntos relativos al inicio)
          const crackStart = [x0 + width * (0.2 + random() * 0.6), y + 6 + random() * 10];
          const crackPath = [[0, 0]];
          for (let p = 1; p <= 6; p++) crackPath.push([crackPath[p - 1][0] + (random() - 0.5) * 5, p * 5.5]);
          const specks = Array.from({ length: 14 }, () => [x0 + random() * width, y + random() * ROW_HEIGHT, random() < 0.5]);

          for (const ox of [0, -256]) {
            const x = x0 + ox;
            if (x + width < 0 || x > 256) continue;
            // Cuerpo de la losa
            c.fillStyle = tone;
            c.beginPath();
            c.roundRect(x + 1.8, y + 1.8, width - 3.6, ROW_HEIGHT - 3.6, 5);
            c.fill();
            // Bisel: luz arriba a la izquierda, sombra abajo a la derecha
            c.lineWidth = 1.6;
            c.strokeStyle = 'rgba(255,255,255,0.28)';
            c.beginPath();
            c.moveTo(x + 3, y + ROW_HEIGHT - 4);
            c.lineTo(x + 3, y + 3);
            c.lineTo(x + width - 4, y + 3);
            c.stroke();
            c.strokeStyle = 'rgba(0,0,0,0.24)';
            c.beginPath();
            c.moveTo(x + width - 3, y + 4);
            c.lineTo(x + width - 3, y + ROW_HEIGHT - 3);
            c.lineTo(x + 4, y + ROW_HEIGHT - 3);
            c.stroke();
            // Manchitas de la piedra
            for (const [sx, sy, lighter] of specks) {
              c.fillStyle = lighter ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
              c.beginPath();
              c.arc(sx + ox, sy, 0.5 + (sx % 1.1), 0, Math.PI * 2);
              c.fill();
            }
            // Relieve: losa algo abombada con el borde que baja a la junta
            h.fillStyle = gray(dome);
            h.beginPath();
            h.roundRect(x + 1.8, y + 1.8, width - 3.6, ROW_HEIGHT - 3.6, 5);
            h.fill();
            h.strokeStyle = gray(105, 0.9);
            h.lineWidth = 3;
            h.stroke();
            // Grieta
            if (cracked) {
              const [cx, cy] = crackStart;
              c.strokeStyle = 'rgba(40,38,34,0.5)';
              h.strokeStyle = gray(70, 0.9);
              c.lineWidth = 0.8;
              h.lineWidth = 0.9;
              for (const ctx of [c, h]) {
                ctx.beginPath();
                crackPath.forEach(([dx, dy], index) => (index === 0 ? ctx.moveTo(cx + ox, cy) : ctx.lineTo(cx + ox + dx, cy + dy)));
                ctx.stroke();
              }
            }
          }
        }
      }

      // Astillas sueltas y polvo en la superficie
      for (let i = 0; i < 160; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 0.6 + random() * 1.2;
        wrap(x, y, r, (px, py) => {
          c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)';
          c.fillRect(px, py, r * 1.6, r);
        });
      }
    },
    { strength: 1.8 },
  );
