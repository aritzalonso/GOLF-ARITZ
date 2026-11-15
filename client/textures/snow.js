// Nieve (2 × 2 m): blanca y suave, con montículos que dan sombras azuladas, alguna huella de viento
// y motas que brillan.

import { surfaceMaps, css, gray, softBlob } from './textureKit.js';

const BASE = 0xf3f7fc;
const SHADE = 0xb9ccea;

export const snowMaps = () =>
  surfaceMaps(
    'snow',
    91,
    (s) => {
      const { c, h, random, wrap } = s;
      c.fillStyle = css(BASE);
      c.fillRect(0, 0, 256, 256);

      // Montículos: arriba (claro y alto) y a su lado la sombra azulada (más baja)
      for (let i = 0; i < 28; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 20 + random() * 30;
        // Sombra azulada solo en el color (sin hueco en el relieve: los cráteres se veían sucios)
        softBlob(s, x + r * 0.3, y + r * 0.35, r, 'rgba(140,178,238,0.36)');
        softBlob(s, x, y, r * 1.1, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.2)');
      }
      // Sombras azuladas grandes
      for (let i = 0; i < 10; i++) softBlob(s, random() * 256, random() * 256, 36 + random() * 30, `${css(SHADE)}40`);

      // Surcos suaves del viento
      for (let i = 0; i < 9; i++) {
        const y0 = random() * 256;
        const length = 40 + random() * 70;
        const x0 = random() * 256;
        wrap(x0, y0, length, (px, py) => {
          c.strokeStyle = 'rgba(160,190,230,0.22)';
          c.lineWidth = 2.5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(px, py);
          c.quadraticCurveTo(px + length / 2, py + 5, px + length, py);
          c.stroke();
          h.strokeStyle = gray(95, 0.5);
          h.lineWidth = 3;
          h.lineCap = 'round';
          h.beginPath();
          h.moveTo(px, py);
          h.quadraticCurveTo(px + length / 2, py + 5, px + length, py);
          h.stroke();
        });
      }

      // Motas que brillan: blancas, algunas celestes
      for (let i = 0; i < 420; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 0.4 + random() * 0.8;
        wrap(x, y, r, (px, py) => {
          c.fillStyle = random() < 0.2 ? 'rgba(190,235,255,0.95)' : 'rgba(255,255,255,0.95)';
          c.beginPath();
          c.arc(px, py, r, 0, Math.PI * 2);
          c.fill();
          h.fillStyle = gray(170, 0.6);
          h.beginPath();
          h.arc(px, py, r + 0.4, 0, Math.PI * 2);
          h.fill();
        });
      }
    },
    { strength: 0.25 },
  );
