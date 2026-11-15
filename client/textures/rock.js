// Roca de los acantilados (en gris; los colores de los estratos van por vértice y esto los
// multiplica). Se proyecta en triplanar (rockMaterial.js), así que no hace falta que el modelo tenga
// UV y no se estira en las paredes verticales. Cubre 1,6 × 1,6 m (ver ROCK_TILE).
// Estratos irregulares con escalones, grietas largas, picaduras y manchas.

import { surfaceMaps, gray, softBlob } from './textureKit.js';

const TAU = Math.PI * 2;
export const ROCK_TILE = 1.6; // metros que cubre la textura

export const rockMaps = () =>
  surfaceMaps(
    'rock',
    77,
    (s) => {
      const { c, h, random, wrap } = s;
      c.fillStyle = gray(205);
      c.fillRect(0, 0, 256, 256);

      // Estratos: bandas horizontales de borde ondulado, cada una más clara u oscura y a otra altura
      const bands = 11;
      for (let i = 0; i < bands; i++) {
        const y0 = (i * 256) / bands;
        const y1 = ((i + 1) * 256) / bands;
        const tone = 170 + random() * 70;
        const level = 85 + random() * 100;
        const cycles = 1 + Math.floor(random() * 3);
        const phase = random() * TAU;
        const amplitude = 1.5 + random() * 3.5;
        for (const [ctx, style] of [[c, gray(tone)], [h, gray(level)]]) {
          ctx.fillStyle = style;
          ctx.beginPath();
          ctx.moveTo(0, y0);
          for (let x = 0; x <= 256; x += 8) ctx.lineTo(x, y0 + Math.sin((x / 256) * TAU * cycles + phase) * amplitude);
          ctx.lineTo(256, y1 + 20);
          ctx.lineTo(0, y1 + 20);
          ctx.closePath();
          ctx.fill();
        }
        // Línea oscura de separación de estratos
        c.strokeStyle = gray(120, 0.55);
        c.lineWidth = 1.4;
        h.strokeStyle = gray(40, 0.9);
        h.lineWidth = 2;
        for (const ctx of [c, h]) {
          ctx.beginPath();
          for (let x = 0; x <= 256; x += 8) {
            const y = y0 + Math.sin((x / 256) * TAU * cycles + phase) * amplitude;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // Manchas de la piedra
      for (let i = 0; i < 28; i++) softBlob(s, random() * 256, random() * 256, 20 + random() * 30, random() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.13)', random() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)');

      // Grietas: líneas largas y quebradas, sobre todo verticales
      for (let i = 0; i < 9; i++) {
        let x = random() * 256;
        let y = random() * 256;
        const points = [[x, y]];
        const segments = 5 + Math.floor(random() * 6);
        for (let k = 0; k < segments; k++) {
          x += (random() - 0.5) * 14;
          y += 8 + random() * 14;
          points.push([x, y]);
        }
        for (const ox of [-256, 0, 256]) {
          for (const oy of [-256, 0, 256]) {
            for (const [ctx, style, width] of [[c, gray(70, 0.6), 1.1], [h, gray(30, 0.9), 1.7]]) {
              ctx.strokeStyle = style;
              ctx.lineWidth = width;
              ctx.lineJoin = 'round';
              ctx.beginPath();
              points.forEach(([px, py], index) => (index === 0 ? ctx.moveTo(px + ox, py + oy) : ctx.lineTo(px + ox, py + oy)));
              ctx.stroke();
            }
          }
        }
      }

      // Picaduras: agujeritos oscuros
      for (let i = 0; i < 130; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 0.8 + random() * 2;
        wrap(x, y, r, (px, py) => {
          c.fillStyle = gray(90, 0.55);
          c.beginPath();
          c.arc(px, py, r, 0, TAU);
          c.fill();
          h.fillStyle = gray(55, 0.95);
          h.beginPath();
          h.arc(px, py, r, 0, TAU);
          h.fill();
        });
      }
    },
    { strength: 2.4 },
  );
