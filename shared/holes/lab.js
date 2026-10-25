// Laboratorio de física: hoyo especial para medir cómo se comporta la bola.
// No forma parte de ningún recorrido; se carga en desarrollo con golf.cargarHoyo('lab').
//
// Vista desde arriba (norte = -Z arriba). Columnas x de la cuadrícula:
//
//   x = 0        pista larga de césped: salida + 15 piezas (30 m), con marcas cada 2 m
//   x = 2, 4, 6  carriles de hielo, arena y goma: 1 pieza de césped + 10 del material
//   x = 9..11    zona de paredes 3×3 (con pasillo de entrada desde x = 10)
//   x = 14       salto: suelo, suelo, rampa (sube y acaba abierta), HUECO, aterrizaje
//                (abierto por el sur, medio metro más bajo), suelo, hoyo, suelo
//   x = 17..19   plataforma alta (nivel 2 = 1 m) con 6 materiales para dejar caer la bola
//   x = 22       obstáculos: barra, molino, péndulo y puerta (con suelo entre medias) y, al
//                final, un ascensor (plataforma móvil) que sube a una zona alta
//   x = 26..40   un carril por obstáculo que actúa sobre la bola: acelerador, seta, trampolín,
//                cinta, ventilador, teletransporte (a una isla), cañón (sobre un hueco) y agua
//
// Entre cada zona hay al menos una casilla vacía (el terreno de la isla), así no se tocan.

import { TILE_SIZE, RAMP_RISE } from '../constants.js';

const piezas = [];
const marcas = [];
const add = (tipo, x, z, extra = {}) => piezas.push({ tipo, x, z, rot: 0, nivel: 0, ...extra });

// Marcas de medida cada pieza (2 m) desde el centro de la primera casilla, hacia el norte
function addMarks(x, count) {
  for (let k = 1; k <= count; k++) {
    marcas.push({ x: x * TILE_SIZE, y: 0, z: -k * TILE_SIZE, texto: `${k * TILE_SIZE} m` });
  }
}

// --- Pista larga ---
add('salida', 0, 0);
for (let z = -1; z >= -15; z--) add('suelo', 0, z);
addMarks(0, 15);

// --- Carriles de materiales ---
const LANES = { hielo: 2, arena: 4, goma: 6 };
for (const [material, x] of Object.entries(LANES)) {
  add('suelo', x, 0); // empieza en césped
  for (let z = -1; z >= -10; z--) add('suelo', x, z, { material });
  addMarks(x, 10);
}

// --- Zona de paredes ---
add('suelo', 10, 0);
add('suelo', 10, -1);
for (let x = 9; x <= 11; x++) for (let z = -2; z >= -4; z--) add('suelo', x, z);

// --- Salto sobre un hueco ---
add('suelo', 14, 0);
add('suelo', 14, -1);
add('rampa', 14, -2, { abierto: ['N'] }); // sube del nivel 0 al 1 y termina sin pared
// (14, -3): el hueco. Si la bola cae, toca el terreno de la isla: fuera de límites
add('suelo', 14, -4, { abierto: ['S'] }); // aterrizaje, en el nivel 0
add('suelo', 14, -5);
add('hoyo', 14, -6);
add('suelo', 14, -7); // espacio detrás del hoyo para probar a cruzarlo rápido

// --- Plataforma alta para dejar caer la bola ---
const PLATFORM_LEVEL = 2;
const PLATFORM = [
  ['cesped', 17, -1],
  ['piedra', 18, -1],
  ['hielo', 19, -1],
  ['nieve', 17, -2],
  ['goma', 18, -2],
  ['arena', 19, -2],
];
for (const [material, x, z] of PLATFORM) add('suelo', x, z, { nivel: PLATFORM_LEVEL, material });

// --- Obstáculos: barra, molino, péndulo, puerta y un ascensor a una zona alta ---
const OX = 22;
const obstaculos = [];
for (let z = 0; z >= -8; z--) add('suelo', OX, z);
add('suelo', OX, -9, { abierto: ['N'] }); // borde del hueco del ascensor
// (OX, -10): hueco del ascensor. Si la plataforma no está, la bola cae al terreno: fuera
add('suelo', OX, -11, { nivel: 2, abierto: ['S'] }); // zona alta, 1 m más arriba
add('suelo', OX, -12, { nivel: 2 });
obstaculos.push(
  { tipo: 'barra', x: OX, z: -2 },
  { tipo: 'molino', x: OX, z: -4 },
  { tipo: 'pendulo', x: OX, z: -6 },
  { tipo: 'puerta', x: OX, z: -8 },
  { tipo: 'plataforma', x: OX, z: -10, destino: { x: 0, z: 0, nivel: 2 }, duracion: 3, pausa: 2, barandas: ['E', 'O'] },
);

