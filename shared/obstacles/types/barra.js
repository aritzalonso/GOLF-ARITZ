// Barra giratoria: un poste en el centro de la casilla y una barra a ras de suelo que gira y
// barre la pieza, empujando a la bola que pille en su camino.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addCylinder, addStripedBox, addDecoration, axisRotation } from '../parts.js';

const BAR_HEIGHT = 0.12; // alto de la barra
const BAR_Y = 0.1; // altura de su centro: de 4 a 16 cm sobre el suelo (la bola no pasa por debajo)

export default {
  params: {
    velocidad: { default: 0.3, min: 0.02, max: 2 }, // vueltas por segundo
    largo: { default: 1.8, min: 0.4, max: TILE_SIZE - 0.2 }, // de punta a punta (m)
    sentido: { default: 1, options: [1, -1] }, // 1 = horario visto desde arriba
  },

  build(p) {
    const poste = createBody(false);
    addCylinder(poste, { radius: 0.07, height: 0.32, at: [0, 0.16, 0], tag: 'metal' });
    addDecoration(poste, { geometry: new THREE.SphereGeometry(0.09, 16, 10), at: [0, 0.33, 0], tag: 'acento' });

    const barra = createBody(true);
    addStripedBox(barra, {
      size: [p.largo, BAR_HEIGHT, 0.09],
      at: [0, BAR_Y, 0],
      tags: ['peligro', 'peligroOscuro'],
      stripe: 0.18,
      round: 0.03,
    });
    return { cuerpos: { poste, barra } };
  },

  pose(p, t) {
    // Giro alrededor del eje vertical (positivo = antihorario visto desde arriba)
    const angle = -p.sentido * 2 * Math.PI * p.velocidad * t;
    return { barra: { position: [0, 0, 0], rotation: axisRotation('y', angle) } };
  },
};
