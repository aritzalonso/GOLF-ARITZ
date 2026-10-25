// Péndulo: un arco de madera sobre las paredes de la casilla y, colgando de él, una varilla con
// una bola grande (o un martillo) que oscila de lado a lado, cruzando el camino.
//
// Ejes locales (rot 0): el camino va de sur a norte y el péndulo se balancea de oeste a este.
// En los extremos la cabeza va alta (por encima de las paredes), así no aprieta la bola contra
// ellas: solo la golpea por el centro de la pieza.

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addBox, addCylinder, addSphere, addDecoration, axisRotation } from '../parts.js';

const POST_X = TILE_SIZE / 2 + WALL_THICKNESS / 2; // los postes se apoyan en las paredes
const BEAM_Y = 1.85;
const PIVOT = [0, 1.78, 0];
const LENGTH = 1.6; // del eje al centro de la cabeza (que pasa a 2 cm del suelo)

export default {
  params: {
    amplitud: { default: 55, min: 10, max: 80 }, // grados hacia cada lado
    periodo: { default: 2.4, min: 0.8, max: 8 }, // segundos de una oscilación completa
    cabeza: { default: 'bola', options: ['bola', 'martillo'] },
  },

  build(p) {
    const arco = createBody(false);
    for (const sign of [-1, 1]) {
      addCylinder(arco, { radius: 0.06, height: BEAM_Y, at: [sign * POST_X, BEAM_Y / 2, 0], tag: 'madera' });
    }
    addBox(arco, { size: [POST_X * 2 + 0.2, 0.12, 0.14], at: [0, BEAM_Y, 0], tag: 'madera', round: 0.02 });
    addDecoration(arco, {
      geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12),
      at: PIVOT,
      rotation: axisRotation('x', Math.PI / 2),
      tag: 'metal',
    });

    // El cuerpo móvil tiene su origen en el eje: todo cuelga hacia abajo (−Y)
    const pendulo = createBody(true);
    addBox(pendulo, { size: [0.05, LENGTH - 0.15, 0.05], at: [0, -(LENGTH - 0.15) / 2, 0], tag: 'metal' });
    if (p.cabeza === 'martillo') {
      addBox(pendulo, { size: [0.5, 0.26, 0.26], at: [0, -LENGTH - 0.03, 0], tag: 'peligro', round: 0.05 });
      addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.06, 0.28, 0.28), at: [0.2, -LENGTH - 0.03, 0], tag: 'peligroOscuro' });
      addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.06, 0.28, 0.28), at: [-0.2, -LENGTH - 0.03, 0], tag: 'peligroOscuro' });
    } else {
      addSphere(pendulo, { radius: 0.17, at: [0, -LENGTH, 0], tag: 'peligro' });
    }
    return { cuerpos: { arco, pendulo } };
  },

  pose(p, t) {
    const amplitude = (p.amplitud * Math.PI) / 180;
    const angle = amplitude * Math.sin((2 * Math.PI * t) / p.periodo);
    return { pendulo: { position: PIVOT, rotation: axisRotation('z', angle) } };
  },
};