// --- Obstáculos que actúan sobre la bola: un carril para cada uno (prompt 8) ---
// Cada carril empieza en z = 0 y va hacia el norte. Entre carril y carril, una casilla vacía.
const lane = (x, from, to) => {
  for (let z = from; z >= to; z--) add('suelo', x, z);
};
const ACTIVE = { acelerador: 26, seta: 28, trampolin: 30, cinta: 32, ventilador: 34, teletransporte: 36, canon: 38, agua: 40 };
lane(ACTIVE.acelerador, 0, -7);
obstaculos.push({ tipo: 'acelerador', x: ACTIVE.acelerador, z: -1, velocidad: 6 });
lane(ACTIVE.seta, 0, -5);
obstaculos.push({ tipo: 'seta', x: ACTIVE.seta, z: -3 });
lane(ACTIVE.trampolin, 0, -8);
obstaculos.push({ tipo: 'trampolin', x: ACTIVE.trampolin, z: -2, angulo: 45, fuerza: 6, direccion: 'fija' });
lane(ACTIVE.cinta, 0, -5);
obstaculos.push({ tipo: 'cinta', x: ACTIVE.cinta, z: -2.5, largo: 3.8, velocidadCinta: 2 }); // casillas −2 y −3
lane(ACTIVE.ventilador, 0, -6);
// El ventilador está junto a la pared este del carril y sopla hacia el oeste, a lo ancho.
// Se enciende 3 s y se apaga 3 s
obstaculos.push({ tipo: 'ventilador', x: ACTIVE.ventilador + 0.6, z: -3, rot: 270, fuerza: 8, alcance: 2.6, ancho: 1.6, encendido: 3, apagado: 3 });
lane(ACTIVE.teletransporte, 0, -2);
lane(ACTIVE.teletransporte, -6, -8); // isla separada: solo se llega por el portal
obstaculos.push(
  { tipo: 'teletransporte', x: ACTIVE.teletransporte, z: -2, nombre: 'lab-A', destino: 'lab-B' },
  { tipo: 'teletransporte', x: ACTIVE.teletransporte, z: -6, nombre: 'lab-B' },
);
lane(ACTIVE.canon, 0, -1);
lane(ACTIVE.canon, -4, -6); // aterrizaje, al otro lado de un hueco de 2 casillas
obstaculos.push({ tipo: 'canon', x: ACTIVE.canon, z: -1, inclinacion: 40, fuerza: 7 });
add('suelo', ACTIVE.agua, 0);
add('suelo', ACTIVE.agua, -1);
add('agua', ACTIVE.agua, -2);
add('agua', ACTIVE.agua, -3);
add('suelo', ACTIVE.agua, -4);
add('suelo', ACTIVE.agua, -5);

// Puntos del suelo (centro de una casilla, a ras de suelo)
const cellPoint = (x, z, level = 0) => ({ x: x * TILE_SIZE, y: level * RAMP_RISE, z: z * TILE_SIZE });

export default {
  id: 'lab',
  nombre: 'Laboratorio de física',
  par: 3,
  tema: 'pradera',
  piezas,
  obstaculos,
  marcas,
  // Datos solo para el panel "Laboratorio" (F1)
  laboratorio: {
    // "Ir a": sitios donde se coloca la bola (a ras de suelo; se le suma el radio al colocarla)
    puntos: {
      pista: cellPoint(0, 0),
      hielo: cellPoint(LANES.hielo, 0),
      arena: cellPoint(LANES.arena, 0),
      goma: cellPoint(LANES.goma, 0),
      paredes: cellPoint(10, -3),
      salto: cellPoint(14, 0),
      plataforma: cellPoint(17, -1, PLATFORM_LEVEL),
      obstaculos: cellPoint(OX, 0),
      ascensor: cellPoint(OX, -9),
      alto: cellPoint(OX, -12, 2),
      ...Object.fromEntries(Object.entries(ACTIVE).map(([name, x]) => [name, cellPoint(x, 0)])),
    },
    // "Dejar caer": el suelo de cada material de la plataforma
    caidas: Object.fromEntries(PLATFORM.map(([material, x, z]) => [material, cellPoint(x, z, PLATFORM_LEVEL)])),
  },
};
