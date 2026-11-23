// Cinta transportadora: un tramo de suelo que arrastra la bola hacia su norte local.
//
// No se mueve de verdad (es un cuerpo fijo): su colisionador lleva "conveyor" y la bola, al
// pisarla, toma como velocidad de la superficie la de la cinta. La rodadura la lleva hacia esa
// velocidad con "arrastre" (m/s²). Y, al contrario que en una plataforma, una bola sobre la cinta
// NUNCA cuenta como parada: la cinta la arrastra hasta sacarla (ver ball.js).
// Su cara de arriba está 3 mm por encima del suelo, para que el rayo del suelo la vea a ella.
// La textura de rodillos se desplaza en el cliente.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addBox, addCollider, addDecoration } from '../parts.js';

const TOP = 0.003;
const THICKNESS = 0.06;

export default {
  params: {
    velocidadCinta: { default: 2, min: 0.2, max: 8 }, // m/s
    arrastre: { default: 4, min: 0.5, max: 30 }, // m/s²: lo deprisa que coge la bola su velocidad
    ancho: { default: 1.9, min: 0.4, max: TILE_SIZE * 3 },
    largo: { default: 1.9, min: 0.4, max: TILE_SIZE * 4 },
    // Prompt 17b: 'railes' = vía de vagoneta de la mina (mazmorras): grava, traviesas, dos raíles de
    // hierro y una cadena de arrastre en el centro que avanza. Choca igual (test:obstacles 19)
    // Prompt 18b: 'grano' = cinta de lona del granero con grano encima, entre dos tablones
    // Prompt 22a: 'corriente' = agua turquesa de un río con espuma y ondas que avanzan (Las Cascadas)
    // Prompt 23b: 'mesa' = mesa de forja (losa de hierro negra con barras al rojo vivo y un reborde de ladrillo)
    aspecto: { default: 'cinta', options: ['cinta', 'railes', 'grano', 'corriente', 'mesa'] },
  },

  build(p) {
    const cinta = createBody(false);
    const box = {
      size: [p.ancho, THICKNESS, p.largo],
      at: [0, TOP - THICKNESS / 2, 0],
      material: 'goma',
      surface: 'suelo',
      conveyor: { speed: p.velocidadCinta, drag: p.arrastre },
    };
    if (p.aspecto === 'railes') {
      buildRails(cinta, p, box);
      return { cuerpos: { cinta } };
    }
    if (p.aspecto === 'grano') {
      buildGrainBelt(cinta, p, box);
      return { cuerpos: { cinta } };
    }
    if (p.aspecto === 'mesa') {
      buildForgeTable(cinta, p, box);
      return { cuerpos: { cinta } };
    }
    if (p.aspecto === 'corriente') {
      buildCurrent(cinta, p, box);
      return { cuerpos: { cinta } };
    }
    addBox(cinta, { ...box, tag: 'cinta' });
    // Rodillos en los dos extremos (solo se ven, a ras de la cinta)
    for (const z of [-p.largo / 2, p.largo / 2]) {
      addDecoration(cinta, {
        geometry: new THREE.CylinderGeometry(0.035, 0.035, p.ancho, 12).rotateZ(Math.PI / 2),
        at: [0, TOP - 0.033, z],
        tag: 'metal',
      });
    }
    return { cuerpos: { cinta } };
  },

  pose() {
    return {};
  },
};

// Vía de vagoneta: el MISMO colisionador que la cinta (sin dibujo) y, encima, solo decoración: un lecho
// de grava oscura, traviesas de madera cada 40 cm, dos raíles de hierro y la cadena de arrastre del
// centro (tag 'cinta', con la textura que avanza: la anima obstacleEffects.js como la cinta)
function buildRails(body, p, box) {
  addCollider(body, { size: box.size, at: box.at, material: box.material, surface: box.surface, conveyor: box.conveyor });
  addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho, 0.01, p.largo), at: [0, TOP - 0.004, 0], tag: 'maderaOscura' });
  const sleepers = Math.max(2, Math.round(p.largo / 0.4));
  for (let i = 0; i < sleepers; i++) {
    const z = -p.largo / 2 + (p.largo / sleepers) * (i + 0.5);
    addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho * 0.8, 0.02, 0.12), at: [0, TOP + 0.002, z], tag: 'madera' });
  }
  for (const sign of [-1, 1]) {
    addDecoration(body, { geometry: new THREE.BoxGeometry(0.04, 0.03, p.largo), at: [sign * p.ancho * 0.3, TOP + 0.015, 0], tag: 'hierro' });
  }
  addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho * 0.22, 0.008, p.largo), at: [0, TOP + 0.006, 0], tag: 'cinta' });
}

