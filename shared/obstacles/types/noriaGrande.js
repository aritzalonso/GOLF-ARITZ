// Noria grande (prompt 18a, Valle de los Molinos): una rueda de agua con cangilones que sube la bola.
// La rueda gira A SALTOS: un cuarto de vuelta (con 4 cangilones) en `duracion` segundos y luego se
// para `pausa` segundos. En cada parada un cangilón queda a ras del suelo de la noria (abajo, la
// entrada) y otro `radio` metros más alto, a un lado (la salida).
//
// Ejes locales (rot 0): la rueda gira en el plano X-Y; la entrada y la salida están al SUR (+Z), al
// lado del borde sur de la casilla de la noria. Con sentido 1 el cangilón de abajo sube por el lado
// este (+X): abajo está en x = 0 y en la parada siguiente en x = +radio, `radio` metros más alto.
// - Los cangilones van siempre rectos (cuelgan): un suelo de arena (la bola se para enseguida) con
//   paredes en el norte y en los dos extremos. El lado sur está abierto: por ahí se entra y se sale.
// - Nunca se meten al sur del borde de la casilla (z < 0,98): al pasar junto a la entrada o la salida
//   se mueven paralelos al borde y no pueden apretar la bola contra nada.
// - La rueda, los radios, las palas y el eje solo se ven.
//
// Uso: casilla de la noria (sin suelo: un `hueco` con agua, el canal) con la entrada al sur a ras de
// su nivel y la salida al sur de la casilla de al lado (este, con sentido 1), `radio` m más alta.

import * as THREE from 'three';
import { TILE_SIZE } from '../../constants.js';
import { createBody, addBox, addCylinder, addDecoration, axisRotation, ease } from '../parts.js';

const HALF = TILE_SIZE / 2;
const FLOOR = 0.08; // grosor del suelo del cangilón
const WALL = { height: 0.28, thickness: 0.06 };
const GAP = 0.02; // del borde sur de la casilla

// Ángulo girado (radianes) en el instante t: k pasos enteros más la parte del paso actual
export function wheelAngle(p, t) {
  const cycle = p.duracion + p.pausa;
  const k = Math.floor(t / cycle);
  const u = t - k * cycle;
  const progress = u < p.duracion ? ease(u / p.duracion) : 1;
  return (p.sentido * (k + progress) * 2 * Math.PI) / p.cangilones;
}

export default {
  params: {
    radio: { default: 2, min: 1, max: 3 }, // m (con 2, la salida está 2 m = 4 niveles más alta)
    cangilones: { default: 4, min: 3, max: 8, integer: true },
    duracion: { default: 2, min: 0.5, max: 10 }, // segundos de cada paso
    pausa: { default: 4, min: 0.5, max: 20 }, // segundos de cada parada
    sentido: { default: 1, options: [1, -1] }, // 1 = el de abajo sube por el este
    ancho: { default: 1.2, min: 0.6, max: 1.6 }, // del cangilón, a lo largo de la rueda (x)
    fondo: { default: 0.9, min: 0.5, max: 1.4 }, // del cangilón (z)
  },

  build(p) {
    const zCup = HALF - GAP - p.fondo / 2; // centro de los cangilones (en z)
    const cuerpos = {};
    for (let i = 0; i < p.cangilones; i++) {
      const cup = createBody(true);
      addBox(cup, { size: [p.ancho, FLOOR, p.fondo], at: [0, -FLOOR / 2, 0], tag: 'madera', material: 'arena', surface: 'suelo', round: 0.02 });
      // Paredes: norte y los dos extremos (chocan); el sur, abierto
      addBox(cup, { size: [p.ancho, WALL.height, WALL.thickness], at: [0, WALL.height / 2, -p.fondo / 2 + WALL.thickness / 2], tag: 'madera', round: 0.015 });
      for (const sign of [-1, 1]) {
        addBox(cup, { size: [WALL.thickness, WALL.height, p.fondo], at: [sign * (p.ancho / 2 - WALL.thickness / 2), WALL.height / 2, 0], tag: 'madera', round: 0.015 });
      }
      // Flejes de hierro (solo se ven)
      for (const sign of [-1, 1]) {
        addDecoration(cup, { geometry: new THREE.BoxGeometry(0.03, 0.03, p.fondo + 0.01), at: [sign * p.ancho * 0.3, -FLOOR - 0.005, 0], tag: 'hierro' });
      }
      cuerpos[`cangilon${i}`] = cup;
    }
    // La rueda: aro, radios y palas (solo se ven), por detrás de los cangilones (al norte)
    const rueda = createBody(true);
    const zWheel = -p.fondo / 2 - 0.12;
    for (const zr of [zWheel, zWheel - 0.25]) {
      addDecoration(rueda, { geometry: new THREE.TorusGeometry(p.radio, 0.05, 6, 40), at: [0, 0, zr], tag: 'maderaOscura' });
      addDecoration(rueda, { geometry: new THREE.TorusGeometry(p.radio * 0.45, 0.035, 6, 24), at: [0, 0, zr], tag: 'maderaOscura' });
    }
    const spokes = p.cangilones * 2;
    for (let i = 0; i < spokes; i++) {
      const a = (2 * Math.PI * i) / spokes;
      for (const zr of [zWheel, zWheel - 0.25]) {
        addDecoration(rueda, { geometry: new THREE.BoxGeometry(0.07, p.radio, 0.05), at: [Math.sin(a) * p.radio * 0.5, -Math.cos(a) * p.radio * 0.5, zr], rotation: axisRotation('z', a), tag: 'madera' });
      }
      // Pala entre los dos aros, por fuera
      addDecoration(rueda, { geometry: new THREE.BoxGeometry(0.32, 0.05, 0.3), at: [Math.sin(a) * (p.radio + 0.1), -Math.cos(a) * (p.radio + 0.1), zWheel - 0.125], rotation: axisRotation('z', a), tag: 'madera' });
    }
    // Brazo que cuelga cada cangilón del aro (solo se ve)
    for (const cup of Object.values(cuerpos)) {
      addDecoration(cup, { geometry: new THREE.BoxGeometry(0.06, 0.6, 0.06), at: [0, 0.3, -p.fondo / 2 - 0.06], tag: 'hierro' });
    }
    cuerpos.rueda = rueda;
    // Eje y caballetes de piedra a los dos lados de la rueda (fijos, solo se ven)
    const eje = createBody(false);
    addCylinder(eje, { radius: 0.12, height: 0.9, at: [0, p.radio, zCup + zWheel - 0.12], rotation: axisRotation('x', Math.PI / 2), tag: 'hierro', solid: false });
    addDecoration(eje, { geometry: new THREE.BoxGeometry(0.4, p.radio + 0.5, 0.4), at: [0, (p.radio - 0.5) / 2, zCup + zWheel - 0.55], tag: 'sillar' });
    cuerpos.eje = eje;
    return { cuerpos };
  },

  pose(p, t) {
    const zCup = HALF - GAP - p.fondo / 2;
    const angle = wheelAngle(p, t);
    const poses = {
      rueda: { position: [0, p.radio, zCup], rotation: axisRotation('z', angle) },
    };
    for (let i = 0; i < p.cangilones; i++) {
      const phi = angle + (2 * Math.PI * i) / p.cangilones;
      poses[`cangilon${i}`] = {
        position: [p.radio * Math.sin(phi), p.radio * (1 - Math.cos(phi)), zCup],
        rotation: [0, 0, 0, 1],
      };
    }
    return poses;
  },
};
