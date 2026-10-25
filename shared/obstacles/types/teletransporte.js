// Teletransporte: un portal (arco con un disco mágico). Los portales se enlazan por nombre:
//   { tipo: 'teletransporte', nombre: 'A', destino: 'B', ... }
//   { tipo: 'teletransporte', nombre: 'B', ... }               ← solo de salida (sin destino)
// La bola que cruza un portal con destino sale por el otro con la MISMA velocidad, pero expresada
// en los ejes del portal: si entra yendo hacia el norte local del primero, sale yendo hacia el
// norte local del segundo (girada según su orientación). Con "velocidadSalida" > 0, sale a esa
// velocidad. Al salir no se interpola (sube su contador de teletransportes) y durante
// "enfriamiento" segundos ningún portal la vuelve a mover (para que no rebote entre los dos).

import * as THREE from 'three';
import { BALL_RADIUS } from '../../constants.js';
import { createBody, addCylinder, addDecoration, addZone } from '../parts.js';

const HALF_WIDTH = 0.45;
const HEIGHT = 0.9;
const EXIT_DISTANCE = 0.35; // la bola aparece a esta distancia del plano del portal de salida

export default {
  params: {
    destino: { default: '', string: true }, // nombre del portal de salida ('' = solo de salida)
    velocidadSalida: { default: 0, min: 0, max: 30 }, // m/s (0 = conserva la que traía)
    enfriamiento: { default: 0.6, min: 0, max: 5 },
  },

  build() {
    const portal = createBody(false);
    for (const sign of [-1, 1]) {
      addCylinder(portal, { radius: 0.05, height: HEIGHT, at: [sign * HALF_WIDTH, HEIGHT / 2, 0], tag: 'portalMarco' });
    }
    addDecoration(portal, {
      geometry: new THREE.TorusGeometry(HALF_WIDTH, 0.05, 8, 24, Math.PI),
      at: [0, HEIGHT, 0],
      tag: 'portalMarco',
    });
    // El disco mágico (lo anima el cliente) y la zona que detecta a la bola
    addDecoration(portal, { geometry: new THREE.CircleGeometry(HALF_WIDTH - 0.04, 32), at: [0, HEIGHT * 0.55, 0], tag: 'portal' });
    addZone(portal, { size: [HALF_WIDTH * 2 - 0.12, 0.8, 0.12], at: [0, 0.4, 0], action: 'entrar' });
    return { cuerpos: { portal } };
  },

  pose() {
    return {};
  },

  actions: {
    entrar({ params: p, obstacle, t, ball }) {
      if (!p.destino) return; // portal solo de salida
      const target = ball.findObstacle(p.destino);
      if (!target || target.tipo !== 'teletransporte') return;
      if (!ball.cooldown('portal', p.enfriamiento)) return; // misma espera para todos los portales

      // Velocidad y posición en los ejes de este portal → en los del de salida
      const local = obstacle.directionToLocal('portal', ball.velocity(), t);
      let velocity = target.directionToWorld('portal', local, t);
      if (p.velocidadSalida > 0) {
        const size = Math.hypot(velocity.x, velocity.y, velocity.z);
        const forward = target.directionToWorld('portal', { x: 0, y: 0, z: -1 }, t);
        const dir = size > 0.01 ? { x: velocity.x / size, y: velocity.y / size, z: velocity.z / size } : forward;
        velocity = { x: dir.x * p.velocidadSalida, y: dir.y * p.velocidadSalida, z: dir.z * p.velocidadSalida };
      }
      const where = obstacle.toLocal('portal', ball.position(), t);
      const side = local.z <= 0 ? -1 : 1; // sale por el lado hacia el que iba
      const exit = target.toWorld('portal', { x: where.x, y: Math.max(where.y, BALL_RADIUS + 0.005), z: side * EXIT_DISTANCE }, t);
      ball.teleport(exit, velocity);
      ball.emit('teletransporte');
    },
  },
};
