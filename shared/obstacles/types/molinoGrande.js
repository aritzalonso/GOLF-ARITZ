// Molino grande (prompt 18a, Valle de los Molinos): un molino enorme, pieza central de un hoyo. Una
// base de piedra que ocupa todo el ancho de la casilla, con un túnel por el que pasa la bola, una
// torre encalada de varios metros encima y CUATRO ASPAS GIGANTES delante, que giran despacio y, al
// pasar por abajo, tapan la boca del túnel.
//
// Ejes locales (rot 0): la bola llega desde el sur (+Z) y cruza hacia el norte (−Z).
// - Las aspas giran en un plano 30 cm por delante de la fachada sur (más que la bola, 20 cm): la bola
//   nunca queda apretada entre un aspa y la fachada. La punta pasa a 5 cm del suelo.
// - Abajo, un aspa barre solo el centro de la casilla (|x| < 1 m): no toca las casillas de al lado.
// - Solo choca la base (hasta 1,2 m) y las aspas; la torre, el tejado y el resto solo se ven.
// - Un aspa tapa el túnel ~1/4 del tiempo (con 4 aspas): con velocidad 0,07 vueltas/s pasa una cada
//   3,6 s y deja el túnel libre ~2,7 s.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addBox, addCylinder, addDecoration, axisRotation } from '../parts.js';

const HALF = TILE_SIZE / 2;
const DEPTH = 1.6; // fondo de la base
const TUNNEL_WIDTH = 0.6;
const TUNNEL_HEIGHT = 0.42;
const BASE_HEIGHT = 1.2;
const TOWER = { bottom: 0.9, top: 0.72, height: 4.6, sides: 8 }; // torre octogonal sobre la base (no sale de la casilla)
const SAIL = { from: 0.25, to: 3.2, width: 0.5, thickness: 0.06 };
const HUB_Y = SAIL.to + 0.05; // la punta pasa a 5 cm del suelo
const HUB_Z = TOWER.bottom * Math.cos(Math.PI / TOWER.sides) + 0.08 + 0.3; // 30 cm por delante de la torre
const HUB = [0, HUB_Y, HUB_Z];

export default {
  params: {
    velocidad: { default: 0.07, min: 0.02, max: 0.3 }, // vueltas por segundo
    sentido: { default: 1, options: [1, -1] }, // 1 = horario visto desde el sur
  },

  build() {
    const casa = createBody(false);
    // Base de piedra: dos bloques a los lados del túnel y el dintel encima (chocan)
    const side = (HALF - TUNNEL_WIDTH / 2) / 2;
    for (const sign of [-1, 1]) {
      addBox(casa, { size: [side * 2, BASE_HEIGHT, DEPTH], at: [sign * (TUNNEL_WIDTH / 2 + side), BASE_HEIGHT / 2, 0], tag: 'sillar', material: 'piedra' });
    }
    addBox(casa, { size: [TUNNEL_WIDTH, BASE_HEIGHT - TUNNEL_HEIGHT, DEPTH], at: [0, (BASE_HEIGHT + TUNNEL_HEIGHT) / 2, 0], tag: 'sillar', material: 'piedra' });
    // Marco de madera de la boca del túnel, por las dos caras (solo se ve)
    for (const z of [DEPTH / 2 + 0.015, -DEPTH / 2 - 0.015]) {
      addDecoration(casa, { geometry: new THREE.BoxGeometry(TUNNEL_WIDTH + 0.16, 0.08, 0.03), at: [0, TUNNEL_HEIGHT + 0.04, z], tag: 'madera' });
      for (const sign of [-1, 1]) {
        addDecoration(casa, { geometry: new THREE.BoxGeometry(0.08, TUNNEL_HEIGHT, 0.03), at: [sign * (TUNNEL_WIDTH / 2 + 0.04), TUNNEL_HEIGHT / 2, z], tag: 'madera' });
      }
    }
    // Torre octogonal encalada, tejado cónico y galería de madera (solo se ven)
    const towerGeometry = new THREE.CylinderGeometry(TOWER.top, TOWER.bottom, TOWER.height, TOWER.sides, 1).rotateY(Math.PI / TOWER.sides);
    addDecoration(casa, { geometry: towerGeometry, at: [0, BASE_HEIGHT + TOWER.height / 2, 0], tag: 'muro' });
    addDecoration(casa, { geometry: new THREE.ConeGeometry(TOWER.top + 0.35, 1.5, TOWER.sides).rotateY(Math.PI / TOWER.sides), at: [0, BASE_HEIGHT + TOWER.height + 0.75, 0], tag: 'tejado' });
    addDecoration(casa, { geometry: new THREE.CylinderGeometry(TOWER.bottom + 0.25, TOWER.bottom + 0.25, 0.08, TOWER.sides).rotateY(Math.PI / TOWER.sides), at: [0, BASE_HEIGHT + 1.3, 0], tag: 'madera' });
    // Ventanas a varias alturas
    for (const [y, angle] of [[2.2, 0.4], [3.3, -0.5], [4.3, 0.2]]) {
      const r = TOWER.bottom - ((y - BASE_HEIGHT) / TOWER.height) * (TOWER.bottom - TOWER.top) + 0.01;
      addDecoration(casa, {
        geometry: new THREE.BoxGeometry(0.28, 0.4, 0.04),
        at: [Math.sin(angle) * r, y, Math.cos(angle) * r],
        rotation: axisRotation('y', angle),
        tag: 'ventana',
      });
    }
    // Eje de las aspas, desde la torre
    addCylinder(casa, {
      radius: 0.09,
      height: 0.5,
      at: [0, HUB_Y, HUB_Z - 0.25],
      rotation: axisRotation('x', Math.PI / 2),
      tag: 'metal',
      solid: false,
    });

    // Aspas: giran alrededor del eje Z (el del camino), con centro en HUB. Cada una choca como una
    // caja (el larguero y la tela juntos); el entramado solo se ve
    const aspas = createBody(true);
    addCylinder(aspas, { radius: 0.22, height: 0.12, rotation: axisRotation('x', Math.PI / 2), tag: 'acento', solid: false });
    const length = SAIL.to - SAIL.from;
    const middle = (SAIL.from + SAIL.to) / 2;
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i;
      const rotation = axisRotation('z', angle);
      const along = (r) => [Math.sin(angle) * r, -Math.cos(angle) * r, 0]; // con angle 0, hacia abajo
      addBox(aspas, { size: [SAIL.width, length, SAIL.thickness], at: along(middle), rotation, tag: 'aspa', round: 0.02 });
      // Larguero y travesaños de madera, un poco por delante de la tela
      addDecoration(aspas, { geometry: new THREE.BoxGeometry(0.07, SAIL.to, 0.07), at: [...along(SAIL.to / 2).slice(0, 2), 0.05], rotation, tag: 'madera' });
      for (let k = 1; k <= 6; k++) {
        const r = SAIL.from + (length * k) / 6.5;
        addDecoration(aspas, { geometry: new THREE.BoxGeometry(SAIL.width + 0.06, 0.035, 0.035), at: [...along(r).slice(0, 2), 0.05], rotation, tag: 'madera' });
      }
    }
    return { cuerpos: { casa, aspas } };
  },

  pose(p, t) {
    const angle = -p.sentido * 2 * Math.PI * p.velocidad * t;
    return { aspas: { position: HUB, rotation: axisRotation('z', angle) } };
  },
};
