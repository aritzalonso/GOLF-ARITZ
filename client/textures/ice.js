// Hielo (2 × 2 m): azul claro con nubes de escarcha, grietas finas con su sombra azulada (hundidas
// en el relieve), cristales de escarcha y destellos.

import { surfaceMaps, css, gray, softBlob, stroke } from './textureKit.js';

const BASE = 0xbfe6fb;
const DEEP = 0x6aa8d0;

export const iceMaps = () =>
  surfaceMaps(
    'ice',
    73,
    (s) => {
      const { c, h, random, wrap } = s;
      c.fillStyle = css(BASE);
      c.fillRect(0, 0, 256, 256);

      // Capas de hielo: manchas blancas y azules muy suaves
      for (let i = 0; i < 24; i++) softBlob(s, random() * 256, random() * 256, 28 + random() * 40, random() < 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(80,175,235,0.2)');

      // Escarcha: racimos de trazos finos que salen de un punto, como cristales
      for (let i = 0; i < 34; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const rays = 5 + Math.floor(random() * 5);
        const reach = 4 + random() * 8;
        wrap(x, y, reach, (px, py) => {
          for (let k = 0; k < rays; k++) {
            const angle = (k / rays) * Math.PI * 2 + random() * 0.3;
            stroke(c, px, py, angle, reach * (0.5 + random() * 0.5), 0.7, 'rgba(255,255,255,0.65)');
            stroke(h, px, py, angle, reach * 0.8, 1, gray(185, 0.8));
          }
        });
      }

      // Grietas: caminos quebrados; una línea clara con una sombra azul al lado, y un surco en el relieve
      for (let i = 0; i < 16; i++) {
        let x = random() * 256;
        let y = random() * 256;
        let angle = random() * Math.PI * 2;
        const points = [[x, y]];
        const segments = 6 + Math.floor(random() * 7);
        for (let k = 0; k < segments; k++) {
          angle += (random() - 0.5) * 1.1;
          const step = 9 + random() * 14;
          x += Math.cos(angle) * step;
          y += Math.sin(angle) * step;
          points.push([x, y]);
        }
        for (const ox of [-256, 0, 256]) {
          for (const oy of [-256, 0, 256]) {
            const trace = (ctx, dx, dy) => {
              ctx.beginPath();
              points.forEach(([px, py], index) => (index === 0 ? ctx.moveTo(px + ox + dx, py + oy + dy) : ctx.lineTo(px + ox + dx, py + oy + dy)));
              ctx.stroke();
            };
            c.lineJoin = 'round';
            c.strokeStyle = `${css(DEEP)}aa`;
            c.lineWidth = 1.6;
            trace(c, 0.9, 0.9);
            c.strokeStyle = 'rgba(255,255,255,0.9)';
            c.lineWidth = 0.9;
            trace(c, 0, 0);
            h.lineJoin = 'round';
            h.strokeStyle = gray(35, 0.95);
            h.lineWidth = 1.8;
            trace(h, 0, 0);
          }
        }
      }

      // Destellos: estrellitas de cuatro puntas
      for (let i = 0; i < 46; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 1.5 + random() * 2.5;
        wrap(x, y, r, (px, py) => {
          c.strokeStyle = 'rgba(255,255,255,0.95)';
          c.lineWidth = 0.7;
          c.beginPath();
          c.moveTo(px - r, py);
          c.lineTo(px + r, py);
          c.moveTo(px, py - r);
          c.lineTo(px, py + r);
          c.stroke();
        });
      }
    },
    { strength: 1.1 },
  );
