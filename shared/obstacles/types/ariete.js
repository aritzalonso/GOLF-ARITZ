// Ariete (prompt 15): un tronco con cabeza de hierro colgado de dos cadenas que se balancea A LO
// LARGO del camino (el péndulo va de lado a lado). Empuja la bola hacia delante o hacia atrás según
// cuándo pases.
//
// Ejes locales (rot 0): el camino va de sur a norte y el tronco (a lo largo del camino) oscila
// entre el norte y el sur. Cuelga de dos cadenas paralelas (un paralelogramo): el tronco NO gira,
// solo se traslada por un arco. En el centro pasa a 3 cm del suelo y al alejarse SUBE, así que
// nunca puede apretar la bola contra el suelo; a los lados no hay nada (las paredes están lejos).

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addBox, addCylinder, addCylinderCollider, addDecoration, axisRotation } from '../parts.js';

const POST_X = TILE_SIZE / 2 + WALL_THICKNESS / 2;
const RADIUS = 0.13; // del tronco
const LENGTH = 1.0; // del tronco
const CHAIN = 1.1; // de la viga al eje del tronco
const CLEARANCE = 0.03; // en el centro, del suelo a la parte de abajo del tronco
const PIVOT_Y = CHAIN + RADIUS + CLEARANCE;
const CHAIN_Z = 0.32; // las cadenas cuelgan a ±esto del centro del tronco

export const ramAngle = (p, t) => ((p.amplitud * Math.PI) / 180) * Math.sin((2 * Math.PI * t) / p.periodo);

export default {
  params: {
    amplitud: { default: 35, min: 10, max: 55 }, // grados hacia cada lado
    periodo: { default: 2.6, min: 1, max: 8 }, // segundos de una oscilación completa
    // Prompt 23b: 'carro' = una carreta de mercado baja (caja de tablones, ruedas y un saco) que va y viene.
    // Choca con el mismo cilindro que el tronco
    aspecto: { default: 'ariete', options: ['ariete', 'carro'] },
  },

  build(p) {
    if (p.aspecto === 'carro') return buildCart();
    // Pórtico: dos postes sobre las paredes y una viga de lado a lado, con otra corta a lo largo
    // del camino de la que cuelgan las cadenas
    const marco = createBody(false);
    for (const sign of [-1, 1]) {
      addBox(marco, { size: [0.14, PIVOT_Y + 0.1, 0.14], at: [sign * POST_X, (PIVOT_Y + 0.1) / 2, 0], tag: 'maderaOscura' });
    }
    addBox(marco, { size: [POST_X * 2 + 0.2, 0.12, 0.14], at: [0, PIVOT_Y + 0.08, 0], tag: 'maderaOscura', round: 0.02 });
    addDecoration(marco, { geometry: new THREE.BoxGeometry(0.1, 0.08, CHAIN_Z * 2 + 0.16), at: [0, PIVOT_Y + 0.0, 0], tag: 'maderaOscura' });

    // El tronco: su origen es su centro (pose lo mueve por el arco, sin girarlo)
    const tronco = createBody(true);
    addCylinder(tronco, { radius: RADIUS, height: LENGTH, rotation: axisRotation('x', Math.PI / 2), tag: 'maderaOscura', segments: 12 });
    // Cabeza de hierro en las dos puntas y argollas de las cadenas (solo se ven)
    for (const sign of [-1, 1]) {
      addDecoration(tronco, { geometry: new THREE.CylinderGeometry(RADIUS + 0.015, RADIUS + 0.015, 0.1, 12), at: [0, 0, sign * (LENGTH / 2 - 0.05)], rotation: axisRotation('x', Math.PI / 2), tag: 'hierro' });
      addDecoration(tronco, { geometry: new THREE.TorusGeometry(RADIUS + 0.01, 0.015, 6, 14), at: [0, 0, sign * CHAIN_Z], tag: 'hierro' });
    }

    // Cadenas: cada una gira alrededor de su punto de la viga con el mismo ángulo (solo se ven:
    // cuerpos fijos sin colisionador, que el cliente mueve con pose)
    const cuerpos = { marco, tronco };
    for (const name of ['cadenaN', 'cadenaS']) {
      const chain = createBody(false);
      const links = 16;
      for (let i = 0; i < links; i++) {
        const link = new THREE.TorusGeometry(0.024, 0.008, 4, 8).scale(1, 1.5, 1);
        addDecoration(chain, { geometry: link, at: [0, -((i + 0.5) * (CHAIN - RADIUS)) / links, 0], rotation: axisRotation('y', i % 2 ? Math.PI / 2 : 0), tag: 'cadena' });
      }
      cuerpos[name] = chain;
    }
    return { cuerpos };
  },

  pose(p, t) {
    const angle = ramAngle(p, t);
    // Un péndulo de largo CHAIN que gira en X: el centro del tronco va a (0, −cos, −sen) × CHAIN
    const rotation = axisRotation('x', angle);
    const y = PIVOT_Y - CHAIN * Math.cos(angle);
    const z = -CHAIN * Math.sin(angle);
    return {
      tronco: { position: [0, y, z], rotation: [0, 0, 0, 1] },
      cadenaN: { position: [0, PIVOT_Y, -CHAIN_Z], rotation },
      cadenaS: { position: [0, PIVOT_Y, CHAIN_Z], rotation },
    };
  },
};

// Carreta de mercado (prompt 23b): el MISMO pórtico, el MISMO cilindro de colisión y las mismas cadenas (cuerpos
// fijos que se mueven con pose, sin eslabones), pero se ve una caja de tablones con dos ruedas por lado y un saco
// encima. Todo lo que roza el suelo cabe dentro del cilindro del tronco (radio 13 cm)
function buildCart() {
  const marco = createBody(false);
  for (const sign of [-1, 1]) {
    addBox(marco, { size: [0.14, PIVOT_Y + 0.1, 0.14], at: [sign * POST_X, (PIVOT_Y + 0.1) / 2, 0], tag: 'maderaOscura' });
  }
  addBox(marco, { size: [POST_X * 2 + 0.2, 0.12, 0.14], at: [0, PIVOT_Y + 0.08, 0], tag: 'maderaOscura', round: 0.02 });
  addDecoration(marco, { geometry: new THREE.BoxGeometry(0.1, 0.08, CHAIN_Z * 2 + 0.16), at: [0, PIVOT_Y + 0.0, 0], tag: 'maderaOscura' });
  const tronco = createBody(true);
  addCylinderCollider(tronco, { radius: RADIUS, height: LENGTH, rotation: axisRotation('x', Math.PI / 2) });
  addDecoration(tronco, { geometry: new THREE.BoxGeometry(0.3, 0.2, LENGTH), at: [0, 0.02, 0], tag: 'madera' });
  addDecoration(tronco, { geometry: new THREE.BoxGeometry(0.34, 0.04, LENGTH + 0.04), at: [0, 0.14, 0], tag: 'maderaOscura' });
  for (const sx of [-1, 1]) {
    for (const z of [-0.3, 0.3]) {
      addDecoration(tronco, { geometry: new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10).rotateZ(Math.PI / 2), at: [sx * 0.18, -0.03, z], tag: 'hierro' });
    }
  }
  addDecoration(tronco, { geometry: new THREE.SphereGeometry(0.15, 8, 6).scale(1, 0.7, 1.3), at: [0, 0.24, 0.1], tag: 'paja' });
  const cuerpos = { marco, tronco };
  for (const name of ['cadenaN', 'cadenaS']) cuerpos[name] = createBody(false);
  return { cuerpos };
}
