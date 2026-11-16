// Sillería (1 × 1 m, prompt 15): bloques de piedra labrada en hiladas de 25 cm, con juntas de
// mortero hundidas, bloques de tonos distintos (unos más cálidos, otros más fríos), bordes
// biselados, golpes de cincel y, abajo de algunos, manchas de musgo o humedad. La usan las paredes
// de piedra y almenas, la albardilla, las murallas y el recinto de las mazmorras.
// Colores del tema: theme.stone = { light, dark, mortar, moss }.

import { surfaceMaps, css, mix, gray, softBlob } from './textureKit.js';

const ROWS = 4;
const ROW = 256 / ROWS;
const JOINT = 2.2;

export const sillarMaps = (theme) =>
  surfaceMaps(
    `sillar:${theme.name}`,
    53,
    (s) => {
      const { c, h, random, wrap } = s;
      const { light, dark, mortar, moss } = theme.stone;
      // Fondo: mortero (hundido)
      c.fillStyle = css(mortar);
      c.fillRect(0, 0, 256, 256);
      h.fillStyle = gray(45);
      h.fillRect(0, 0, 256, 256);

      for (let row = 0; row < ROWS; row++) {
        const y = row * ROW;
        // Cortes de la hilada: 2 o 3 bloques, desplazados de una hilada a otra (aparejo a tizón)
        const count = random() < 0.5 ? 2 : 3;
        const shift = (row % 2) * (128 / count) + random() * 14;
        const cuts = Array.from({ length: count }, (_, k) => (shift + (k * 256) / count + (random() - 0.5) * 20 + 256) % 256).sort((a, b) => a - b);
        for (let k = 0; k < count; k++) {
          const x0 = cuts[k];
          const width = (k < count - 1 ? cuts[k + 1] : cuts[0] + 256) - x0;
          const tone = mix(light, random() < 0.5 ? dark : 0xffffff, random() * 0.32);
          const dome = 160 + random() * 30;
          const chips = Array.from({ length: 10 }, () => [x0 + 6 + random() * (width - 12), y + 6 + random() * (ROW - 12), random()]);
          const mossy = random() < 0.35;
          for (const ox of [0, -256]) {
            const x = x0 + ox;
            if (x + width < 0 || x > 256) continue;
            c.fillStyle = css(tone);
            c.beginPath();
            c.roundRect(x + JOINT, y + JOINT, width - 2 * JOINT, ROW - 2 * JOINT, 3);
            c.fill();
            // Bisel: luz arriba, sombra abajo (el sol suele venir de arriba)
            c.fillStyle = 'rgba(255,255,255,0.16)';
            c.fillRect(x + JOINT + 1, y + JOINT, width - 2 * JOINT - 2, 3);
            c.fillStyle = 'rgba(0,0,0,0.2)';
            c.fillRect(x + JOINT + 1, y + ROW - JOINT - 3, width - 2 * JOINT - 2, 3);
            // Relieve: bloque abombado que cae a la junta
            h.fillStyle = gray(dome);
            h.beginPath();
            h.roundRect(x + JOINT, y + JOINT, width - 2 * JOINT, ROW - 2 * JOINT, 3);
            h.fill();
            h.strokeStyle = gray(115, 0.9);
            h.lineWidth = 3;
            h.stroke();
            // Golpes de cincel: rayitas cortas inclinadas
            for (const [cx, cy, r] of chips) {
              c.strokeStyle = r < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.14)';
              h.strokeStyle = gray(r < 0.5 ? 130 : 185, 0.8);
              c.lineWidth = h.lineWidth = 1;
              for (const ctx of [c, h]) {
                ctx.beginPath();
                ctx.moveTo(cx + ox - 2, cy + 2);
                ctx.lineTo(cx + ox + 2, cy - 2);
                ctx.stroke();
              }
            }
            // Musgo o humedad en la parte de abajo del bloque
            if (mossy) {
              c.fillStyle = css(mix(moss, tone, 0.35));
              c.globalAlpha = 0.55;
              c.beginPath();
              c.ellipse(x + width * (0.3 + (x0 % 0.4)), y + ROW - JOINT - 3, width * 0.28, 5, 0, 0, Math.PI * 2);
              c.fill();
              c.globalAlpha = 1;
            }
          }
        }
      }
      // Manchas suaves de suciedad repartidas (sin costura)
      for (let i = 0; i < 14; i++) {
        softBlob(s, random() * 256, random() * 256, 18 + random() * 30, random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)');
      }
      for (let i = 0; i < 120; i++) {
        const x = random() * 256;
        const y = random() * 256;
        wrap(x, y, 2, (px, py) => {
          c.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.15)';
          c.fillRect(px, py, 1.2, 1.2);
        });
      }
    },
    { strength: 2.2 },
  );
