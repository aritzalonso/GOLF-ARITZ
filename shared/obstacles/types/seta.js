// Seta de pinball: un tallo redondo con un sombrero grande. Al chocar con el tallo, la bola sale
// reflejada con velocidad = max(velocidad de entrada × rebote, impulsoMinimo): aunque llegue
// despacio, sale disparada. El sombrero está por encima de la bola (solo se ve) y el cliente lo
// "aplasta" un momento al recibir el evento.

import * as THREE from 'three';
import { createBody, addCylinder, addDecoration } from '../parts.js';

export default {
  params: {
    radio: { default: 0.18, min: 0.08, max: 0.5 }, // radio del tallo (m)
    altura: { default: 0.32, min: 0.22, max: 1 },
    rebote: { default: 1.2, min: 0.3, max: 3 },
    impulsoMinimo: { default: 4, min: 0, max: 15 }, // m/s
    enfriamiento: { default: 0.1, min: 0, max: 2 },
  },

  build(p) {
    const seta = createBody(false);
    addCylinder(seta, { radius: p.radio, height: p.altura, at: [0, p.altura / 2, 0], tag: 'tallo', material: 'goma', action: 'rebotar', segments: 20 });
    // Sombrero: media esfera con lunares
    const capRadius = p.radio * 1.9;
    addDecoration(seta, {
      geometry: new THREE.SphereGeometry(capRadius, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1),
      at: [0, p.altura - 0.02, 0],
      tag: 'sombrero',
    });
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      addDecoration(seta, {
        geometry: new THREE.SphereGeometry(capRadius * 0.17, 10, 6),
        at: [Math.cos(angle) * capRadius * 0.62, p.altura - 0.02 + capRadius * 0.46, Math.sin(angle) * capRadius * 0.62],
        tag: 'lunares',
      });
    }
    return { cuerpos: { seta } };
  },

  pose() {
    return {};
  },

  actions: {
    rebotar({ params: p, obstacle, contact, ball }) {
      if (!ball.cooldown(obstacle.id, p.enfriamiento)) return;
      // Normal del choque en horizontal (desde la seta hacia la bola)
      const nLength = Math.hypot(contact.normal.x, contact.normal.z);
      if (nLength < 1e-6) return;
      const n = { x: contact.normal.x / nLength, z: contact.normal.z / nLength };
      const before = ball.velocityBefore();
      const into = before.x * n.x + before.z * n.z;
      // Reflejo de la velocidad de entrada sobre la normal
      let out = { x: before.x - 2 * into * n.x, z: before.z - 2 * into * n.z };
      let size = Math.hypot(out.x, out.z);
      if (size < 1e-6 || out.x * n.x + out.z * n.z <= 0) {
        out = n; // llegaba parada o rozando: sale hacia fuera
        size = 1;
      }
      const speed = Math.max(Math.hypot(before.x, before.z) * p.rebote, p.impulsoMinimo);
      ball.setVelocity({ x: (out.x / size) * speed, y: ball.velocity().y, z: (out.z / size) * speed });
      ball.emit('rebote');
    },
  },
};
