// Laboratorio del castillo (prompt 15): todo lo del tema castillo para verlo y probarlo, cada cosa
// en su carril. No forma parte de ningún recorrido: golf.cargarHoyo('lab-castillo') o F1 →
// Laboratorio → "Cargar laboratorio del castillo". Con golf.tema('mazmorras') se ve en el otro tema.
//
// Vista desde arriba (norte = -Z arriba). Columnas x de la cuadrícula (cada carril empieza en z = 0
// y va hacia el norte; entre carril y carril, al menos una casilla vacía):
//
//   x = 1        pasillo de la salida al hoyo, en alto (nivel 2) sobre murallas, con almenas:
//                adoquines, losas, tablones, alfombra, césped, un arco y el hoyo
//   x = 3        estilos de pared: madera (3 casillas), piedra (3) y almena (3)
//   x = 6        muralla alta: rampas que suben 3 niveles y una zona alta sobre muralla
//   x = 9..15    puentes con cada baranda: cuerda, cadena, baja y ninguna (nivel 1, sobre un hueco)
//   x = 18       puente levadizo sobre un foso con agua (casilla 'hueco')
//   x = 20       trampilla sobre un hueco sin fondo
//   x = 23       ariete
//   x = 26       aspectos: rastrillo, péndulo con hacha, péndulo con cuchilla y noria
//   x = 29       catapulta (sobre un hueco de 2 casillas)
//   x = 32       arco y dos túneles seguidos

import { TILE_SIZE, RAMP_RISE } from '../constants.js';

const piezas = [];
const obstaculos = [];
const add = (tipo, x, z, extra = {}) => piezas.push({ tipo, x, z, rot: 0, nivel: 0, ...extra });
const lane = (x, from, to, extra = {}) => {
  for (let z = from; z >= to; z--) add('suelo', x, z, extra);
};

// --- Pasillo principal (salida → hoyo), en alto sobre murallas ---
// En la columna 1 y no en la 0: con el hoyo justo en x = 0, los rayos de test:holes B que van
// exactamente por x = 0 caen sobre una arista de la copa y Rapier no los ve (cosa de los rayos, no
// de la copa: la bola no es un rayo)
const PX = 1;
const HIGH = { nivel: 2, soportes: 'muralla', estiloPared: 'almena' };
add('salida', PX, 0, HIGH);
add('suelo', PX, -1, { ...HIGH, material: 'piedra', aspecto: 'adoquines' });
add('suelo', PX, -2, { ...HIGH, material: 'piedra' }); // losas
add('suelo', PX, -3, { ...HIGH, material: 'madera' }); // tablones
add('suelo', PX, -4, { ...HIGH, material: 'alfombra' });
add('suelo', PX, -5, HIGH);
add('arco', PX, -6, HIGH);
add('suelo', PX, -7, { ...HIGH, material: 'alfombra' });
add('hoyo', PX, -8, HIGH);
add('suelo', PX, -9, HIGH);

// --- Estilos de pared ---
for (const [style, from] of [['madera', 0], ['piedra', -3], ['almena', -6]]) {
  for (let z = from; z > from - 3; z--) add('suelo', 3, z, { estiloPared: style, material: style === 'madera' ? 'cesped' : 'piedra' });
}

// --- Muralla alta ---
add('suelo', 6, 0, { soportes: 'muralla' });
add('rampa', 6, -1, { soportes: 'muralla', estiloPared: 'piedra' });
add('rampa', 6, -2, { nivel: 1, soportes: 'muralla', estiloPared: 'piedra' });
add('rampa', 6, -3, { nivel: 2, soportes: 'muralla', estiloPared: 'piedra' });
for (let z = -4; z >= -6; z--) add('suelo', 6, z, { nivel: 3, soportes: 'muralla', estiloPared: 'almena', material: 'piedra', aspecto: 'adoquines' });

