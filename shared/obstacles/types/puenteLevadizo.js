// Puente levadizo (prompt 15): un tablero de madera con la bisagra en su borde SUR, encima de una
// casilla 'hueco' (el foso). Bajado es el suelo por el que pasa la bola; se levanta hasta "angulo"
// grados y, subido, es una pared y deja el foso al descubierto (la bola cae: agua o vacío).
//
// Ejes locales (rot 0): el camino va de sur a norte y el tablero se levanta por el lado norte.
// No hay nada por encima del tablero, así que nunca aplasta la bola: si está encima al subir, rueda
// hacia la bisagra y vuelve a la casilla sur (o cae al foso). Una bola parada encima se suelta en
// cuanto el tablero se inclina (ball.js: reposo sobre un suelo que se inclina).
//
// Ciclo: bajado (tiempoAbajo) → sube (duracion) → subido (tiempoArriba) → baja (duracion) → …

import * as THREE from 'three';
import { TILE_SIZE, WALL_THICKNESS } from '../../constants.js';
import { createBody, addBox, addCollider, addDecoration, axisRotation } from '../parts.js';
import { hingeCycle, planksDecoration } from './hinge.js';

const HALF = TILE_SIZE / 2;
const DECK = 0.1; // grosor del tablero
const POST_X = HALF + WALL_THICKNESS / 2;
const POST_HEIGHT = 1.4;
export const SINK = 0.002; // el tablero, un pelo más bajo que el suelo
export const EDGE_ROUND = 0.03; // cantos redondeados

export const bridgeAngle = (p, t) =>
  ((p.angulo * Math.PI) / 180) * hingeCycle(t, { closed: p.tiempoAbajo, open: p.tiempoArriba, move: p.duracion });

export default {
  params: {
    tiempoAbajo: { default: 3, min: 0.5, max: 20 }, // segundos bajado (se puede cruzar)
    tiempoArriba: { default: 2, min: 0.5, max: 20 },
    duracion: { default: 1.2, min: 0.3, max: 5 }, // segundos que tarda en subir o en bajar
    angulo: { default: 80, min: 20, max: 89 }, // grados, subido
    ancho: { default: 1.96, min: 0.6, max: 2 }, // m
  },

  build(p) {
    // Torres de la bisagra sobre las paredes, con el torno (solo se ven)
    const marco = createBody(false);
    for (const sign of [-1, 1]) {
      addBox(marco, { size: [0.14, POST_HEIGHT, 0.3], at: [sign * POST_X, POST_HEIGHT / 2, HALF - 0.15], tag: 'sillar', material: 'piedra' });
      addDecoration(marco, { geometry: new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), at: [sign * (POST_X + 0.11), POST_HEIGHT - 0.25, HALF - 0.15], rotation: axisRotation('z', Math.PI / 2), tag: 'maderaOscura' });
    }

    // El tablero: su origen es la bisagra (borde sur, a ras de suelo); se extiende hacia el norte
    const tablero = createBody(true);
    // El tablero es un colisionador aparte del suelo: su canto, a ras del suelo, era una esquina viva
    // y lanzaba la bola por el aire al entrar (medio metro). Con los cantos redondeados y 2 mm más
    // bajo que el suelo, la bola pasa rodando
    addCollider(tablero, { size: [p.ancho, DECK, TILE_SIZE], at: [0, -DECK / 2 - SINK, -HALF], surface: 'suelo', material: 'madera', round: EDGE_ROUND });
    planksDecoration(THREE, addDecoration, tablero, { width: p.ancho, depth: TILE_SIZE, thick: DECK, cz: -HALF, alongX: true });
    // Argollas de las cadenas en la punta
    for (const sign of [-1, 1]) {
      addDecoration(tablero, { geometry: new THREE.TorusGeometry(0.05, 0.012, 6, 12), at: [sign * (p.ancho / 2 - 0.12), 0.03, -TILE_SIZE + 0.1], tag: 'hierro' });
    }
    return { cuerpos: { marco, tablero } };
  },

  pose(p, t) {
    // Girar alrededor del eje X con ángulo positivo levanta el lado norte (−Z)
    return { tablero: { position: [0, 0, HALF], rotation: axisRotation('x', bridgeAngle(p, t)) } };
  },
};
