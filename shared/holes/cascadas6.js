// Las Cascadas, hoyo 6: "El gran salto". Par 5. El gran final: se sube el acantilado y se baja por la cascada
// gigante hasta el hoyo, al pie.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…9; n = nivel (0,5 m); ≈ = agua:
//
//   z=0  [SALIDA n0][≈ tronco →][≈ tronco][ASCENSOR n0→n8][ n8 ][CATAPULTA n8]   ·  ·  ·  [ T n8 ]
//   z=1                                   [⤴ salto n8]                                  [ CASCADA ↓ ]   (la
//   z=2                                                                                  [ medio tubo ]   cascada
//   z=3                                                                                  [ medio tubo ]   gigante)
//   z=4                                                                                  [ medio tubo ]
//   z=5                 [ n0 ][ n0 ][ n0 ][HOYO n0][ n0 ][ n0 ][ n0 ]  ← el verde del pie (paja al sur y al este)
//
// Camino seguro (par 5; hay que esperar a cada obstáculo, ciclo común de 10 s):
//   1. de la salida al tronco cuando está atracado, y el tronco cruza el canal;
//   2. del tronco al ascensor cuando está abajo: sube 4 m;
//   3. desde lo alto, a la boca de la catapulta, que cruza el barranco y deja la bola en la cumbre T;
//   4. desde T, al sur: por el medio tubo de la cascada hasta el pie, contra la paja;
//   5. putt largo al hoyo (el verde del pie).
// Atajo: desde lo alto del ascensor, al sur: la rampa de salto lanza la bola por encima del barranco, 4 m
// más abajo, al verde del pie, junto al hoyo (ventana muy estrecha y puntería fina): 4 golpes.

const N0 = 0;
const N2 = 2;
const N4 = 4;
const N6 = 6;
const N8 = 8;
const ROCK = { soportes: 'roca' };
const LOSA = { material: 'piedra', aspecto: 'losas', ...ROCK };
const CHANNEL = { tipo: 'hueco', nivel: N0, fondo: 'agua' };

