// Péndulo: un arco de madera sobre las paredes de la casilla y, colgando de él, una varilla con
// una bola grande (o un martillo) que oscila de lado a lado, cruzando el camino.
//
// Ejes locales (rot 0): el camino va de sur a norte y el péndulo se balancea de oeste a este.
// En los extremos la cabeza va alta (por encima de las paredes), así no aprieta la bola contra
// ellas: solo la golpea por el centro de la pieza.

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addBox, addCylinder, addSphere, addDecoration, addCollider, addCylinderCollider, axisRotation } from '../parts.js';

const POST_X = TILE_SIZE / 2 + WALL_THICKNESS / 2; // los postes se apoyan en las paredes
const BEAM_Y = 1.85;
const PIVOT = [0, 1.78, 0];
const LENGTH = 1.6; // del eje al centro de la cabeza (que pasa a 2 cm del suelo)

export default {
  params: {
    amplitud: { default: 55, min: 10, max: 80 }, // grados hacia cada lado
    periodo: { default: 2.4, min: 0.8, max: 12 }, // segundos de una oscilación completa (17b: hasta 12)
    cabeza: { default: 'bola', options: ['bola', 'martillo'] },
    // Prompt 15: 'hacha' (hacha de doble hoja) o 'cuchilla' (media luna), con pórtico de piedra y
    // cadena. Con ellas no se usa 'cabeza'
    // Prompt 23b: 'martillo' = martillo de forja de herrero (mango largo y maza de hierro) que golpea un yunque
    // en cada extremo; choca exactamente como el martillo clásico (cabeza 'martillo')
    aspecto: { default: 'clasico', options: ['clasico', 'hacha', 'cuchilla', 'martillo'] },
  },

  build(p) {
    if (p.aspecto === 'martillo') return buildForgeHammer();
    if (p.aspecto !== 'clasico') return buildBlade(p.aspecto);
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

// --- Hacha y cuchilla del castillo (prompt 15) ---
// Pórtico de pilares de piedra (cuadrados, sobre las paredes, sin invadir el camino) con viga de
// madera oscura, y una cadena en vez de varilla. La hoja es fina (6 cm a lo largo del camino) y
// corta de lado a lado; su parte más baja pasa a 2 cm del suelo, como la bola del péndulo normal.
const PILLAR = 0.14;
const BLADE_THICK = 0.06;
const LOWEST = -PIVOT[1] + 0.02; // punto más bajo de la cabeza (en el sistema del péndulo)

function buildBlade(kind) {
  const arco = createBody(false);
  for (const sign of [-1, 1]) {
    addBox(arco, { size: [PILLAR, BEAM_Y, PILLAR], at: [sign * POST_X, BEAM_Y / 2, 0], tag: 'sillar', material: 'piedra' });
  }
  addBox(arco, { size: [POST_X * 2 + 0.24, 0.14, 0.18], at: [0, BEAM_Y, 0], tag: 'maderaOscura', round: 0.02 });
  addDecoration(arco, { geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), at: PIVOT, rotation: axisRotation('x', Math.PI / 2), tag: 'hierro' });

  const pendulo = createBody(true);
  // Cadena: choca como la varilla del péndulo normal (una caja fina); se ven los eslabones
  const rod = LENGTH - 0.2;
  addCollider(pendulo, { size: [0.05, rod, 0.05], at: [0, -rod / 2, 0] });
  const links = Math.round(rod / 0.07);
  for (let i = 0; i < links; i++) {
    const link = new THREE.TorusGeometry(0.025, 0.008, 4, 8).scale(1, 1.5, 1);
    addDecoration(pendulo, { geometry: link, at: [0, -(i + 0.5) * (rod / links), 0], rotation: axisRotation('y', i % 2 ? Math.PI / 2 : 0), tag: 'cadena' });
  }
  if (kind === 'hacha') {
    // Hacha de doble hoja: un mango corto y dos hojas en abanico a los lados.
    // Choca como una caja que envuelve las dos hojas
    const center = LOWEST + 0.16;
    addBox(pendulo, { size: [0.08, 0.36, 0.08], at: [0, center + 0.02, 0], tag: 'maderaOscura' });
    addCollider(pendulo, { size: [0.56, 0.3, BLADE_THICK], at: [0, center, 0] });
    for (const side of [-1, 1]) {
      addDecoration(pendulo, { geometry: fanBlade(side), at: [0, center, 0], tag: 'hoja' });
    }
  } else {
    // Cuchilla en media luna: el filo es un arco de radio CRESCENT con el punto más bajo en el
    // centro. Choca como dos cajas inclinadas que siguen las dos mitades del arco
    addDecoration(pendulo, { geometry: crescent(), tag: 'hoja' });
    for (const side of [-1, 1]) {
      const angle = side * 0.56; // ~32°: la pendiente de cada mitad del arco
      addCollider(pendulo, { size: [0.36, 0.12, BLADE_THICK], at: [side * 0.16, LOWEST + 0.15, 0], rotation: axisRotation('z', angle) });
    }
    addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.06, 0.16, 0.08), at: [0, LOWEST + 0.3, 0], tag: 'hierro' });
  }
  return { cuerpos: { arco, pendulo } };
}

