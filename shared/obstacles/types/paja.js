// Bala de paja (prompt 16b): un bloque fijo de paja prensada, para las caballerizas. Choca como una
// caja (tag 'pared'), pero de material 'nieve': casi no rebota, así que la bola que choca se queda
// "muerta" junto a ella. Sirve para estrechar pasillos y castigar los golpes torcidos.
// Ejes locales (rot 0): `largo` a lo largo de x, `fondo` a lo largo de z.

import * as THREE from 'three';
import { createBody, addBox, addCollider, addDecoration } from '../parts.js';

const HEIGHT = 0.45;

export default {
  params: {
    largo: { default: 0.9, min: 0.4, max: 2 }, // m (x)
    fondo: { default: 0.5, min: 0.3, max: 2 }, // m (z)
    alto: { default: HEIGHT, min: 0.3, max: 1.2 }, // m (una bala sobre otra: 0,9)
    // Prompt 23a: 'valla' = un tramo de valla de justas (postes y dos travesaños a rayas); choca igual
    // Prompt 23b: 'yunque' = un yunque de herrero de hierro sobre un tocón (el tope de la herrería)
    aspecto: { default: 'paja', options: ['paja', 'valla', 'yunque'] },
  },

  build(p) {
    if (p.aspecto === 'valla') return buildFence(p);
    if (p.aspecto === 'yunque') return buildAnvil(p);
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

// Valla de justas (prompt 23a): la MISMA caja de paja (addCollider, material 'nieve') con el dibujo de una
// valla: dos postes, dos travesaños rojos y blancos y una tabla de base
function buildFence(p) {
  const bala = createBody(false);
  addCollider(bala, { size: [p.largo, p.alto, p.fondo], at: [0, p.alto / 2, 0], material: 'nieve', round: 0.04 });
  const half = p.largo / 2;
  const depth = Math.min(p.fondo, 0.14);
  for (const x of [-half + 0.06, half - 0.06]) {
    addDecoration(bala, { geometry: new THREE.BoxGeometry(0.1, p.alto + 0.08, depth + 0.04), at: [x, (p.alto + 0.08) / 2, 0], tag: 'maderaOscura' });
  }
  for (const [i, y] of [p.alto * 0.72, p.alto * 0.38].entries()) {
    const stripes = Math.max(2, Math.round(p.largo / 0.25));
    for (let k = 0; k < stripes; k++) {
      const w = (p.largo - 0.2) / stripes;
      addDecoration(bala, { geometry: new THREE.BoxGeometry(w, p.alto * 0.22, depth), at: [-half + 0.1 + w * (k + 0.5), y, 0], tag: (k + i) % 2 ? 'blanco' : 'rojo' });
    }
  }
  addDecoration(bala, { geometry: new THREE.BoxGeometry(p.largo, 0.08, p.fondo), at: [0, 0.04, 0], tag: 'madera' });
  return { cuerpos: { bala } };
}

// Yunque (prompt 23b): la MISMA caja de paja (addCollider, material 'nieve') con el dibujo de un yunque de hierro
// (cuerpo, cuerno y base) sobre un tocón de madera
function buildAnvil(p) {
  const bala = createBody(false);
  addCollider(bala, { size: [p.largo, p.alto, p.fondo], at: [0, p.alto / 2, 0], material: 'nieve', round: 0.04 });
  const stump = p.alto * 0.4;
  addDecoration(bala, { geometry: new THREE.BoxGeometry(p.largo * 0.7, stump, p.fondo), at: [0, stump / 2, 0], tag: 'maderaOscura' });
  addDecoration(bala, { geometry: new THREE.BoxGeometry(p.largo * 0.55, p.alto * 0.18, p.fondo * 0.7), at: [0, stump + p.alto * 0.09, 0], tag: 'hierro' }); // pie
  addDecoration(bala, { geometry: new THREE.BoxGeometry(p.largo * 0.95, p.alto * 0.3, p.fondo * 0.85), at: [0, stump + p.alto * 0.33, 0], tag: 'hierro' }); // mesa
  addDecoration(bala, { geometry: new THREE.ConeGeometry(p.fondo * 0.4, p.largo * 0.3, 6).rotateZ(-Math.PI / 2), at: [p.largo * 0.5, stump + p.alto * 0.33, 0], tag: 'hierro' }); // cuerno
  return { cuerpos: { bala } };
}
