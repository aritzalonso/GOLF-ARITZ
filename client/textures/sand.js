// Arena (2 × 2 m): ondulaciones de viento (cresta clara y valle oscuro), zonas húmedas más
// oscuras, dunas suaves y miles de granos.

import { surfaceMaps, css, gray, softBlob } from './textureKit.js';

const BASE = 0xe6cc8a;
const DETAIL = 0xc9a865;
const WET = 0xb08f55;
const LIGHT = 0xf6e6b4;
const TAU = Math.PI * 2;

export const sandMaps = () =>
  surfaceMaps(
    'sand',
    52,
    (s) => {
      const { c, h, random } = s;
      c.fillStyle = css(BASE);
      c.fillRect(0, 0, 256, 256);

      // Dunas suaves: tonos más claros y más dorados
      for (let i = 0; i < 26; i++) softBlob(s, random() * 256, random() * 256, 30 + random() * 36, random() < 0.5 ? 'rgba(255,240,190,0.2)' : 'rgba(200,160,80,0.16)');
      // Zonas húmedas: más oscuras y algo más lisas
      for (let i = 0; i < 7; i++) softBlob(s, random() * 256, random() * 256, 22 + random() * 24, `rgba(${(WET >> 16) & 255},${(WET >> 8) & 255},${WET & 255},0.42)`);

      // Ondulaciones del viento: líneas que serpentean con ciclos enteros (repiten sin costura)
      const lines = 22;
      for (let i = 0; i < lines; i++) {
        const y0 = (i * 256) / lines + (random() - 0.5) * 3;
        const cycles = 2 + Math.floor(random() * 3);
        const phase = random() * TAU;
        const amplitude = 2 + random() * 2.6;
        const wiggle = 4 + Math.floor(random() * 3);
        const wiggleAmp = 0.8 + random();
        for (const oy of [-256, 0, 256]) {
          const path = (extra) => {
            c.beginPath();
            h.beginPath();
            for (let x = 0; x <= 256; x += 4) {
              const y = y0 + oy + extra + Math.sin((x / 256) * TAU * cycles + phase) * amplitude + Math.sin((x / 256) * TAU * wiggle + phase * 2) * wiggleAmp;
              if (x === 0) {
                c.moveTo(x, y);
                h.moveTo(x, y);
              } else {
                c.lineTo(x, y);
                h.lineTo(x, y);
              }
            }
          };
          // Valle (oscuro y hundido)
          path(2.6);
          c.strokeStyle = `rgba(${(DETAIL >> 16) & 255},${(DETAIL >> 8) & 255},${DETAIL & 255},0.55)`;
          c.lineWidth = 2.2;
          c.stroke();
          h.strokeStyle = gray(72, 0.95);
          h.lineWidth = 2.8;
          h.stroke();
          // Cresta (clara y alta)
          path(0);
          c.strokeStyle = `rgba(${(LIGHT >> 16) & 255},${(LIGHT >> 8) & 255},${LIGHT & 255},0.5)`;
          c.lineWidth = 2.4;
          c.stroke();
          h.strokeStyle = gray(205, 0.95);
          h.lineWidth = 3;
          h.stroke();
        }
      }

      // Granos: puntitos claros y oscuros, que también dan relieve
      for (let i = 0; i < 4200; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const size = 0.5 + random() * 0.9;
        const lighter = random() < 0.5;
        s.wrap(x, y, size, (px, py) => {
          c.fillStyle = lighter ? 'rgba(255,248,215,0.26)' : 'rgba(130,95,40,0.42)';
          c.fillRect(px, py, size, size);
          h.fillStyle = gray(lighter ? 175 : 95, 0.7);
          h.fillRect(px, py, size, size);
        });
      }
    },
    { strength: 1.5 },
  );
