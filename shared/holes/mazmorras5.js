// Las Mazmorras, hoyo 5: "El pozo". Par 5. Un pozo cuadrado: se baja en espiral por el anillo de las
// paredes, desde 5 m de altura (rampa, caídas, tubo, rampa y medio tubo), de esquina en esquina
// (cada esquina, con un jergón de paja que para la bola), hasta el fondo: el bloque de 2 × 2 del
// centro, a 1 m, donde está el hoyo.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m):
//
//   z=-3  [esquina n8 ][tubo↓ n8→7][caída→ n7][esquina n6]
//   z=-2  [caída↑ n9 + brocal][HOYO n2][ n2 ][rampa↓ n6→5]
//   z=-1  [rampa↑ n10→9][rampa↑ n3→2][ n2 ][m.tubo↓ n5→4]
//   z= 0  [SALIDA n10 ][curva-p n3 ][caída← n4][esquina n4]
//          x=0          1          2         3
//
// Camino seguro (par 5): un golpe por lado, de paja en paja:
//   1. lado oeste: rampa y caída hasta la esquina NO; 2. lado norte: tubo y caída hasta la NE;
//   3. lado este: rampa y medio tubo hasta la SE; 4. lado sur: la caída a la curva peraltada, que
//   gira la bola hacia el norte y la mete rampa abajo en el fondo, hacia el hoyo; 5. putt.
// Atajo: muy suave, parar la bola en la caída del lado oeste (con un "brocal" de paja que solo deja un
// hueco de 0,7 m hacia el pozo) y tirarse al fondo: 3,5 m de caída sobre la casilla del hoyo; la bola
// bota mucho (si se sale del fondo, al vacío).

const N2 = 2; // el fondo del pozo
const N3 = 3;
const N4 = 4;
const N5 = 5;
const N6 = 6;
const N7 = 7;
const N8 = 8;
const N9 = 9;
const N10 = 10;

const losa = { material: 'piedra' };
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
// El fondo linda con la espiral, mucho más alta: las paredes entre ellos son a propósito
const TODOS = ['N', 'E', 'S', 'O'];

