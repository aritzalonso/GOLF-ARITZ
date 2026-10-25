// Puerta: un bloque de pared a pared que SUBE desde el suelo y cierra el paso a intervalos.
//
// Abierta, queda escondida justo por debajo del césped; cerrada, asoma 45 cm (más que la bola).
// Sube desde abajo a propósito: así nunca puede aplastar una bola contra el suelo; como mucho
// la levanta y la bola cae a un lado.
//
// Ciclo: abierta (tiempoAbierta) → sube → cerrada (tiempoCerrada) → baja → …

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addCylinder, addStripedBox, addDecoration, ease } from '../parts.js';

const HEIGHT = 0.45;
const THICKNESS = 0.22;
const HIDDEN = 0.01; // abierta, la parte de arriba queda 1 cm bajo el suelo
const TRAVEL = HEIGHT + HIDDEN;
const POST_X = TILE_SIZE / 2 + WALL_THICKNESS / 2;

// Altura de la parte de arriba del bloque en el instante t (de −HIDDEN a HEIGHT)
export function doorTop(p, t) {
  const move = TRAVEL / p.velocidad; // segundos que tarda en subir o bajar
  const period = p.tiempoAbierta + move + p.tiempoCerrada + move;
  let u = ((t % period) + period) % period;
  let closed; // 0 = abierta, 1 = cerrada
  if (u < p.tiempoAbierta) closed = 0;
  else if ((u -= p.tiempoAbierta) < move) closed = ease(u / move);
  else if ((u -= move) < p.tiempoCerrada) closed = 1;
  else closed = 1 - ease((u - p.tiempoCerrada) / move);
  return -HIDDEN + TRAVEL * closed;
}

export default {
  params: {
    tiempoAbierta: { default: 2, min: 0.3, max: 20 }, // segundos
    tiempoCerrada: { default: 2, min: 0.3, max: 20 },
    velocidad: { default: 0.8, min: 0.1, max: 5 }, // m/s al subir y al bajar
  },

  build() {
    // Postes a los lados, sobre las paredes, con una luz arriba (solo decoración)
    const marco = createBody(false);
    for (const sign of [-1, 1]) {
      addCylinder(marco, { radius: 0.06, height: 0.7, at: [sign * POST_X, 0.35, 0], tag: 'metal', solid: false });
      addDecoration(marco, { geometry: new THREE.SphereGeometry(0.08, 16, 10), at: [sign * POST_X, 0.74, 0], tag: 'acento' });
    }

    // El bloque: su origen es la parte de arriba (así pose solo mueve en Y)
    const bloque = createBody(true);
    addStripedBox(bloque, {
      size: [TILE_SIZE, HEIGHT, THICKNESS],
      at: [0, -HEIGHT / 2, 0],
      tags: ['rojo', 'blanco'],
      stripe: 0.25,
      round: 0.02,
    });
    return { cuerpos: { marco, bloque } };
  },

  pose(p, t) {
    return { bloque: { position: [0, doorTop(p, t), 0], rotation: [0, 0, 0, 1] } };
  },
};
