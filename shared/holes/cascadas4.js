// Las Cascadas, hoyo 4: "La cascada". Par 4. Se bajan en zigzag los escalones de una cascada grande, de
// terraza en terraza, por medios tubos, caídas y rampas, entre rocas y bruma.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = -2…8; n = nivel (0,5 m); ← → = hacia donde baja:
//
//   z=0  [L1 n10][caída←][ n12 ][ n12 ][rampa←][m.tubo←][ n14 ][SALIDA n14][⤴ salto →][isla n6]   T1: ←
//   z=1  [curva ┌][ n10 ][m.tubo→][rampa→][ n8 ][ n8 ][ n8 ][ n8 ][ caída → n8→n6 ][L2 n6, paja]   T2: →
//   z=2                                       [HOYO n4][ n4 ][m.tubo←][rampa←][ n6 ][curva ┘ n6]   T3: ←
//
// Camino seguro (par 4): de terraza en terraza; en cada giro la bola cae a un rincón con paja:
//   1. T1 hacia el oeste (medio tubo y rampa); la caída la deja en el rincón L1, contra la paja;
//   2. desde L1, al sur: la curva la gira al este y recorre T2 hasta la caída del este (rincón L2);
//   3. desde L2, al sur: la curva la gira al oeste y recorre T3 (rampa y medio tubo) hasta el verde;
//   4. putt.
// Atajo: desde la salida, al este y suave por la rampa de salto: se salta las dos primeras terrazas y
// aterriza en la isla junto al rincón L2: 3 golpes. Corto, cae al terreno; largo, choca con la paja del fondo.

const N4 = 4;
const N5 = 5;
const N6 = 6;
const N8 = 8;
const N9 = 9;
const N10 = 10;
const N12 = 12;
const N13 = 13;
const N14 = 14;
const ROCK = { soportes: 'roca' };
const LOSA = { material: 'piedra', aspecto: 'losas', ...ROCK };

export default {
  id: 'cascadas4',
  nombre: 'La cascada',
  par: 4,
  tema: 'cascadas',
  terreno: { colinas: 1.8 },
  estiloPared: 'piedra',
  piezas: [
    // T1: de la salida hacia el oeste (el borde sur de la salida cae a la plataforma: el atajo)
    { tipo: 'salida', x: 5, z: 0, nivel: N14, abierto: ['S'], ...ROCK },
    { tipo: 'suelo', x: 4, z: 0, nivel: N14, pared: ['S'], ...LOSA },
    { tipo: 'medio-tubo', x: 3, z: 0, nivel: N13, rot: 90, sube: true, ...LOSA },
    { tipo: 'rampa', x: 2, z: 0, nivel: N12, rot: 90, ...LOSA },
    { tipo: 'suelo', x: 1, z: 0, nivel: N12, pared: ['S'], ...LOSA },
    { tipo: 'caida', x: 0, z: 0, nivel: N12, rot: 270, pared: ['S'], ...LOSA },
    { tipo: 'suelo', x: -1, z: 0, nivel: N10, ...LOSA }, // L1
    // T2: hacia el este, por rampas hasta la plataforma
    { tipo: 'curva', x: -1, z: 1, nivel: N10, rot: 270, ...LOSA },
    { tipo: 'medio-tubo', x: 0, z: 1, nivel: N9, rot: 270, sube: true, ...LOSA },
    { tipo: 'rampa', x: 1, z: 1, nivel: N8, rot: 270, ...LOSA },
    { tipo: 'rampa', x: 2, z: 1, nivel: 7, rot: 270, ...LOSA },
    { tipo: 'rampa', x: 3, z: 1, nivel: N6, rot: 270, ...LOSA },
    // La plataforma (L2, n6): aquí acaban T2 y el atajo
    { tipo: 'suelo', x: 4, z: 1, nivel: N6, pared: ['N', 'S'], ...LOSA },
    { tipo: 'suelo', x: 5, z: 1, nivel: N6, abierto: ['N'], pared: ['S'], ...LOSA },
    // T3: hacia el oeste, hasta el verde (entra por una curva)
    { tipo: 'curva', x: 5, z: 2, nivel: N6, rot: 180, ...LOSA },
    { tipo: 'rampa', x: 4, z: 2, nivel: N5, rot: 90, ...LOSA },
    { tipo: 'medio-tubo', x: 3, z: 2, nivel: N4, rot: 90, sube: true, ...LOSA },
    ...[2, 1, 0].map((x) => ({ tipo: 'suelo', x, z: 2, nivel: N4, pared: ['N'] })),
    { tipo: 'hoyo', x: -1, z: 2, nivel: N4, pared: ['N'] },
  ],
  obstaculos: [
    { tipo: 'paja', x: -1.39, z: 0, nivel: N10, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: 5.39, z: 1, nivel: N6, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: -1.39, z: 2, nivel: N4, rot: 90, largo: 1.8, fondo: 0.45 },
  ],
  decoracion: [
    // La cascada grande, al oeste: cae desde lo alto del acantilado y da bruma a todo el hoyo
    { tipo: 'cascada', x: -1.7, z: 1, y: 7, rot: 90, ancho: 3.4, alto: 5.4 },
    { tipo: 'roca', x: -2.9, z: 0.2, y: 1.6, escala: 2.6 },
    { tipo: 'roca', x: -2.9, z: 1.9, y: 1.6, escala: 2.8, rot: 60 },
    { tipo: 'roca', x: -2.4, z: 3.2, escala: 1.6 },
    { tipo: 'roca', x: 6.5, z: 0.4, y: 3, escala: 1.9, rot: 30 },
    { tipo: 'roca', x: 6.6, z: 2.4, y: 1.4, escala: 1.7 },
    { tipo: 'roca', x: 2, z: -1.4, y: 5, escala: 1.5, rot: 80 },
    { tipo: 'roca', x: 1, z: 3.6, escala: 1.4 },
    { tipo: 'helecho', x: 6.3, z: 1.3, y: 2.9, escala: 1.2 },
    { tipo: 'helecho', x: 3.4, z: 3.4, escala: 1.2 },
    { tipo: 'helecho', x: -2.2, z: 2.6, escala: 1.1 },
    { tipo: 'helecho', x: 0.6, z: -1.3, y: 6, escala: 1.1 },
    { tipo: 'tronco', x: 1.6, z: 3.7, rot: 5, escala: 1.1 },
    { tipo: 'tronco', x: 4.2, z: -1.1, y: 7, rot: 170 },
  ],
  rutaPrueba: [
    { angulo: 270, velocidad: 8, salto: { tipo: 'parada', nombre: 'Al rincón L1', zona: { x0: -1, x1: -1, z0: 0, z1: 0, nivel: N10 } } },
    { angulo: 180, velocidad: 8, salto: { tipo: 'parada', nombre: 'A la plataforma', zona: { x0: 4, x1: 5, z0: 1, z1: 1, nivel: N6 } } },
    { angulo: 180, velocidad: 10 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 3, salto: { nombre: 'La caída de la cascada', zona: { x0: 5, x1: 5, z0: 1, z1: 2, nivel: N6 } } },
    { angulo: 180, velocidad: 7 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: -1, z: 2, nivel: N4 },
    { x: 7, z: 1, nivel: N6 },
    { x: 2, z: 1, nivel: N8 },
    { x: -1, z: 1, nivel: N10 },
    { x: 0, z: 0, nivel: N12 },
    { x: 5, z: 0, nivel: N14 },
  ],
};
