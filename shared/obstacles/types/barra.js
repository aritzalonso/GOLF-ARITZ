// Barra giratoria: un poste en el centro de la casilla y una barra a ras de suelo que gira y
// barre la pieza, empujando a la bola que pille en su camino.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addCylinder, addStripedBox, addCollider, addDecoration, axisRotation } from '../parts.js';

const BAR_HEIGHT = 0.12; // alto de la barra
const BAR_Y = 0.1; // altura de su centro: de 4 a 16 cm sobre el suelo (la bola no pasa por debajo)

export default {
  params: {
    velocidad: { default: 0.3, min: 0.02, max: 2 }, // vueltas por segundo
    largo: { default: 1.8, min: 0.4, max: TILE_SIZE - 0.2 }, // de punta a punta (m)
    sentido: { default: 1, options: [1, -1] }, // 1 = horario visto desde arriba
    // Prompt 23a: 'lanza' = una lanza de torneo (asta, punta de hierro y banderín); choca igual
    aspecto: { default: 'barra', options: ['barra', 'lanza'] },
  },

  build(p) {
    if (p.aspecto === 'lanza') return buildLance(p);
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

// Lanza de torneo (prompt 23a): el mismo poste y la misma caja fina a ras de suelo (addCollider), pero se
// ve un soporte de madera con un escudo y, girando, una lanza con punta de hierro y un banderín rojo
function buildLance(p) {
  const poste = createBody(false);
  addCylinder(poste, { radius: 0.07, height: 0.32, at: [0, 0.16, 0], tag: 'maderaOscura' });
  addDecoration(poste, { geometry: new THREE.BoxGeometry(0.2, 0.26, 0.04), at: [0, 0.42, 0], tag: 'rojo' }); // escudo
  addDecoration(poste, { geometry: new THREE.BoxGeometry(0.2, 0.05, 0.045), at: [0, 0.44, 0], tag: 'acento' });

  const barra = createBody(true);
  addCollider(barra, { size: [p.largo, BAR_HEIGHT, 0.09], at: [0, BAR_Y, 0], round: 0.03 });
  const half = p.largo / 2;
  addDecoration(barra, { geometry: new THREE.CylinderGeometry(0.035, 0.05, p.largo - 0.3, 8).rotateZ(Math.PI / 2), at: [-0.1, BAR_Y, 0], tag: 'maderaOscura' }); // asta
  addDecoration(barra, { geometry: new THREE.ConeGeometry(0.06, 0.3, 8).rotateZ(-Math.PI / 2), at: [half - 0.15, BAR_Y, 0], tag: 'hierro' }); // punta
  addDecoration(barra, { geometry: new THREE.BoxGeometry(0.3, 0.14, 0.015), at: [-half + 0.5, BAR_Y + 0.1, 0], tag: 'rojo' }); // banderín
  addDecoration(barra, { geometry: new THREE.BoxGeometry(0.12, 0.1, 0.1), at: [-half + 0.12, BAR_Y, 0], tag: 'acento' }); // contrapeso
  return { cuerpos: { poste, barra } };
}
