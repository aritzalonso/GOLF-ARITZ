// Césped (2 × 2 m): franjas de cortacésped, manchas de tono, miles de briznas con sombra, tréboles,
// parches secos, tierra y alguna margarita. El relieve sale de las briznas (las claras sobresalen).

import { surfaceMaps, css, mix, gray, softBlob, stroke } from './textureKit.js';

export const grassMaps = (theme) =>
  surfaceMaps(
    `grass:${theme.name}`,
    11,
    (s) => {
      const { c, h, random, wrap } = s;
      // Las franjas del cortacésped tienen que leerse desde lejos: se separan un poco más que en el tema
      const light = mix(theme.course.grassLight, 0xeaff9c, 0.14);
      const dark = mix(theme.course.grassDark, 0x0a3a12, 0.22);

      // Franjas: la mitad de arriba clara y la de abajo oscura (1 m cada una), con el borde algo suave
      c.fillStyle = css(light);
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = css(dark);
      c.fillRect(0, 128, 256, 128);
      c.fillStyle = css(mix(light, dark, 0.5));
      c.fillRect(0, 126, 256, 4);
      c.fillRect(0, 0, 256, 2);
      c.fillRect(0, 254, 256, 2);

      // Manchas grandes y suaves: unas más amarillentas y otras más verdes
      for (let i = 0; i < 30; i++) {
        const sunny = random() < 0.5;
        softBlob(s, random() * 256, random() * 256, 26 + random() * 34, sunny ? 'rgba(235,255,150,0.08)' : 'rgba(0,70,20,0.08)');
      }
      // Parches secos, casi amarillos
      for (let i = 0; i < 6; i++) softBlob(s, random() * 256, random() * 256, 14 + random() * 14, 'rgba(210,190,90,0.16)');

      // Briznas: trazos cortos casi verticales, más claros o más oscuros que el césped de su franja
      for (let i = 0; i < 1800; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const base = y < 128 ? light : dark;
        const lighter = random() < 0.5;
        const length = 3 + random() * 5;
        const angle = -Math.PI / 2 + (random() - 0.5) * 1.0;
        const width = 0.6 + random() * 0.6;
        const style = lighter ? mix(base, 0xf2ffb0, 0.16) : mix(base, 0x0a3a14, 0.2); // poco: que no borre las franjas
        wrap(x, y, length, (px, py) => {
          stroke(c, px, py, angle, length, width, style);
          stroke(h, px, py, angle, length, width + 0.2, gray(lighter ? 178 : 82, 0.9));
        });
      }

      // Tréboles: tres hojitas claras juntas
      for (let i = 0; i < 10; i++) {
        const x = random() * 256;
        const y = random() * 256;
        wrap(x, y, 8, (px, py) => {
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * Math.PI * 2 + 0.4;
            const lx = px + Math.cos(a) * 2.2;
            const ly = py + Math.sin(a) * 2.2;
            c.fillStyle = css(mix(light, 0xd8ffb0, 0.45));
            c.beginPath();
            c.arc(lx, ly, 2, 0, Math.PI * 2);
            c.fill();
            h.fillStyle = gray(190);
            h.beginPath();
            h.arc(lx, ly, 2, 0, Math.PI * 2);
            h.fill();
          }
        });
      }

      // Motas de tierra: pequeñas imperfecciones hundidas
      for (let i = 0; i < 70; i++) {
        const x = random() * 256;
        const y = random() * 256;
        const r = 0.8 + random() * 1.5;
        wrap(x, y, r, (px, py) => {
          c.fillStyle = 'rgba(70,50,20,0.45)';
          c.beginPath();
          c.arc(px, py, r, 0, Math.PI * 2);
          c.fill();
          h.fillStyle = gray(70, 0.9);
          h.beginPath();
          h.arc(px, py, r, 0, Math.PI * 2);
          h.fill();
        });
      }

      // Alguna margarita (pocas y pequeñas: la bola es blanca y no debe confundirse con ellas)
      for (let i = 0; i < 2; i++) {
        const x = random() * 256;
        const y = random() * 256;
        wrap(x, y, 6, (px, py) => {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            c.fillStyle = 'rgba(255,255,255,0.92)';
            c.beginPath();
            c.arc(px + Math.cos(a) * 1.7, py + Math.sin(a) * 1.7, 1.0, 0, Math.PI * 2);
            c.fill();
          }
          c.fillStyle = '#ffd23f';
          c.beginPath();
          c.arc(px, py, 1.1, 0, Math.PI * 2);
          c.fill();
          h.fillStyle = gray(210);
          h.beginPath();
          h.arc(px, py, 2.6, 0, Math.PI * 2);
          h.fill();
        });
      }
    },
    { strength: 1.6 },
  );
