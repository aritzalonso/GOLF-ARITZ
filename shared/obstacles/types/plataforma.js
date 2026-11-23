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
import { createBody, addBox, addCollider, addDecoration, ease } from '../parts.js';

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
    // Prompt 22a: 'tronco' (tronco que flota, con su corteza y los anillos en las puntas) y 'hoja' (nenúfar
    // gigante con una flor). Misma física
    // Prompt 23b: 'carro' = una carreta de mercado grande (cama de tablones, ruedas y cajas). Misma física
    aspecto: { default: 'plataforma', options: ['plataforma', 'esclusa', 'tronco', 'hoja', 'carro'] },
  },

  build(p) {
    const losa = createBody(true);
    const slab = { size: [p.ancho, THICKNESS, p.largo], at: [0, -THICKNESS / 2, 0], material: p.material, surface: 'suelo', round: 0.03 };
    // El tronco y la hoja (prompt 22a) chocan con la MISMA losa, pero sin dibujarla: se dibujan aparte
    if (p.aspecto === 'tronco' || p.aspecto === 'hoja') addCollider(losa, slab);
    else addBox(losa, { ...slab, tag: p.aspecto === 'esclusa' || p.aspecto === 'carro' ? 'maderaOscura' : 'plataforma' });
    // Franja de color en los cantos (solo se ve); la esclusa, tablones y argollas de hierro
    if (p.aspecto === 'tronco' || p.aspecto === 'hoja') buildFloating(losa, p);
    else {
      addDecoration(losa, {
        geometry: new THREE.BoxGeometry(p.ancho + 0.02, 0.05, p.largo + 0.02),
        at: [0, -THICKNESS + 0.03, 0],
        tag: p.aspecto === 'esclusa' ? 'hierro' : p.aspecto === 'carro' ? 'madera' : 'peligro',
      });
    }
    if (p.aspecto === 'carro') {
      // Ruedas grandes bajo la cama y un varal a un lado (solo se ven)
      for (const sx of [-1, 1]) {
        for (const z of [-p.largo * 0.3, p.largo * 0.3]) {
          addDecoration(losa, { geometry: new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12).rotateZ(Math.PI / 2), at: [sx * (p.ancho / 2 + 0.01), -0.17, z], tag: 'hierro' });
        }
      }
      addDecoration(losa, { geometry: new THREE.BoxGeometry(0.05, 0.05, 0.7), at: [0, -0.1, -p.largo / 2 - 0.3], tag: 'maderaOscura' });
    }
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

// Tronco y hoja que flotan (prompt 22a): solo dibujo; la losa invisible es la que choca (su cara de arriba
// en y = 0, como siempre).
// - tronco: una balsa de tres troncos a lo largo, con su parte de arriba a ras de la losa y los anillos de
//   la madera en las puntas;
// - hoja de nenúfar: un disco verde con su muesca, a ras de la losa, y una flor en una esquina.
function buildFloating(body, p) {
  if (p.aspecto === 'tronco') {
    const along = p.largo >= p.ancho; // los troncos van a lo largo del lado más largo
    const length = along ? p.largo : p.ancho;
    const width = along ? p.ancho : p.largo;
    const radius = width / 6;
    for (let k = -1; k <= 1; k++) {
      const log = new THREE.CylinderGeometry(radius, radius * 1.04, length - Math.abs(k) * 0.12, 10).rotateX(Math.PI / 2);
      if (!along) log.rotateY(Math.PI / 2);
      const offset = k * radius * 2;
      addDecoration(body, { geometry: log, at: along ? [offset, -radius, 0] : [0, -radius, offset], tag: 'corteza' });
      for (const sign of [-1, 1]) {
        const ring = new THREE.CircleGeometry(radius * 0.92, 10);
        if (along) ring.rotateY(sign > 0 ? 0 : Math.PI);
        else ring.rotateY(sign > 0 ? Math.PI / 2 : -Math.PI / 2);
        const end = (sign * (length - Math.abs(k) * 0.12)) / 2 + sign * 0.002;
        addDecoration(body, { geometry: ring, at: along ? [offset, -radius, end] : [end, -radius, offset], tag: 'anillo' });
      }
    }
    return;
  }
  const radius = Math.max(p.ancho, p.largo) * 0.58;
  // Disco con una muesca (un trozo de 30° que falta, como las hojas de nenúfar)
  const leaf = new THREE.CylinderGeometry(radius, radius * 0.97, 0.05, 28, 1, false, 0.26, Math.PI * 2 - 0.52);
  addDecoration(body, { geometry: leaf, at: [0, -0.025, 0], tag: 'nenufar' });
  // La flor: unos pétalos rosados alrededor de un centro amarillo, en una esquina
  const fx = -p.ancho * 0.38;
  const fz = p.largo * 0.38;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addDecoration(body, { geometry: new THREE.SphereGeometry(0.06, 6, 4).scale(1, 0.5, 1.8), at: [fx + Math.cos(a) * 0.07, 0.02, fz + Math.sin(a) * 0.07], rotation: [0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], tag: 'flor' });
  }
  addDecoration(body, { geometry: new THREE.SphereGeometry(0.04, 6, 4), at: [fx, 0.04, fz], tag: 'peligro' });
}
