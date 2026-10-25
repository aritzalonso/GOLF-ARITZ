// Trampolín: placa elástica en el suelo. Si la bola cae o rueda encima, sale lanzada con un vector
// fijo: "fuerza" (m/s) con "angulo" (grados sobre el horizonte). La dirección horizontal es la que
// llevaba la bola (direccion: 'bola') o siempre el norte local del trampolín ('fija').

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addDecoration, addZone } from '../parts.js';

export default {
  params: {
    angulo: { default: 50, min: 10, max: 85 }, // grados sobre el horizonte
    fuerza: { default: 6, min: 1, max: 15 }, // m/s
    direccion: { default: 'bola', options: ['bola', 'fija'] },
    enfriamiento: { default: 0.6, min: 0, max: 5 },
    ancho: { default: 1, min: 0.3, max: TILE_SIZE },
    largo: { default: 1, min: 0.3, max: TILE_SIZE },
  },

  build(p) {
    const placa = createBody(false);
    // Marco y lona elástica (muy finos: la bola rueda por el suelo)
    addDecoration(placa, { geometry: new THREE.BoxGeometry(p.ancho + 0.1, 0.012, p.largo + 0.1), at: [0, 0.003, 0], tag: 'metal' });
    addDecoration(placa, { geometry: new THREE.BoxGeometry(p.ancho, 0.012, p.largo), at: [0, 0.005, 0], tag: 'trampolin' });
    // Muelles en las esquinas (decoración)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addDecoration(placa, {
          geometry: new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8),
          at: [sx * (p.ancho / 2 + 0.02), 0.015, sz * (p.largo / 2 + 0.02)],
          tag: 'acento',
        });
      }
    }
    addZone(placa, { size: [p.ancho, 0.3, p.largo], at: [0, 0.15, 0], action: 'lanzar' });
    return { cuerpos: { placa } };
  },

  pose() {
    return {};
  },

  actions: {
    lanzar({ params: p, obstacle, t, ball }) {
      if (!ball.cooldown(obstacle.id, p.enfriamiento)) return;
      const v = ball.velocity();
      const horizontal = Math.hypot(v.x, v.z);
      let dir;
      if (p.direccion === 'bola' && horizontal > 0.05) dir = { x: v.x / horizontal, z: v.z / horizontal };
      else {
        const north = obstacle.directionToWorld('placa', { x: 0, y: 0, z: -1 }, t);
        dir = { x: north.x, z: north.z };
      }
      const angle = (p.angulo * Math.PI) / 180;
      const flat = p.fuerza * Math.cos(angle);
      // Sin giro: así el salto es exactamente el mismo venga como venga la bola
      ball.setVelocity({ x: dir.x * flat, y: p.fuerza * Math.sin(angle), z: dir.z * flat }, true);
      ball.emit('salto');
    },
  },
};
