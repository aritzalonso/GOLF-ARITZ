// Las Cascadas, hoyo 5: "La cueva tras la cascada". Par 5. Un pasadizo oscuro detrás de la cascada:
// túneles, arcos, una corriente que te mete hacia dentro y cuatro cámaras de paja, hasta el hoyo.
// Tema `cueva` (oscuro, con bordes ámbar y la bola con brillo).
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…5; n = nivel (0,5 m); → ← = por dónde va:
//
//   z=0  [SALIDA n8][rampa →][rampa →][ARCO n6][túnel n6][ PA n6 ]     fila 1: → (corriente a favor)
//   z=1  [ PB n4  ][ n4 ][rampa ←][rampa ←][túnel n6][curva ┘n6]      fila 2: ←
//   z=2  [curva ┌ n4][ n4 ][ARCO n4][rampa →][túnel n3][ PC n3 ]      fila 3: →
//   z=3  [   ][HOYO n4→n3][ n3 ][ n3 ][ n3 ][curva ┘ n3]               fila 4: ←
//
// Camino seguro (par 5): de cámara en cámara, siempre contra la paja del rincón:
//   1. de la salida (fuera, en lo alto) por las dos rampas, la boca (el arco) y el túnel, con la corriente a
//      favor, hasta la cámara PA;
//   2. desde PA, al sur: la curva la gira al oeste: túnel, rampas abajo, hasta la cámara PB;
//   3. desde PB, al sur: la curva la gira al este: arco, rampa y túnel hasta la cámara PC;
//   4. desde PC, al sur: la curva la gira al oeste hasta cerca del hoyo;
//   5. putt.
// Atajo: desde la salida, al sur y suave: el borde de la salida cae 2 m (por la boca de la cueva) directo a
// la cámara PB y se salta las dos primeras: hoyo en 3. Flojo, se queda en la salida; fuerte, pasa de la
// cámara y cae al terreno.

const N2 = 2;
const N3 = 3;
const N4 = 4;
const N5 = 5;
const N6 = 6;
const N7 = 7;
const N8 = 8;
const ROCK = { soportes: 'roca' };
const LOSA = { material: 'piedra', aspecto: 'losas', ...ROCK };

