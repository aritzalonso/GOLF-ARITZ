// Acelerador: placa en el suelo con flechas. Cuando la bola pasa por encima, su velocidad en la
// dirección de las flechas (el norte local) pasa a ser AL MENOS "velocidad"; si ya iba más rápida,
// no la frena. La velocidad hacia los lados no se toca.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addDecoration, addZone } from '../parts.js';

export default {
  params: {
    velocidad: { default: 6, min: 1, max: 20 }, // m/s
    enfriamiento: { default: 0.5, min: 0, max: 5 }, // segundos antes de poder volver a actuar
    ancho: { default: 1.2, min: 0.3, max: TILE_SIZE },
    largo: { default: 1.2, min: 0.3, max: TILE_SIZE * 2 },
  },

  build(p) {
    const placa = createBody(false);
    // Marco metálico finito y las flechas encima (la bola rueda por el suelo, debajo)
    addDecoration(placa, { geometry: new THREE.BoxGeometry(p.ancho + 0.08, 0.006, p.largo + 0.08), at: [0, 0.001, 0], tag: 'metal' });
    addDecoration(placa, {
      geometry: new THREE.PlaneGeometry(p.ancho, p.largo).rotateX(-Math.PI / 2), // las flechas miran al norte
      at: [0, 0.0045, 0],
      tag: 'flechas',
    });
    addZone(placa, { size: [p.ancho, 0.3, p.largo], at: [0, 0.15, 0], action: 'impulsar' });
    return { cuerpos: { placa } };
  },

  pose() {
    return {}; // no se mueve (las flechas se animan solo en el dibujo)
  },

  actions: {
    impulsar({ params: p, obstacle, t, ball }) {
      if (!ball.cooldown(obstacle.id, p.enfriamiento)) return;
      const dir = obstacle.directionToWorld('placa', { x: 0, y: 0, z: -1 }, t);
      const v = ball.velocity();
      const along = v.x * dir.x + v.y * dir.y + v.z * dir.z;
      if (along >= p.velocidad) return; // ya va más rápida: no se frena
      const extra = p.velocidad - along;
      ball.setVelocity({ x: v.x + dir.x * extra, y: v.y + dir.y * extra, z: v.z + dir.z * extra });
      ball.emit('impulso');
    },
  },
};
