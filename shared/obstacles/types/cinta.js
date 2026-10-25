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
import { createBody, addBox, addDecoration } from '../parts.js';

const TOP = 0.003;
const THICKNESS = 0.06;

export default {
  params: {
    velocidadCinta: { default: 2, min: 0.2, max: 8 }, // m/s
    arrastre: { default: 4, min: 0.5, max: 30 }, // m/s²: lo deprisa que coge la bola su velocidad
    ancho: { default: 1.9, min: 0.4, max: TILE_SIZE * 3 },
    largo: { default: 1.9, min: 0.4, max: TILE_SIZE * 4 },
  },

  build(p) {
    const cinta = createBody(false);
    addBox(cinta, {
      size: [p.ancho, THICKNESS, p.largo],
      at: [0, TOP - THICKNESS / 2, 0],
      tag: 'cinta',
      material: 'goma',
      surface: 'suelo',
      conveyor: { speed: p.velocidadCinta, drag: p.arrastre },
    });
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