// --- Puentes (uno por baranda) ---
const BRIDGES = { 'puente-cuerda': [9, 'cuerda'], 'puente-cadena': [11, 'cadena'], 'puente-baja': [13, 'baja'], 'puente-ninguna': [15, 'ninguna'] };
for (const [x, baranda] of Object.values(BRIDGES)) {
  add('suelo', x, 0, { nivel: 1 });
  add('puente', x, -1, { nivel: 1, baranda });
  add('puente', x, -2, { nivel: 1, baranda });
  add('suelo', x, -3, { nivel: 1 });
}

// --- Puente levadizo sobre un foso con agua, y trampilla sobre un hueco sin fondo ---
for (const [x, fondo] of [[18, 'agua'], [20, 'vacio']]) {
  lane(x, 0, -1, { nivel: 1, estiloPared: 'piedra' });
  add('hueco', x, -2, { nivel: 1, fondo, estiloPared: 'piedra' });
  lane(x, -3, -4, { nivel: 1, estiloPared: 'piedra' });
}
obstaculos.push(
  { tipo: 'puente-levadizo', x: 18, z: -2, nivel: 1 },
  { tipo: 'trampilla', x: 20, z: -2, nivel: 1 },
);

// --- Ariete ---
lane(23, 0, -4, { estiloPared: 'piedra' });
obstaculos.push({ tipo: 'ariete', x: 23, z: -2 });

// --- Aspectos de los obstáculos de siempre ---
lane(26, 0, -9, { estiloPared: 'piedra' });
obstaculos.push(
  { tipo: 'puerta', x: 26, z: -2, aspecto: 'rastrillo' },
  { tipo: 'pendulo', x: 26, z: -4, aspecto: 'hacha' },
  { tipo: 'pendulo', x: 26, z: -6, aspecto: 'cuchilla', desfase: 0.6 },
  { tipo: 'molino', x: 26, z: -8, aspecto: 'noria' },
);

// --- Catapulta: lanza la bola en arco alto sobre un hueco ---
lane(29, 0, -1);
lane(29, -4, -7);
obstaculos.push({ tipo: 'canon', x: 29, z: -1, aspecto: 'catapulta', inclinacion: 60, fuerza: 10 });

// --- Arco y túneles ---
add('suelo', 32, 0);
add('arco', 32, -1, { estiloPared: 'piedra' });
add('tunel', 32, -2, { estiloPared: 'piedra' });
add('tunel', 32, -3, { estiloPared: 'piedra' });
add('suelo', 32, -4);

const cellPoint = (x, z, level = 0) => ({ x: x * TILE_SIZE, y: level * RAMP_RISE, z: z * TILE_SIZE });

export default {
  id: 'lab-castillo',
  nombre: 'Laboratorio del castillo',
  par: 3,
  tema: 'castillo',
  estiloPared: 'piedra', // las piezas que no dicen otro
  // El pasillo va recto de la salida al hoyo: un hoyo en uno a propósito (es un laboratorio)
  atajos: [{ nombre: 'pasillo recto (laboratorio)', angulo: [-6, 6], fuerza: [50, 100] }],
  piezas,
  obstaculos,
  laboratorio: {
    puntos: {
      pasillo: cellPoint(PX, 0, 2),
      paredes: cellPoint(3, 0),
      muralla: cellPoint(6, 0),
      ...Object.fromEntries(Object.entries(BRIDGES).map(([name, [x]]) => [name, cellPoint(x, 0, 1)])),
      'puente-levadizo': cellPoint(18, 0, 1),
      trampilla: cellPoint(20, 0, 1),
      ariete: cellPoint(23, 0),
      aspectos: cellPoint(26, 0),
      catapulta: cellPoint(29, 0),
      arco: cellPoint(32, 0),
    },
    // "Dejar caer": los suelos del pasillo
    caidas: {
      adoquines: cellPoint(PX, -1, 2),
      losas: cellPoint(PX, -2, 2),
      tablones: cellPoint(PX, -3, 2),
      alfombra: cellPoint(PX, -4, 2),
      cesped: cellPoint(PX, -5, 2),
    },
  },
};
