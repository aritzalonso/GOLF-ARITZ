// Mapa de normales de las olas del agua (repetible): una suma de ondas con ciclos enteros (por eso
// no tiene costuras) y crestas algo afiladas, como las ondas de la luz en el fondo de una piscina.
// El shader del agua lo lee varias veces a distintas escalas y velocidades, y lo desplaza con el tiempo.
// Aprovecha el kit de texturas: solo se usa su mapa de normales (el color es un gris liso).

import { surfaceMaps, gray } from './textureKit.js';

// Ondas: [ciclos en x, ciclos en y, amplitud, fase, ¿cresta afilada?]
const WAVES = [
  [1, 0, 1.0, 0.3, false],
  [0, 1, 0.9, 1.7, false],
  [1, 1, 0.7, 2.4, true],
  [1, -1, 0.7, 4.1, true],
  [2, 1, 0.5, 0.9, false],
  [1, 2, 0.5, 5.2, false],
  [2, -1, 0.4, 3.3, true],
  [3, 1, 0.3, 1.2, false],
  [1, 3, 0.3, 2.8, true],
];
const COMPUTE_SIZE = 256; // son ondas suaves: se calcula a 256 y se escala (a 512 tardaba 200 ms)
const TAU = Math.PI * 2;

export const waterNormalMap = () =>
  surfaceMaps(
    'water-normal',
    5,
    (s) => {
      const n = Math.min(s.size, COMPUTE_SIZE);
      const small = document.createElement('canvas');
      small.width = small.height = n;
      const ctx = small.getContext('2d');
      const image = ctx.createImageData(n, n);
      const data = image.data;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const u = x / n;
          const v = y / n;
          let value = 0;
          for (const [kx, ky, amplitude, phase, sharp] of WAVES) {
            const wave = Math.sin(TAU * (kx * u + ky * v) + phase);
            value += amplitude * (sharp ? 0.5 * wave - 0.5 * Math.abs(wave) : wave);
          }
          const level = Math.max(0, Math.min(255, 128 + value * 22));
          const i = (y * n + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = level;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
      // Al lienzo de altura (en unidades de 256) y un gris liso al de color
      s.h.drawImage(small, 0, 0, 256, 256);
      s.c.fillStyle = gray(128);
      s.c.fillRect(0, 0, 256, 256);
    },
    { strength: 2.2 },
  ).normalMap;