export default {
  id: 'cascadas5',
  nombre: 'La cueva tras la cascada',
  par: 5,
  tema: 'cueva',
  terreno: { colinas: 1.2 },
  estiloPared: 'piedra',
  piezas: [
    // Fila 1: de la salida, por la boca, a la cámara PA
    { tipo: 'salida', x: 0, z: 0, nivel: N8, abierto: ['S'], ...ROCK },
    { tipo: 'rampa', x: 1, z: 0, nivel: N7, rot: 270, ...LOSA },
    { tipo: 'rampa', x: 2, z: 0, nivel: N6, rot: 270, ...LOSA },
    { tipo: 'arco', x: 3, z: 0, nivel: N6, rot: 90, ...LOSA },
    { tipo: 'tunel', x: 4, z: 0, nivel: N6, rot: 90, ...LOSA },
    { tipo: 'suelo', x: 5, z: 0, nivel: N6, ...LOSA }, // PA
    // Fila 2: hacia el oeste
    { tipo: 'curva', x: 5, z: 1, nivel: N6, rot: 180, ...LOSA },
    { tipo: 'tunel', x: 4, z: 1, nivel: N6, rot: 90, ...LOSA },
    { tipo: 'rampa', x: 3, z: 1, nivel: N5, rot: 90, ...LOSA },
    { tipo: 'rampa', x: 2, z: 1, nivel: N4, rot: 90, ...LOSA },
    { tipo: 'rampa', x: 1, z: 1, nivel: N3, rot: 90, ...LOSA },
    { tipo: 'suelo', x: 0, z: 1, nivel: N3, abierto: ['N'], ...LOSA }, // PB (aquí cae el atajo)
    // Fila 3: hacia el este
    { tipo: 'curva', x: 0, z: 2, nivel: N3, rot: 270, ...LOSA },
    { tipo: 'suelo', x: 1, z: 2, nivel: N3, pared: ['N', 'S'], ...LOSA },
    { tipo: 'arco', x: 2, z: 2, nivel: N3, rot: 90, ...LOSA },
    { tipo: 'rampa', x: 3, z: 2, nivel: N2, rot: 270, ...LOSA },
    { tipo: 'tunel', x: 4, z: 2, nivel: N2, rot: 90, ...LOSA },
    { tipo: 'suelo', x: 5, z: 2, nivel: N2, pared: ['N'], ...LOSA }, // PC
    // Fila 4: hacia el oeste, hasta el hoyo
    { tipo: 'curva', x: 5, z: 3, nivel: N2, rot: 180, ...LOSA },
    ...[4, 3, 2].map((x) => ({ tipo: 'suelo', x, z: 3, nivel: N2, pared: ['N'], ...LOSA })),
    { tipo: 'hoyo', x: 1, z: 3, nivel: N2, pared: ['N'], ...LOSA },
  ],
  obstaculos: [
    // La corriente que mete la bola hacia dentro: bajo el arco y el túnel de la fila 1
    { tipo: 'cinta', x: 3.5, z: 0, nivel: N6, rot: 90, largo: 3.9, ancho: 1.9, velocidadCinta: 2, arrastre: 3, aspecto: 'corriente' },
    // Topes de paja: las cámaras
    { tipo: 'paja', x: 5.39, z: 0, nivel: N6, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: -0.39, z: 1, nivel: N3, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: 5.39, z: 2, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: 0.61, z: 3, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45 },
  ],
  decoracion: [
    // La cascada: cae por delante de la boca (el telón de agua que se ve desde dentro)
    { tipo: 'cascada', x: 3, z: -0.75, y: 6.5, rot: 180, ancho: 3.2, alto: 4.9 },
    { tipo: 'roca', x: 1.6, z: -1.4, y: 3, escala: 2.2 },
    { tipo: 'roca', x: 4.8, z: -1.3, y: 3, escala: 2.1, rot: 40 },
    { tipo: 'roca', x: 6.7, z: 1.5, escala: 1.7 },
    { tipo: 'roca', x: -1.3, z: 2.8, escala: 1.6, rot: 70 },
    { tipo: 'helecho', x: 2, z: -0.9, y: 3.9, escala: 1.1 },
    { tipo: 'helecho', x: 6.4, z: 3.4, escala: 1.2 },
    // Antorchas y la luz de fuera que entra por la boca
    { tipo: 'luz', x: 3, z: 0, nivel: N6, alto: 8 },
    { tipo: 'antorcha', x: 4.65, z: 0.35, nivel: N6 },
    { tipo: 'antorcha', x: 4.65, z: 1.65, nivel: N6 },
    { tipo: 'antorcha', x: 0.6, z: 1.6, nivel: N3 },
    { tipo: 'antorcha', x: 4.65, z: 2.35, nivel: N2 },
    { tipo: 'antorcha', x: 2.6, z: 3.65, nivel: N2 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 3.5, salto: { tipo: 'parada', nombre: 'A la cámara PA', zona: { x0: 5, x1: 5, z0: 0, z1: 0, nivel: N6 } } },
    { angulo: 170, velocidad: 8, salto: { tipo: 'parada', nombre: 'A la cámara PB', zona: { x0: 0, x1: 0, z0: 1, z1: 1, nivel: N3 } } },
    { angulo: 180, velocidad: 10, salto: { nombre: 'A la cámara PC', zona: { x0: 4, x1: 5, z0: 2, z1: 2, nivel: N2 } } },
    { angulo: 180, velocidad: 8 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 2.5, salto: { nombre: 'La caída por la boca', zona: { x0: 0, x1: 1, z0: 2, z1: 2, nivel: N3 } } },
    { angulo: 180, velocidad: 10 },
    { angulo: 180, velocidad: 8 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 1, z: 3, nivel: N2 },
    { x: 5, z: 3, nivel: N2 },
    { x: 5, z: 2, nivel: N2 },
    { x: 0, z: 2, nivel: N3 },
    { x: 0, z: 1, nivel: N3 },
    { x: 5, z: 1, nivel: N6 },
    { x: 3, z: 0, nivel: N6 },
    { x: 0, z: 0, nivel: N8 },
  ],
};
