// La Fortaleza, hoyo 1: "El foso". Par 4, el más asequible del recorrido. La llegada al castillo: un
// camino a lo largo del foso, el puente levadizo, la puerta y el patio de armas.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); ▓ = lienzo de muralla (pieza
// 'muralla', a n4, inalcanzable); ~ = foso (hueco con agua):
//
//   z=-13  [▓ ][▓ ][▓ ][▓ ][▓ ][▓ ][▓ ][▓ ][▓ ]          muralla del fondo, torres en las esquinas
//   z=-12  [▓ ][patio][patio][patio][HOYO][patio][patio][patio][▓ ]
//   z=-11  [▓ ][patio n1 ×7, losas                          ][▓ ]   patio de armas
//   z=-10  [▓ ][patio                                        ][▓ ]
//   z=-9   [▓ ][brecha][▓ ][▓ ][▓ ][▓ ][▓ ][TÚNEL][▓ ]     muralla con la brecha del atajo y la puerta
//   z=-8       [~ ][~ ][~ ][~ ][~ ][~ ][LEVADIZO][~ ]       foso con agua
//   z=-7       [SALTO]                     [n1 ]           rampa de salto (atajo) y acceso al puente
//   z=-6       [camino de adoquines n1 × 7      ]          dos filas, a lo largo del foso
//   z=-5       [                                ]
//   z=-4       [rampa↓]                                    baja de la colina
//   z=-3       [SALIDA n2]                                 en una colina de roca
//          x=0   1    2   3   4   5   6   7    8
//
// Camino seguro (par 4):
//   1. bajar despacio al camino; 2. por el camino hasta el final (delante del puente);
//   3. con el puente bajado (5 s de cada 10): puente, la puerta y al patio; 4. putt.
// Atajo: desde la salida, recto y fuerte. La bola baja la colina, cruza el camino, sube la rampa de
// salto y salta el foso por la brecha de la muralla hasta el patio. Luego putt (o dos): 2 o 3.
// Corta, al agua. El hoyo no está en la línea del salto ni en la de la puerta: no hay hoyo en uno.

const N1 = 1; // camino, foso y patio
const N2 = 2; // salida, en la colina
const N4 = 4; // lienzos de muralla (inalcanzables)
const GATE = 7; // columna del puente levadizo y de la puerta
const ROAD = [1, 2, 3, 4, 5, 6, 7]; // columnas del camino y del patio

const piedra = { material: 'piedra' }; // losas
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
const muralla = { nivel: N4, ...piedra, estiloPared: 'almena', soportes: 'muralla' };
const patio = { nivel: N1, ...piedra, soportes: 'muralla' };

