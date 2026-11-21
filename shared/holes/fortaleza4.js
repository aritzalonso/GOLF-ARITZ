// La Fortaleza, hoyo 4: "La torre del homenaje". Par 5. La gran torre: se sube en espiral por fuera,
// con curvas peraltadas, un tramo estrecho de madera sin barandilla y un ascensor que lleva a la cima,
// donde está el hoyo (a 3,5 m).
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); ▓ = muralla (lo alto de la
// torre, inalcanzable):
//
//   z=-4  [curva-p n5][ n5 ][rampa← n4→5][ n4 ][curva-p n4]    lado norte (hacia el oeste)
//   z=-3  [rampa↓ n5→4][ ▓ ][ ▓ ][ ▓ ][pasarela n4]            ← tramo estrecho (1 m, sin baranda)
//   z=-2  [rampa↓ n4→3][ ▓ ][CIMA n7 HOYO][ ▓ ][pasarela n4]
//   z=-1  [ n3 ][ n3 ][ASCENSOR n3→n7][ ▓ ][rampa↑ n3→4]       rellano del ascensor
//   z= 0  [SALIDA n1][rampa→ n1→2][ n2 ][rampa→ n2→3][curva-p n3]   lado sur (hacia el este)
//   z= 1                          [pasarela + TRAMPOLÍN n2]          el atajo
//          x=0        1           2         3          4
//
// Camino seguro (par 5):
//   1. lado sur: dos rampas hasta la curva peraltada SE;
//   2. lado este por la pasarela estrecha y la curva peraltada NE, hasta el lado norte;
//   3. lado norte con su rampa, la curva NO y las dos rampas de bajada hasta el rellano;
//   4. al ascensor cuando está abajo (sube 2 m);
//   5. putt desde el ascensor, arriba.
// Atajo: desde la casilla (2, 0), por una pasarela de 0,8 m sin barandilla hasta el trampolín, que
// lanza la bola por encima de la torre hasta la cima. Torcido, te caes de la pasarela.

const N1 = 1;
const N2 = 2;
const N3 = 3;
const N4 = 4;
const N5 = 5;
const N7 = 7; // la cima

// Las vueltas de la espiral son casillas vecinas a distinta altura: la pared entre ellas es a
// propósito (`pared`, sin el aviso de "no encaja")
const TODOS = ['N', 'E', 'S', 'O'];
const piedra = { material: 'piedra', pared: TODOS };
const adoquin = { material: 'piedra', aspecto: 'adoquines', pared: TODOS };
const torre = { estiloPared: 'almena', soportes: 'muralla' };

export default {
  id: 'fortaleza4',
  nombre: 'La torre del homenaje',
  par: 5,
  tema: 'castillo',
  estiloPared: 'almena',
  soportes: 'muralla',
  piezas: [
    // Lado sur, hacia el este
    { tipo: 'salida', x: 0, z: 0, nivel: N1, ...adoquin, soportes: 'roca' },
    { tipo: 'rampa', x: 1, z: 0, nivel: N1, rot: 90, ...adoquin }, // sube hacia el este
    { tipo: 'suelo', x: 2, z: 0, nivel: N2, ...adoquin },
    { tipo: 'rampa', x: 3, z: 0, nivel: N2, rot: 90, ...adoquin },
    { tipo: 'curva-peraltada', x: 4, z: 0, nivel: N3, rot: 180, ...piedra }, // entra por el O y sale al N
    // Atajo: una pasarela estrecha sin barandilla, colgada sobre el vacío, con el trampolín al final
    { tipo: 'pasarela', x: 2, z: 1, nivel: N2, ancho: 0.4, material: 'madera', soportes: 'madera' },
    // Lado este, hacia el norte, con el tramo estrecho
    { tipo: 'rampa', x: 4, z: -1, nivel: N3, ...adoquin }, // sube hacia el norte
    { tipo: 'pasarela', x: 4, z: -2, nivel: N4, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'pasarela', x: 4, z: -3, nivel: N4, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'curva-peraltada', x: 4, z: -4, nivel: N4, rot: 90, ...piedra }, // entra por el S y sale al O
    // Lado norte, hacia el oeste
    { tipo: 'suelo', x: 3, z: -4, nivel: N4, ...piedra },
    { tipo: 'rampa', x: 2, z: -4, nivel: N4, rot: 270, ...adoquin }, // sube hacia el oeste
    { tipo: 'suelo', x: 1, z: -4, nivel: N5, ...piedra },
    { tipo: 'curva-peraltada', x: 0, z: -4, nivel: N5, ...piedra }, // entra por el E y sale al S
    // Lado oeste, hacia el sur, y el rellano del ascensor
    // El lado oeste BAJA dos rampas hacia el sur: la bola rueda sola hasta el rellano del ascensor
    { tipo: 'rampa', x: 0, z: -3, nivel: N4, ...adoquin },
    { tipo: 'rampa', x: 0, z: -2, nivel: N3, ...adoquin },
    { tipo: 'suelo', x: 0, z: -1, nivel: N3, ...piedra },
    { tipo: 'suelo', x: 1, z: -1, nivel: N3, ...piedra, abierto: ['E'] }, // al ascensor
    // (2, -1): el pozo del ascensor. Sus paredes de abajo hacen de topes y apartan la bola de los
    // soportes de la torre. La cima, encima: abierta al sur (al ascensor)
    { tipo: 'hueco', x: 2, z: -1, nivel: N3, ...piedra },
    { tipo: 'hoyo', x: 2, z: -2, nivel: N7, ...piedra, ...torre, abierto: ['S'] },
    // Lo alto de la torre alrededor de la cima (inalcanzable)
    ...[[1, -2], [1, -3], [2, -3], [3, -3], [3, -2], [3, -1]].map(([x, z]) => ({ tipo: 'muralla', x, z, nivel: 8, material: 'piedra', estiloPared: 'almena' })),
  ],
  obstaculos: [
    // El ascensor: sube de n3 a n7 (2 m) en 2,5 s y espera 2,5 s arriba y abajo (ciclo de 10 s)
    { tipo: 'plataforma', x: 2, z: -1, nivel: N3, destino: { x: 0, z: 0, nivel: 4 }, duracion: 2.5, pausa: 2.5, material: 'piedra', barandas: ['E'] },
    // El trampolín del final de la pasarela: lanza siempre hacia el norte, por encima de la torre hasta la cima
    { tipo: 'trampolin', x: 2, z: 1.3, nivel: N2, direccion: 'fija', angulo: 65, fuerza: 11, ancho: 0.7, largo: 0.8 },
  ],
  decoracion: [
    { tipo: 'estandarte', x: 2, z: -2.65, nivel: N7, color: 0 },
    { tipo: 'estandarte', x: 4.65, z: 0.6, nivel: N3, rot: 90, color: 1 },
    { tipo: 'estandarte', x: 4.65, z: -4.6, nivel: N4, rot: 90, color: 0 },
    { tipo: 'estandarte', x: -0.65, z: -4.6, nivel: N5, rot: 270, color: 1 },
    { tipo: 'antorcha', x: 1.6, z: -2.45, nivel: N7 },
    { tipo: 'antorcha', x: -0.6, z: -0.6, nivel: N5 },
    { tipo: 'antorcha', x: -0.6, z: 0.4, nivel: N1 },
    { tipo: 'torre', x: 6.5, z: 2.5, escala: 0.9 },
    { tipo: 'torre', x: -2.5, z: -6.5, escala: 0.9 },
  ],
  // Camino seguro (prompt 16b: cada golpe con una ventana de al menos el 15 %)
  rutaPrueba: [
    { angulo: 90, velocidad: 8.5 }, // lado sur hasta la curva peraltada SE
    { objetivo: { x: 4, z: -4 }, velocidad: 7.5 }, // lado este (pasarela estrecha) y curva NE
    { objetivo: { x: 0, z: -4.4 }, velocidad: 7 }, // lado norte por fuera de la curva NO y bajada al rellano
    // Al ascensor cuando está abajo (abajo de 0 a 2,5 s de cada 10)
    { objetivo: { x: 2, z: -1 }, velocidad: 4, momento: { periodo: 10, desde: 0, hasta: 1.5 } },
    // Arriba (de 5 a 7,5 s): putt a la cima
    { objetivo: 'hoyo', momento: { periodo: 10, desde: 4.75, hasta: 7.5 } },
  ],
  // Atajo: a la casilla del trampolín, por la pasarela estrecha al trampolín, que la deja en la cima
  rutaAtajo: [
    { angulo: 90, velocidad: 5 },
    { objetivo: { x: 2, z: 1.3 }, velocidad: 5 },
    { objetivo: 'hoyo' },
  ],
  // La presentación gira alrededor de la torre: de la cima a la salida, vuelta a vuelta
  camara: [
    { x: 2, z: -2, nivel: N7 },
    { x: 1, z: -3, nivel: N7 },
    { x: 1, z: -1, nivel: 6 },
    { x: 0, z: -2, nivel: N5 },
    { x: 0, z: -4, nivel: N5 },
    { x: 2, z: -4, nivel: N4 },
    { x: 4, z: -4, nivel: N4 },
    { x: 4, z: -2, nivel: N4 },
    { x: 4, z: 0, nivel: N3 },
    { x: 2, z: 0, nivel: N2 },
    { x: 0, z: 0, nivel: N1 },
  ],
};
