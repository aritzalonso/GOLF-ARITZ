// Trampilla (prompt 15): dos hojas de madera a ras del suelo, encima de una casilla 'hueco', que se
// abren HACIA ABAJO cada "periodo" segundos. La bola que esté encima cae al foso (o al vacío) y
// vuelve a su último golpe. Las bisagras van en los bordes este y oeste.
//
// Por debajo no hay nada contra lo que apretar la bola, y al cerrarse las hojas suben desde abajo:
// como mucho la levantan. Una bola parada encima se suelta al inclinarse la hoja (ball.js).
//
// Ciclo: cerrada (periodo − abierta − 2·duracion) → se abre (duracion) → abierta (abierta) → se
// cierra (duracion) → …

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addCollider, addDecoration, axisRotation } from '../parts.js';
import { hingeCycle, planksDecoration } from './hinge.js';
import { SINK, EDGE_ROUND } from './puenteLevadizo.js';

const HALF = TILE_SIZE / 2;
const LEAF = 0.06; // grosor de cada hoja
const GAP = 0.01; // holgura en el centro y en los bordes

const timing = (p) => {
  const move = Math.min(p.duracion, p.periodo / 4);
  const open = Math.min(p.abierta, p.periodo - 2 * move - 0.2);
  return { closed: p.periodo - open - 2 * move, open, move };
};
export const trapdoorAngle = (p, t) => ((p.angulo * Math.PI) / 180) * hingeCycle(t, timing(p));

export default {
  params: {
    periodo: { default: 4, min: 1.5, max: 20 }, // segundos de un ciclo completo
    abierta: { default: 1.2, min: 0.3, max: 10 }, // segundos abierta del todo
    duracion: { default: 0.35, min: 0.1, max: 2 }, // segundos que tarda en abrirse o cerrarse
    angulo: { default: 85, min: 30, max: 90 },
  },

  build() {
    const width = HALF - GAP * 1.5; // cada hoja, de la bisagra al centro
    const depth = TILE_SIZE - GAP * 2;
    const cuerpos = {};
    // Cada hoja tiene su origen en su bisagra; 'este' se extiende hacia −X y 'oeste' hacia +X
    for (const [name, sign] of [['este', -1], ['oeste', 1]]) {
      const hoja = createBody(true);
      // Cantos redondeados y 2 mm bajo el suelo, como el puente levadizo (si no, sus esquinas lanzan la bola)
      addCollider(hoja, { size: [width, LEAF, depth], at: [(sign * width) / 2, -LEAF / 2 - SINK, 0], surface: 'suelo', material: 'madera', round: EDGE_ROUND });
      planksDecoration(THREE, addDecoration, hoja, { width, depth, thick: LEAF, cx: (sign * width) / 2 });
      addDecoration(hoja, { geometry: new THREE.TorusGeometry(0.05, 0.012, 6, 12).rotateX(Math.PI / 2), at: [sign * (width - 0.12), 0.006, 0], tag: 'hierro' });
      cuerpos[name] = hoja;
    }
    return { cuerpos };
  },

  pose(p, t) {
    const angle = trapdoorAngle(p, t);
    // Girar en Z con ángulo positivo baja el extremo −X (la hoja este); la oeste, al revés
    return {
      este: { position: [HALF - GAP / 2, 0, 0], rotation: axisRotation('z', angle) },
      oeste: { position: [-HALF + GAP / 2, 0, 0], rotation: axisRotation('z', -angle) },
    };
  },
};
