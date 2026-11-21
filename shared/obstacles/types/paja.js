// Bala de paja (prompt 16b): un bloque fijo de paja prensada, para las caballerizas. Choca como una
// caja (tag 'pared'), pero de material 'nieve': casi no rebota, así que la bola que choca se queda
// "muerta" junto a ella. Sirve para estrechar pasillos y castigar los golpes torcidos.
// Ejes locales (rot 0): `largo` a lo largo de x, `fondo` a lo largo de z.

import * as THREE from 'three';
import { createBody, addBox, addDecoration } from '../parts.js';

const HEIGHT = 0.45;

export default {
  params: {
    largo: { default: 0.9, min: 0.4, max: 2 }, // m (x)
    fondo: { default: 0.5, min: 0.3, max: 2 }, // m (z)
    alto: { default: HEIGHT, min: 0.3, max: 1.2 }, // m (una bala sobre otra: 0,9)
  },

  build(p) {
    const bala = createBody(false);
    addBox(bala, { size: [p.largo, p.alto, p.fondo], at: [0, p.alto / 2, 0], tag: 'paja', material: 'nieve', round: 0.04 });
    // Dos cuerdas que la atan (solo se ven), y unas briznas sueltas por encima
    for (const x of [-p.largo * 0.28, p.largo * 0.28]) {
      addDecoration(bala, { geometry: new THREE.BoxGeometry(0.035, p.alto + 0.012, p.fondo + 0.012), at: [x, p.alto / 2, 0], tag: 'cuerdaPaja' });
    }
    for (let i = 0; i < 5; i++) {
      const brizna = new THREE.BoxGeometry(0.22, 0.012, 0.012).rotateY(i * 1.3);
      addDecoration(bala, { geometry: brizna, at: [((i % 3) - 1) * p.largo * 0.25, p.alto + 0.006, ((i % 2) - 0.5) * p.fondo * 0.4], tag: 'paja' });
    }
    return { cuerpos: { bala } };
  },

  pose() {
    return {};
  },
};