// Una hoja del hacha: trapecio con el filo curvo hacia fuera (side = −1 izquierda, 1 derecha)
function fanBlade(side) {
  const shape = new THREE.Shape();
  shape.moveTo(side * 0.04, -0.06);
  shape.lineTo(side * 0.22, -0.15);
  shape.quadraticCurveTo(side * 0.32, 0, side * 0.22, 0.15);
  shape.lineTo(side * 0.04, 0.06);
  shape.lineTo(side * 0.04, -0.06);
  return extruded(shape);
}

// Cuchilla en media luna (el punto más bajo en LOWEST, las puntas 20 cm más arriba)
function crescent() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, LOWEST + 0.22);
  shape.quadraticCurveTo(0, LOWEST - 0.2, 0.34, LOWEST + 0.22);
  shape.quadraticCurveTo(0, LOWEST + 0.12, -0.34, LOWEST + 0.22);
  return extruded(shape);
}

const extruded = (shape) => {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: BLADE_THICK, bevelEnabled: false, curveSegments: 8 });
  return geometry.translate(0, 0, -BLADE_THICK / 2);
};

// Martillo de forja (prompt 23b): pórtico de vigas de hierro y madera oscura, un mango largo (la misma caja fina
// que la varilla) y una maza de hierro (la misma caja del martillo clásico, addCollider); a cada lado del camino,
// sobre la pared, un yunque decorativo donde "golpea" al llegar al extremo
function buildForgeHammer() {
  const arco = createBody(false);
  for (const sign of [-1, 1]) {
    addCylinderCollider(arco, { radius: 0.06, height: BEAM_Y, at: [sign * POST_X, BEAM_Y / 2, 0] });
    addDecoration(arco, { geometry: new THREE.BoxGeometry(0.14, BEAM_Y, 0.14), at: [sign * POST_X, BEAM_Y / 2, 0], tag: 'hierro' });
    addDecoration(arco, { geometry: new THREE.BoxGeometry(0.34, 0.16, 0.22), at: [sign * (POST_X + 0.28), 0.16, 0], tag: 'hierro' }); // yunque
    addDecoration(arco, { geometry: new THREE.ConeGeometry(0.08, 0.2, 6).rotateZ(-sign * Math.PI / 2), at: [sign * (POST_X + 0.54), 0.2, 0], tag: 'hierro' }); // cuerno
    addDecoration(arco, { geometry: new THREE.BoxGeometry(0.22, 0.14, 0.18), at: [sign * (POST_X + 0.28), 0.04, 0], tag: 'maderaOscura' });
  }
  addBox(arco, { size: [POST_X * 2 + 0.2, 0.12, 0.14], at: [0, BEAM_Y, 0], tag: 'maderaOscura', round: 0.02 });
  addDecoration(arco, { geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12), at: PIVOT, rotation: axisRotation('x', Math.PI / 2), tag: 'hierro' });

  const pendulo = createBody(true);
  const rod = LENGTH - 0.15;
  addCollider(pendulo, { size: [0.05, rod, 0.05], at: [0, -rod / 2, 0] });
  addDecoration(pendulo, { geometry: new THREE.CylinderGeometry(0.03, 0.03, rod, 6), at: [0, -rod / 2, 0], tag: 'maderaOscura' }); // mango
  addCollider(pendulo, { size: [0.5, 0.26, 0.26], at: [0, -LENGTH - 0.03, 0], round: 0.05 });
  addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.5, 0.26, 0.26), at: [0, -LENGTH - 0.03, 0], tag: 'hierro' }); // maza
  for (const sign of [-1, 1]) {
    addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.06, 0.3, 0.3), at: [sign * 0.22, -LENGTH - 0.03, 0], tag: 'peligroOscuro' });
  }
  addDecoration(pendulo, { geometry: new THREE.BoxGeometry(0.3, 0.05, 0.05), at: [0, -LENGTH + 0.1, 0], tag: 'acento' });
  return { cuerpos: { arco, pendulo } };
}
