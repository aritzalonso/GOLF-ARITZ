// Goma de parque infantil (2 × 2 m): morada, con tacos redondos en relieve (borde oscuro, centro
// claro y un brillo) y granitos de goma entre ellos.

import { surfaceMaps, css, mix } from './textureKit.js';

const BASE = 0x5a4bb8;
const DETAIL = 0x8f84e0;
const BUMPS = 22; // tacos por lado (cada uno mide ~9 cm)

export const rubberMaps = () =>
  surfaceMaps(
    'rubber',
    64,
    (s) => {
      const { c, h, random } = s;
      c.fillStyle = css(mix(BASE, 0x000000, 0.22));
      c.fillRect(0, 0, 256, 256);
      h.fillStyle = 'rgb(88,88,88)'; // entre tacos, hundido
      h.fillRect(0, 0, 256, 256);

      // Granitos de goma entre los tacos
      for (let i = 0; i < 700; i++) {
        c.fillStyle = random() < 0.6 ? 'rgba(143,132,224,0.45)' : 'rgba(255,255,255,0.3)';
        c.fillRect(random() * 256, random() * 256, 1.2, 1.2);
      }

      const pitch = 256 / BUMPS;
      for (let i = 0; i < BUMPS; i++) {
        for (let j = 0; j < BUMPS; j++) {
          // Cada taco algo desplazado; en la fila siguiente, medio taco corrido
          const x = (i + 0.5 + (j % 2 ? 0.5 : 0)) * pitch + (random() - 0.5) * 0.6;
          const y = (j + 0.5) * pitch + (random() - 0.5) * 0.6;
          const radius = pitch * 0.4;
          for (const ox of [0, -256]) {
            const px = x + ox;
            if (px < -radius || px > 256 + radius) continue;
            // Cuerpo del taco: borde oscuro y centro del color de la goma
            c.fillStyle = css(mix(BASE, 0x000000, 0.35));
            c.beginPath();
            c.arc(px, y, radius, 0, Math.PI * 2);
            c.fill();
            const g = c.createRadialGradient(px - radius * 0.25, y - radius * 0.3, 0, px, y, radius);
            g.addColorStop(0, css(mix(BASE, DETAIL, 0.7)));
            g.addColorStop(1, css(BASE));
            c.fillStyle = g;
            c.beginPath();
            c.arc(px, y, radius * 0.86, 0, Math.PI * 2);
            c.fill();
            // Brillo
            c.fillStyle = 'rgba(255,255,255,0.4)';
            c.beginPath();
            c.ellipse(px - radius * 0.3, y - radius * 0.38, radius * 0.22, radius * 0.14, -0.5, 0, Math.PI * 2);
            c.fill();
            // Relieve: cúpula (alto en el centro)
            const hg = h.createRadialGradient(px, y, 0, px, y, radius);
            hg.addColorStop(0, 'rgb(240,240,240)');
            hg.addColorStop(0.7, 'rgb(190,190,190)');
            hg.addColorStop(1, 'rgb(100,100,100)');
            h.fillStyle = hg;
            h.beginPath();
            h.arc(px, y, radius, 0, Math.PI * 2);
            h.fill();
          }
        }
      }
    },
    { strength: 2.2 },
  );