export default {
  id: 'cascadas6',
  nombre: 'El gran salto',
  par: 5,
  tema: 'cascadas',
  terreno: { colinas: 2 },
  estiloPared: 'piedra',
  piezas: [
    // La orilla de la salida, el canal del tronco y el pozo del ascensor
    { tipo: 'salida', x: 0, z: 0, nivel: N0 },
    { ...CHANNEL, x: 1, z: 0 },
    { ...CHANNEL, x: 2, z: 0 },
    { tipo: 'hueco', x: 3, z: 0, nivel: N0, abierto: ['E', 'S'] },
    // La cumbre: lo alto del ascensor, la catapulta y, al otro lado del barranco, T
    { tipo: 'suelo', x: 4, z: 0, nivel: N8, abierto: ['O'], ...LOSA },
    { tipo: 'suelo', x: 5, z: 0, nivel: N8, ...LOSA },
    { tipo: 'suelo', x: 9, z: 0, nivel: N8, ...LOSA }, // T
    // El atajo: rampa de salto al sur de lo alto del ascensor
    { tipo: 'rampa-salto', x: 3, z: 1, nivel: N8, rot: 180, inclinacion: 'media', abierto: ['N'], ...ROCK },
    // La cascada gigante: cuatro medios tubos que bajan 2 niveles cada uno (4 m en total)
    { tipo: 'medio-tubo', x: 9, z: 1, nivel: N6, rot: 0, sube: 2, ...LOSA },
    { tipo: 'medio-tubo', x: 9, z: 2, nivel: N4, rot: 0, sube: 2, ...LOSA },
    { tipo: 'medio-tubo', x: 9, z: 3, nivel: N2, rot: 0, sube: 2, ...LOSA },
    { tipo: 'medio-tubo', x: 9, z: 4, nivel: N0, rot: 0, sube: 2, ...LOSA },
    // El verde del pie
    ...[3, 4, 6, 7, 8, 9].map((x) => ({ tipo: 'suelo', x, z: 5, nivel: N0 })),
    { tipo: 'hoyo', x: 5, z: 5, nivel: N0 },
    // La explanada estrecha bajo el acantilado, donde aterriza el atajo
    { tipo: 'suelo', x: 3, z: 4, nivel: N0 },
  ],
  obstaculos: [
    // El tronco: de la orilla de la salida a la del ascensor (ciclo de 10 s)
    { tipo: 'plataforma', x: 1, z: 0, nivel: N0, destino: { x: 1, z: 0, nivel: 0 }, duracion: 2, pausa: 3, material: 'arena', barandas: ['N', 'S'], aspecto: 'tronco' },
    // El ascensor: sube de n0 a n8 (4 m) en 2 s y espera 3 s arriba y abajo (ciclo de 10 s)
    { tipo: 'plataforma', x: 3, z: 0, nivel: N0, destino: { x: 0, z: 0, nivel: 8 }, duracion: 2, pausa: 3, material: 'arena', barandas: ['N'], aspecto: 'tronco', desfase: 5 },
    // La catapulta: boca al oeste, lanza al este por encima del barranco hasta T
    { tipo: 'canon', aspecto: 'catapulta', x: 5, z: 0, nivel: N8, rot: 90, angulo: 0, inclinacion: 50, fuerza: 8.75, boca: 0.9, ancho: 1.5 },
    // Topes de paja: T, el pie de la cascada y el verde
    { tipo: 'paja', x: 9.39, z: 0, nivel: N8, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: 9, z: 5.39, nivel: N0, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: 9.39, z: 5, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
  ],
  decoracion: [
    // La cascada gigante: cae por el acantilado, al este del medio tubo (la bajada de la bola), hasta el pie
    { tipo: 'cascada', x: 10.2, z: 2.5, y: 4.3, rot: 270, ancho: 5.6, alto: 4.3 },
    { tipo: 'cascada', x: 8.1, z: -0.8, y: 4.3, rot: 180, ancho: 2.6, alto: 4.3 },
    // Rocas del acantilado y del barranco
    { tipo: 'roca', x: 10.9, z: 0.2, escala: 2.6 },
    { tipo: 'roca', x: 10.8, z: 4.6, escala: 2.4, rot: 50 },
    { tipo: 'roca', x: 11.2, z: 2.6, escala: 2.8, rot: 20 },
    { tipo: 'roca', x: 7, z: 2.5, escala: 2.3, rot: 80 },
    { tipo: 'roca', x: 6.8, z: 0.6, y: 0.6, escala: 2.2, rot: 30 },
    { tipo: 'roca', x: 1.5, z: -1.3, escala: 1.8 },
    { tipo: 'roca', x: 4.5, z: -1.4, escala: 1.6, rot: 120 },
    { tipo: 'roca', x: 2.2, z: 2.2, escala: 2.0, rot: 10 },
    { tipo: 'roca', x: 0.8, z: 4.8, escala: 1.5 },
    { tipo: 'helecho', x: 4.4, z: 3.4, escala: 1.2 },
    { tipo: 'helecho', x: 7.6, z: 6.0, escala: 1.2 },
    { tipo: 'helecho', x: 1.4, z: 1.5, escala: 1.1 },
    { tipo: 'helecho', x: 8, z: 1.2, escala: 1.1 },
    { tipo: 'helecho', x: 5.8, z: -1.1, escala: 1.1 },
    { tipo: 'tronco', x: 1.2, z: 3.4, rot: 20 },
    { tipo: 'tronco', x: 6.3, z: 6.1, rot: 175, escala: 1.1 },
    { tipo: 'nenufar', x: 1.6, z: 1.6, y: -0.05, rot: 40 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 3, momento: { periodo: 10, desde: 0.3, hasta: 2.5 } },
    { angulo: 90, velocidad: 5, momento: { periodo: 10, desde: 5.3, hasta: 7.5 } },
    { angulo: 90, velocidad: 7, momento: { periodo: 10, desde: 0.3, hasta: 2.7 } },
    { angulo: 180, velocidad: 5 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 90, velocidad: 3, momento: { periodo: 10, desde: 0.3, hasta: 2.5 } },
    { angulo: 90, velocidad: 5, momento: { periodo: 10, desde: 5.3, hasta: 7.5 } },
    { angulo: 180, velocidad: 7.5, momento: { periodo: 10, desde: 0.3, hasta: 2.7 } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 5, z: 5, nivel: N0 },
    { x: 9, z: 4, nivel: N0 },
    { x: 9, z: 0, nivel: N8 },
    { x: 5, z: 0, nivel: N8 },
    { x: 3, z: 0, nivel: N8 },
    { x: 0, z: 0, nivel: N0 },
  ],
};