// Cinta de grano (prompt 18b): el MISMO colisionador que la cinta (sin dibujo) y, encima, la lona que
// avanza (tag 'cinta', la anima obstacleEffects.js) con montoncitos de grano y dos tablones a los lados
function buildGrainBelt(body, p, box) {
  addCollider(body, { size: box.size, at: box.at, material: box.material, surface: box.surface, conveyor: box.conveyor });
  addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho * 0.86, 0.008, p.largo), at: [0, TOP + 0.002, 0], tag: 'cinta' });
  for (const sign of [-1, 1]) {
    addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho * 0.07, 0.012, p.largo), at: [sign * p.ancho * 0.465, TOP + 0.004, 0], tag: 'madera' });
  }
  const piles = Math.max(2, Math.round(p.largo / 0.35));
  for (let i = 0; i < piles; i++) {
    const z = -p.largo / 2 + (p.largo / piles) * (i + 0.5);
    const x = ((i * 37) % 5) / 5 - 0.4;
    addDecoration(body, { geometry: new THREE.SphereGeometry(0.06, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.25, 1), at: [x * p.ancho * 0.6, TOP + 0.006, z], tag: 'paja' });
  }
  for (const z of [-p.largo / 2, p.largo / 2]) {
    addDecoration(body, { geometry: new THREE.CylinderGeometry(0.035, 0.035, p.ancho, 12).rotateZ(Math.PI / 2), at: [0, TOP - 0.033, z], tag: 'maderaOscura' });
  }
}

// Corriente de río (prompt 22a): el MISMO colisionador que la cinta (sin dibujo) y, encima, una lámina de
// agua (tag 'corriente': material propio con espuma y ondas, que avanza como la cinta en
// obstacleEffects.js) y unas piedras de la orilla a los lados (solo se ven)
function buildCurrent(body, p, box) {
  addCollider(body, { size: box.size, at: box.at, material: box.material, surface: box.surface, conveyor: box.conveyor });
  addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho, 0.006, p.largo), at: [0, TOP + 0.002, 0], tag: 'corriente' });
  const stones = Math.max(2, Math.round(p.largo / 0.7));
  for (let i = 0; i < stones; i++) {
    for (const sign of [-1, 1]) {
      const r = 0.05 + ((i * 7 + (sign > 0 ? 3 : 0)) % 5) * 0.012;
      const z = -p.largo / 2 + (p.largo / stones) * (i + 0.3 + ((i * 3) % 4) * 0.12);
      addDecoration(body, { geometry: new THREE.DodecahedronGeometry(r, 0).scale(1.3, 0.6, 1), at: [sign * (p.ancho / 2 - r * 0.8), TOP + r * 0.2, z], tag: 'roca' });
    }
  }
}

// Mesa de forja (prompt 23b): el MISMO colisionador que la cinta (sin dibujo) y, encima, una losa de hierro oscura,
// cuatro barras de hierro al rojo (tag 'peligro', ámbar) y la tira central con la textura que avanza (tag 'cinta')
function buildForgeTable(body, p, box) {
  addCollider(body, { size: box.size, at: box.at, material: box.material, surface: box.surface, conveyor: box.conveyor });
  addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho, 0.012, p.largo), at: [0, TOP - 0.005, 0], tag: 'hierro' });
  const bars = Math.max(2, Math.round(p.largo / 0.45));
  for (let i = 0; i < bars; i++) {
    const z = -p.largo / 2 + (p.largo * (i + 0.5)) / bars;
    addDecoration(body, { geometry: new THREE.BoxGeometry(p.ancho - 0.2, 0.008, 0.07), at: [0, TOP - 0.0005, z], tag: 'peligro' });
  }
  addDecoration(body, { geometry: new THREE.BoxGeometry(0.28, 0.006, p.largo - 0.1), at: [0, TOP + 0.001, 0], tag: 'cinta' });
  for (const sx of [-1, 1]) {
    addDecoration(body, { geometry: new THREE.BoxGeometry(0.06, 0.03, p.largo), at: [sx * (p.ancho / 2 - 0.03), TOP - 0.01, 0], tag: 'sillar' });
  }
}
