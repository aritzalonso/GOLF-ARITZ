// Molino: una casita que ocupa todo el ancho de la casilla, con un túnel en la base por el que
// pasa la bola, y unas aspas grandes delante que giran y tapan el túnel a ratos.
//
// Ejes locales (rot 0): la bola llega desde el sur (+Z) y cruza hacia el norte (−Z).
// Las aspas están delante de la fachada sur, separadas 30 cm (más que la bola: 20 cm), así la
// bola nunca queda apretada entre un aspa y la fachada.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addBox, addCylinder, addDecoration, axisRotation } from '../parts.js';

const HALF = TILE_SIZE / 2;
const DEPTH = 0.9; // fondo de la casa
const TUNNEL_WIDTH = 0.6;
const TUNNEL_HEIGHT = 0.4;
const HOUSE_HEIGHT = 1.2;
const HUB = [0, 0.85, DEPTH / 2 + 0.3]; // centro de las aspas
const BLADE = { from: 0.08, to: 0.8, width: 0.17, thickness: 0.04 }; // la punta pasa a 5 cm del suelo

export default {
  params: {
    velocidad: { default: 0.25, min: 0.02, max: 2 }, // vueltas por segundo
    aspas: { default: 4, min: 2, max: 8, integer: true },
    sentido: { default: 1, options: [1, -1] }, // 1 = horario visto desde el sur
    // Prompt 15: 'noria' (rueda de madera con palas, casa de piedra). Misma física: las palas
    // chocan con las mismas cajas que las aspas; el aro y los radios solo se ven
    aspecto: { default: 'molino', options: ['molino', 'noria'] },
  },

  build(p) {
    const wheel = p.aspecto === 'noria';
    const wallTag = wheel ? 'sillar' : 'muro';
    const casa = createBody(false);
    const side = (HALF - TUNNEL_WIDTH / 2) / 2; // medio ancho de cada bloque lateral
    // Tres bloques sólidos dejan el túnel en medio
    for (const sign of [-1, 1]) {
      addBox(casa, { size: [side * 2, HOUSE_HEIGHT, DEPTH], at: [sign * (TUNNEL_WIDTH / 2 + side), HOUSE_HEIGHT / 2, 0], tag: wallTag });
    }
    addBox(casa, {
      size: [TUNNEL_WIDTH, HOUSE_HEIGHT - TUNNEL_HEIGHT, DEPTH],
      at: [0, (HOUSE_HEIGHT + TUNNEL_HEIGHT) / 2, 0],
      tag: wallTag,
    });
    // Tejado a dos aguas, marcos del túnel, ventana redonda y eje de las aspas (solo se ven).
    // El tejado es un prisma triangular (un cilindro de 3 lados tumbado a lo largo de X, con un
    // vértice arriba). Casi no sobresale por delante, para no cruzarse con las aspas.
    const ROOF_R = 0.6; // radio del triángulo: base de ~1,04 m y 0,9 m de alto
    addDecoration(casa, {
      geometry: new THREE.CylinderGeometry(ROOF_R, ROOF_R, TILE_SIZE + 0.2, 3, 1, false, Math.PI / 2),
      at: [0, HOUSE_HEIGHT + ROOF_R / 2, 0],
      rotation: axisRotation('z', Math.PI / 2),
      tag: 'tejado',
    });
    for (const z of [DEPTH / 2 + 0.01, -DEPTH / 2 - 0.01]) {
      addDecoration(casa, { geometry: new THREE.BoxGeometry(TUNNEL_WIDTH + 0.12, 0.06, 0.03), at: [0, TUNNEL_HEIGHT + 0.03, z], tag: 'madera' });
      for (const sign of [-1, 1]) {
        addDecoration(casa, { geometry: new THREE.BoxGeometry(0.06, TUNNEL_HEIGHT, 0.03), at: [sign * (TUNNEL_WIDTH / 2 + 0.03), TUNNEL_HEIGHT / 2, z], tag: 'madera' });
      }
    }
    addDecoration(casa, {
      geometry: new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20),
      at: [0, 0.85, -DEPTH / 2 - 0.015],
      rotation: axisRotation('x', Math.PI / 2),
      tag: wheel ? 'maderaOscura' : 'ventana',
    });
    addCylinder(casa, {
      radius: 0.035,
      height: HUB[2] - DEPTH / 2,
      at: [0, HUB[1], (HUB[2] + DEPTH / 2) / 2],
      rotation: axisRotation('x', Math.PI / 2),
      tag: 'metal',
      solid: false,
    });

    // Aspas: giran alrededor del eje Z (el del camino), con centro en HUB
    const aspas = createBody(true);
    addCylinder(aspas, { radius: 0.1, height: 0.08, rotation: axisRotation('x', Math.PI / 2), tag: 'acento', solid: false });
    const length = BLADE.to - BLADE.from;
    const middle = (BLADE.from + BLADE.to) / 2;
    for (let i = 0; i < p.aspas; i++) {
      const angle = (2 * Math.PI * i) / p.aspas;
      const rotation = axisRotation('z', angle);
      // Con angle = 0 el aspa apunta hacia abajo (−Y); al girar, el centro se mueve con ella
      const at = [Math.sin(angle) * middle, -Math.cos(angle) * middle, 0];
      addBox(aspas, { size: [BLADE.width, length, BLADE.thickness], at, rotation, tag: wheel ? 'maderaOscura' : 'aspa', round: 0.015 });
      addDecoration(aspas, { geometry: new THREE.BoxGeometry(0.03, length, BLADE.thickness + 0.01), at, rotation, tag: wheel ? 'hierro' : 'madera' });
    }
    if (wheel) {
      // Aros de la rueda (solo se ven). El de fuera, a 0,62 m del eje: por abajo pasa a 23 cm del
      // suelo, por encima de la bola (20 cm), así nunca parece que la bola lo atraviesa
      for (const radius of [0.62, 0.36]) {
        addDecoration(aspas, { geometry: new THREE.TorusGeometry(radius, 0.025, 6, 32), tag: 'madera' });
      }
    }
    return { cuerpos: { casa, aspas } };
  },

  pose(p, t) {
    const angle = -p.sentido * 2 * Math.PI * p.velocidad * t;
    return { aspas: { position: HUB, rotation: axisRotation('z', angle) } };
  },
};