export default {
  id: 'mazmorras5',
  nombre: 'El pozo',
  par: 5,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // Lado oeste, hacia el norte
    { tipo: 'salida', x: 0, z: 0, nivel: N10, ...losa, pared: ['E'] },
    { tipo: 'rampa', x: 0, z: -1, nivel: N9, rot: 180, ...adoquin }, // baja al norte (una rampa recta: el medio tubo desviaba la bola hacia el pozo)
    { tipo: 'caida', x: 0, z: -2, nivel: N9, ...adoquin, abierto: ['E'] }, // cae al norte; al este, el pozo
    { tipo: 'suelo', x: 0, z: -3, nivel: N8, ...losa }, // esquina NO (paja)
    // Lado norte, hacia el este
    { tipo: 'tubo', x: 1, z: -3, nivel: N7, rot: 270, sube: true, ...losa }, // baja al este
    { tipo: 'caida', x: 2, z: -3, nivel: N7, rot: 90, ...adoquin, pared: ['S'] }, // cae al este
    { tipo: 'suelo', x: 3, z: -3, nivel: N6, ...losa }, // esquina NE (paja)
    // Lado este, hacia el sur
    { tipo: 'rampa', x: 3, z: -2, nivel: N5, ...adoquin }, // baja al sur
    { tipo: 'medio-tubo', x: 3, z: -1, nivel: N4, sube: true, ...losa }, // baja al sur
    { tipo: 'suelo', x: 3, z: 0, nivel: N4, ...losa }, // esquina SE (paja)
    // Lado sur, hacia el oeste: la caída a la curva que mete la bola en el fondo
    { tipo: 'caida', x: 2, z: 0, nivel: N4, rot: 270, ...adoquin, pared: ['N'] }, // cae al oeste
    { tipo: 'curva-peraltada', x: 1, z: 0, nivel: N3, rot: 270, ...losa, pared: ['O'] }, // entra por el E y sale al N
    // El fondo del pozo
    { tipo: 'rampa', x: 1, z: -1, nivel: N2, rot: 180, ...adoquin, pared: TODOS }, // baja al norte, al fondo
    { tipo: 'hoyo', x: 1, z: -2, nivel: N2, ...losa, pared: TODOS },
    { tipo: 'suelo', x: 2, z: -1, nivel: N2, ...losa, pared: TODOS },
    { tipo: 'suelo', x: 2, z: -2, nivel: N2, ...losa, pared: TODOS },
  ],
  obstaculos: [
    // Jergones de paja en las esquinas, contra la pared de enfrente: paran la bola en seco
    { tipo: 'paja', x: 0, z: -3.275, nivel: N8, largo: 1.7, fondo: 0.9 }, // NO, contra el norte: gruesa, deja la bola en la línea del tubo
    // Paja contra las paredes oeste y sur de la salida: un golpe a lo loco contra ellas no rebota hasta
    // el pozo
    { tipo: 'paja', x: -0.4, z: 0, nivel: N10, rot: 90, largo: 1.7, fondo: 0.3 },
    { tipo: 'paja', x: 0, z: 0.4, nivel: N10, largo: 1.7, fondo: 0.3 },
    // El brocal del pozo en el lado oeste: paja a lo largo del borde abierto, con un hueco de 0,7 m al
    // sur (donde se para la bola tirada suave). Las bolas que pasan rodando no caen al pozo por error
    { tipo: 'paja', x: 0.4, z: -1.825, nivel: N9, rot: 90, largo: 1.3, fondo: 0.3 },
    { tipo: 'paja', x: 3.4, z: -3, nivel: N6, rot: 90, largo: 1.7, fondo: 0.4 }, // NE, contra el este
    { tipo: 'paja', x: 3, z: 0.4, nivel: N4, largo: 1.7, fondo: 0.4 }, // SE, contra el sur
  ],
  decoracion: [
    { tipo: 'antorcha', x: -0.65, z: 0.4, nivel: N10 },
    { tipo: 'antorcha', x: -0.65, z: -3.4, nivel: N7 },
    { tipo: 'antorcha', x: 3.65, z: -3.4, nivel: N5 },
    { tipo: 'antorcha', x: 3.65, z: 0.4, nivel: N3 },
    { tipo: 'antorcha', x: 2.4, z: -2.4, nivel: N2 },
    { tipo: 'cadena', x: 1.5, z: -1.5, y: 3, alto: 8 },
    { tipo: 'cadena', x: 2.2, z: -2.2, y: 4, alto: 7 },
    { tipo: 'reja', x: -2.2, z: -1.5, rot: 90 },
    { tipo: 'barril', x: 4.6, z: -2.4 },
  ],
  // Camino seguro (cada golpe ≥ 15 %, prueba J): un lado por golpe, de paja en paja
  rutaPrueba: [
    { angulo: 0, velocidad: 5 }, // lado oeste, a la paja NO
    { angulo: 90, velocidad: 5.5 }, // lado norte por el tubo, a la paja NE
    { angulo: 180, velocidad: 5 }, // lado este, a la paja SE
    { objetivo: { x: 1, z: 0 }, velocidad: 6.5 }, // lado sur: la caída a la curva, que la mete en el fondo
    { objetivo: 'hoyo' },
  ],
  // Atajo: muy suave, parar en el borde del pozo (la caída del lado oeste), y tirarse al fondo
  rutaAtajo: [
    { angulo: 0, velocidad: 1.75 },
    { angulo: 90, velocidad: 2.25, salto: { nombre: 'Al pozo', zona: { x0: 1, x1: 2, z0: -2, z1: -1, nivel: N2 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 1, z: -2, nivel: N2 },
    { x: 1, z: 0, nivel: N3 },
    { x: 3, z: 0, nivel: N3 },
    { x: 3, z: -3, nivel: N5 },
    { x: 0, z: -3, nivel: N7 },
    { x: 0, z: 0, nivel: N10 },
  ],
};
