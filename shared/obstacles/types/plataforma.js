// Plataforma móvil: una losa que va y viene entre su sitio y "destino" (también puede subir o
// bajar), con una pausa en cada extremo. La bola que está encima viaja con ella.
//
// destino es relativo y va en casillas y niveles, en los ejes de la plataforma (con rot 0, los
// del hoyo): { x: 0, z: -1, nivel: 2 } = una casilla al norte y dos niveles (1 m) más arriba.
// Su cara de arriba está a la altura del origen: en "nivel 0" queda a ras del suelo de nivel 0.
//
// Ciclo: espera (pausa) → va (duracion) → espera (pausa) → vuelve (duracion) → …

import * as THREE from 'three';
import { TILE_SIZE, RAMP_RISE, SURFACES } from '../../constants.js';
import { createBody, addBox, addDecoration, ease } from '../parts.js';

const THICKNESS = 0.14;
const RAIL = { height: 0.22, thickness: 0.06 };
const FLOOR_MATERIALS = Object.keys(SURFACES).filter((name) => name !== 'copa');
const CHAIN_LINK = 0.1; // separación de los eslabones de las cadenas (m)

// Cuánto se ha desplazado hacia el destino (0 = en su sitio, 1 = en el destino) en el instante t
export function platformProgress(p, t) {
  const period = 2 * (p.pausa + p.duracion);
  let u = ((t % period) + period) % period;
  if (u < p.pausa) return 0;
  if ((u -= p.pausa) < p.duracion) return ease(u / p.duracion);
  if ((u -= p.duracion) < p.pausa) return 1;
  return 1 - ease((u - p.pausa) / p.duracion);
}

export default {
  params: {
    destino: { default: { x: 0, z: -1, nivel: 0 }, vector: true },
    duracion: { default: 3, min: 0.5, max: 30 }, // segundos de cada viaje
    pausa: { default: 1, min: 0, max: 30 }, // segundos de espera en cada extremo
    ancho: { default: 1.9, min: 0.5, max: TILE_SIZE * 3 }, // en x (m)
    largo: { default: 1.9, min: 0.5, max: TILE_SIZE * 3 }, // en z (m)
    barandas: { default: [], sides: true }, // lados con baranda, p. ej. ['E', 'O']
    material: { default: 'cesped', options: FLOOR_MATERIALS },
    // Prompt 17a: metros de cadena que suben desde sus cuatro esquinas (0 = sin cadenas). Solo se
    // ven y se mueven con ella: plataformas "colgadas" que se pierden en la oscuridad de arriba
    cadenas: { default: 0, min: 0, max: 20 },
    // Prompt 18b: 'esclusa' = losa de tablones mojados con argollas (la presa). Misma física
    aspecto: { default: 'plataforma', options: ['plataforma', 'esclusa'] },
  },

  build(p) {
    const losa = createBody(true);
    addBox(losa, {
      size: [p.ancho, THICKNESS, p.largo],
      at: [0, -THICKNESS / 2, 0],
      tag: p.aspecto === 'esclusa' ? 'maderaOscura' : 'plataforma',
      material: p.material,
      surface: 'suelo',
      round: 0.03,
    });
    // Franja de color en los cantos (solo se ve); la esclusa, tablones y argollas de hierro
    addDecoration(losa, {
      geometry: new THREE.BoxGeometry(p.ancho + 0.02, 0.05, p.largo + 0.02),
      at: [0, -THICKNESS + 0.03, 0],
      tag: p.aspecto === 'esclusa' ? 'hierro' : 'peligro',
    });
    if (p.aspecto === 'esclusa') {
      for (let k = 1; k < 5; k++) {
        addDecoration(losa, { geometry: new THREE.BoxGeometry(p.ancho - 0.04, 0.004, 0.02), at: [0, 0.001, -p.largo / 2 + (p.largo * k) / 5], tag: 'madera' });
      }
      for (const sx of [-1, 1]) {
        addDecoration(losa, { geometry: new THREE.TorusGeometry(0.06, 0.015, 4, 10), at: [sx * (p.ancho / 2 + 0.02), -0.06, 0], rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2], tag: 'hierro' });
      }
    }
    const rails = {
      N: { size: [p.ancho, RAIL.height, RAIL.thickness], at: [0, RAIL.height / 2, -p.largo / 2 + RAIL.thickness / 2] },
      S: { size: [p.ancho, RAIL.height, RAIL.thickness], at: [0, RAIL.height / 2, p.largo / 2 - RAIL.thickness / 2] },
      E: { size: [RAIL.thickness, RAIL.height, p.largo], at: [p.ancho / 2 - RAIL.thickness / 2, RAIL.height / 2, 0] },
      O: { size: [RAIL.thickness, RAIL.height, p.largo], at: [-p.ancho / 2 + RAIL.thickness / 2, RAIL.height / 2, 0] },
    };
    for (const side of p.barandas) addBox(losa, { ...rails[side], tag: 'madera', round: 0.02 });
    if (p.cadenas > 0) {
      // Eslabones cada 10 cm, alternados, desde un poco dentro de cada esquina hacia arriba
      const links = Math.round(p.cadenas / CHAIN_LINK);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = sx * (p.ancho / 2 - 0.08);
          const cz = sz * (p.largo / 2 - 0.08);
          addDecoration(losa, { geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), at: [cx, 0.025, cz], tag: 'hierro' }); // anilla
          for (let i = 0; i < links; i++) {
            const link = new THREE.TorusGeometry(0.035, 0.01, 4, 8).scale(1, 1.45, 1);
            if (i % 2) link.rotateY(Math.PI / 2);
            addDecoration(losa, { geometry: link, at: [cx, 0.08 + i * CHAIN_LINK, cz], tag: 'cadena' });
          }
        }
      }
    }
    return { cuerpos: { losa } };
  },

  pose(p, t) {
    const k = platformProgress(p, t);
    const { x, z, nivel } = p.destino;
    return { losa: { position: [x * TILE_SIZE * k, nivel * RAMP_RISE * k, z * TILE_SIZE * k], rotation: [0, 0, 0, 1] } };
  },
};