export default {
  id: 'fortaleza1',
  nombre: 'El foso',
  par: 4,
  tema: 'castillo',
  estiloPared: 'piedra',
  piezas: [
    // Colina de la salida y camino (dos filas) a lo largo del foso
    { tipo: 'salida', x: 1, z: -3, nivel: N2, soportes: 'roca' },
    { tipo: 'rampa', x: 1, z: -4, nivel: N1, rot: 180, ...adoquin, soportes: 'roca' }, // baja hacia el norte
    ...ROAD.flatMap((x) => [-5, -6].map((z) => ({ tipo: 'suelo', x, z, nivel: N1, ...adoquin }))),
    { tipo: 'rampa-salto', x: 1, z: -7, nivel: N1, inclinacion: 'media', ...adoquin },
    { tipo: 'suelo', x: GATE, z: -7, nivel: N1, ...adoquin },
    // Foso: casillas sin suelo con agua 30 cm más abajo. La del salto, abierta por el sur (si no,
    // llevaría pared justo delante del labio de la rampa)
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((x) => ({ tipo: 'hueco', x, z: -8, nivel: N1, fondo: 'agua', ...(x === 1 ? { abierto: ['S'] } : {}) })),
    // Muralla: la brecha (aterrizaje del atajo), los lienzos y la puerta (túnel)
    { tipo: 'suelo', x: 1, z: -9, nivel: N1, ...piedra },
    ...[0, 2, 3, 4, 5, 6, 8].map((x) => ({ tipo: 'muralla', x, z: -9, ...muralla })),
    { tipo: 'tunel', x: GATE, z: -9, nivel: N1, ...piedra },
    // Patio de armas (losas), con el hoyo en el centro del fondo
    ...ROAD.flatMap((x) => [-10, -11, -12].map((z) => ({ tipo: x === 4 && z === -12 ? 'hoyo' : 'suelo', x, z, ...patio }))),
    // Muralla del fondo, con torres en las esquinas
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => ({ tipo: 'muralla', x, z: -13, ...muralla })),
    { tipo: 'muralla', x: 0, z: -10, ...muralla },
    { tipo: 'muralla', x: 0, z: -11, ...muralla },
    { tipo: 'muralla', x: 0, z: -12, ...muralla },
    { tipo: 'muralla', x: 8, z: -10, ...muralla },
    { tipo: 'muralla', x: 8, z: -11, ...muralla },
    { tipo: 'muralla', x: 8, z: -12, ...muralla },
  ],
  obstaculos: [
    // Bajado 5 s, sube en 1,5 s, subido 2 s y baja en 1,5 s: un ciclo de 10 s
    { tipo: 'puente-levadizo', x: GATE, z: -8, nivel: N1, tiempoAbajo: 5, duracion: 1.5, tiempoArriba: 2 },
  ],
  // Torres en las esquinas de la muralla, estandartes y antorchas en la puerta
  decoracion: [
    { tipo: 'torre', x: 0, z: -9, nivel: N4, escala: 0.75 },
    { tipo: 'torre', x: 8, z: -9, nivel: N4, escala: 0.75 },
    { tipo: 'torre', x: 0, z: -13, nivel: N4, escala: 0.85 },
    { tipo: 'torre', x: 8, z: -13, nivel: N4, escala: 0.85 },
    { tipo: 'estandarte', x: 3, z: -8.6, nivel: N4, rot: 180, color: 0 },
    { tipo: 'estandarte', x: 5, z: -8.6, nivel: N4, rot: 180, color: 1 },
    { tipo: 'estandarte', x: 2.5, z: -12.6, nivel: N4, rot: 180, color: 1 },
    { tipo: 'estandarte', x: 4, z: -12.6, nivel: N4, rot: 180, color: 0 },
    { tipo: 'estandarte', x: 5.5, z: -12.6, nivel: N4, rot: 180, color: 1 },
    { tipo: 'antorcha', x: 6.42, z: -8.45, nivel: N4 },
    { tipo: 'antorcha', x: 7.58, z: -8.45, nivel: N4 },
    { tipo: 'antorcha', x: 0.35, z: -3.6, nivel: N2 },
  ],
  // Ruta de prueba (npm run test:holes): el camino seguro, golpe a golpe
  rutaPrueba: [
    { angulo: 0, velocidad: 3.2 }, // bajar despacio al camino (más fuerte, a la rampa de salto)
    { objetivo: { x: GATE, z: -6.6 }, velocidad: 7.5 }, // por el camino hasta delante del puente
    // Con el puente bajado (ciclo de 10 s: bajado de 0 a 5 s): puente, puerta y patio
    {
      objetivo: { x: GATE, z: -11 },
      velocidad: 6.2,
      momento: { periodo: 10, desde: 0.5, hasta: 2.5 },
      salto: { nombre: 'Puente levadizo', zona: { x0: 1, x1: 7, z0: -12, z1: -10, nivel: N1 } },
    },
    { objetivo: 'hoyo' }, // putt
  ],
  // El atajo: desde la salida, recto y fuerte, salta el foso por la brecha; dos putts
  rutaAtajo: [
    { angulo: 0, velocidad: 9, salto: { nombre: 'Salto del foso', zona: { x0: 1, x1: 7, z0: -12, z1: -9, nivel: N1 } } },
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 4, z: -12, nivel: N1 },
    { x: 7, z: -11, nivel: N1 },
    { x: 7, z: -7, nivel: N1 },
    { x: 4, z: -6, nivel: N1 },
    { x: 1, z: -5, nivel: N1 },
    { x: 1, z: -3, nivel: N2 },
  ],
};
