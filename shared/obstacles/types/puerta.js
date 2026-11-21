// Puerta: un bloque de pared a pared que SUBE desde el suelo y cierra el paso a intervalos.
//
// Abierta, queda escondida justo por debajo del césped; cerrada, asoma 45 cm (más que la bola).
// Sube desde abajo a propósito: así nunca puede aplastar una bola contra el suelo; como mucho
// la levanta y la bola cae a un lado.
//
// Ciclo: abierta (tiempoAbierta) → sube → cerrada (tiempoCerrada) → baja → …

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addCylinder, addStripedBox, addDecoration, addCollider, ease } from '../parts.js';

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
    // Prompt 15: 'rastrillo' es una reja de hierro del castillo. Misma física (la misma caja)
    // Prompt 18b: 'compuerta' de la presa (tablones con marco de hierro, guías y torno). Misma física
    aspecto: { default: 'puerta', options: ['puerta', 'rastrillo', 'compuerta'] },
  },

  build(p) {
    if (p.aspecto === 'rastrillo') return buildPortcullis();
    if (p.aspecto === 'compuerta') return buildSluiceGate();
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

// Rastrillo (prompt 15): reja de barrotes de hierro con puntas, que sube por una ranura del suelo,
// y un portalón de piedra encima con el torno. Choca EXACTAMENTE como la puerta normal: la misma
// caja (los barrotes están más juntos que la bola, así que es como una pared).
// Sube desde abajo, como la puerta: si bajara desde arriba podría aplastar la bola.
const BAR_STEP = 0.1; // de barrote a barrote (la bola mide 0,2)
const BAR = 0.035;
const GATE_TOP = 1.05;

function buildPortcullis() {
  const marco = createBody(false);
  for (const sign of [-1, 1]) {
    addDecoration(marco, { geometry: new THREE.BoxGeometry(0.15, GATE_TOP, 0.34), at: [sign * POST_X, GATE_TOP / 2, 0], tag: 'sillar' });
  }
  addDecoration(marco, { geometry: new THREE.BoxGeometry(TILE_SIZE + 0.45, 0.22, 0.4), at: [0, GATE_TOP + 0.11, 0], tag: 'sillar' });
  // Torno con la cadena que sube la reja
  addDecoration(marco, { geometry: new THREE.CylinderGeometry(0.06, 0.06, TILE_SIZE * 0.7, 10), at: [0, GATE_TOP + 0.3, 0], rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2], tag: 'maderaOscura' });
  for (const sign of [-1, 1]) {
    addDecoration(marco, { geometry: new THREE.CylinderGeometry(0.012, 0.012, GATE_TOP - HEIGHT + 0.3, 6), at: [sign * 0.6, (GATE_TOP + 0.3 + HEIGHT) / 2, 0.06], tag: 'cadena' });
  }
  // La ranura del suelo por la que sale (un poco por encima del suelo, para que no parpadee)
  addDecoration(marco, { geometry: new THREE.PlaneGeometry(TILE_SIZE, THICKNESS + 0.04).rotateX(-Math.PI / 2), at: [0, 0.003, 0], tag: 'peligroOscuro' });

  const bloque = createBody(true);
  addCollider(bloque, { size: [TILE_SIZE, HEIGHT, THICKNESS], at: [0, -HEIGHT / 2, 0], round: 0.02 });
  const bars = Math.round(TILE_SIZE / BAR_STEP);
  for (let i = 0; i < bars; i++) {
    const x = -TILE_SIZE / 2 + BAR_STEP * (i + 0.5);
    addDecoration(bloque, { geometry: new THREE.BoxGeometry(BAR, HEIGHT - 0.05, BAR), at: [x, -HEIGHT / 2 - 0.025, 0], tag: 'hierro' });
    addDecoration(bloque, { geometry: new THREE.ConeGeometry(BAR * 0.75, 0.05, 4), at: [x, -0.025, 0], tag: 'hierro' });
  }
  for (const y of [-0.12, -0.33]) {
    addDecoration(bloque, { geometry: new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.035, THICKNESS * 0.9), at: [0, y, 0], tag: 'hierro' });
  }
  return { cuerpos: { marco, bloque } };
}

// Compuerta de la presa (prompt 18b): tablones de madera con flejes de hierro entre dos guías de piedra,
// y un torno arriba. Choca EXACTAMENTE como la puerta normal (la misma caja) y sube desde el suelo
const SLUICE_TOP = 0.9;
function buildSluiceGate() {
  const marco = createBody(false);
  for (const sign of [-1, 1]) {
    addDecoration(marco, { geometry: new THREE.BoxGeometry(0.16, SLUICE_TOP, 0.4), at: [sign * POST_X, SLUICE_TOP / 2, 0], tag: 'sillar' });
  }
  addDecoration(marco, { geometry: new THREE.BoxGeometry(TILE_SIZE + 0.4, 0.12, 0.16), at: [0, SLUICE_TOP + 0.06, 0], tag: 'maderaOscura' });
  addDecoration(marco, { geometry: new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateZ(Math.PI / 2), at: [POST_X - 0.05, SLUICE_TOP + 0.3, 0], tag: 'hierro' });
  addDecoration(marco, { geometry: new THREE.BoxGeometry(0.04, 0.3, 0.04), at: [POST_X - 0.08, SLUICE_TOP + 0.15, 0], tag: 'hierro' });
  addDecoration(marco, { geometry: new THREE.PlaneGeometry(TILE_SIZE, THICKNESS + 0.04).rotateX(-Math.PI / 2), at: [0, 0.003, 0], tag: 'peligroOscuro' });

  const bloque = createBody(true);
  addCollider(bloque, { size: [TILE_SIZE, HEIGHT, THICKNESS], at: [0, -HEIGHT / 2, 0], round: 0.02 });
  for (let i = 0; i < 4; i++) {
    addDecoration(bloque, { geometry: new THREE.BoxGeometry(TILE_SIZE - 0.02, HEIGHT / 4 - 0.012, THICKNESS), at: [0, -HEIGHT / 8 - (i * HEIGHT) / 4, 0], tag: i % 2 ? 'madera' : 'maderaOscura' });
  }
  for (const x of [-0.6, 0, 0.6]) {
    addDecoration(bloque, { geometry: new THREE.BoxGeometry(0.05, HEIGHT, THICKNESS + 0.02), at: [x, -HEIGHT / 2, 0], tag: 'hierro' });
  }
  return { cuerpos: { marco, bloque } };
}
