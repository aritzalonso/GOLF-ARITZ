// La Fortaleza, hoyo 2: "Las almenas". Par 4. Un paseo en "U" por lo alto de la muralla (el adarve,
// a 2 m), entre almenas, alrededor de un patio hondo. Torres en las esquinas.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); "ab." = sin barandilla (si te
// sales, caes al patio: fuera):
//
//   z=-8   [curva][n4][SALTO→][ brecha (4 m) ][arena n4][TORRE n6]   adarve norte
//   z=-7   [n4   ]                            [rampa↓ n3]
//   z=-6   [n4 ab]                            [rampa↓ n2]
//   z=-5   [n4 ab]       patio hondo          [rampa↓ n1]
//   z=-4   [n4   ][CAÍDA→][puente n2, 1 m][CAÍDA→][verde n1][verde ab.]
//   z=-3   [n4   ]                        [verde ][verde ]
//   z=-2   [n4 ab]                        [HOYO  ][verde ]
//   z=-1   [n4   ]
//   z= 0   [SALIDA n4]
//          x=0     1        2        3      4      5        6
//
// Camino seguro (par 4):
//   1. por el adarve oeste hasta la esquina (la curva la lleva al adarve norte);
//   2. salto sobre la brecha hasta la arena, junto a la torre (corto, a la brecha; largo, rebota en la
//      torre y puede volver a caer en ella); 3. las tres rampas del adarve este, al verde; 4. putt.
// Atajo: a mitad del adarve oeste, una caída a un puente de 1 m sin barandilla que cruza el patio, y
// otra caída al verde. Bien apuntado y con la fuerza justa, 3 golpes; torcido, al patio; con mucha
// fuerza, por encima del borde del verde (sin barandilla), al patio.

const N1 = 1; // verde
const N2 = 2; // puente del atajo
const N4 = 4; // adarve

const piedra = { material: 'piedra' }; // losas
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
const adarve = { nivel: N4, ...piedra, estiloPared: 'almena', soportes: 'muralla' };

export default {
  id: 'fortaleza2',
  nombre: 'Las almenas',
  par: 4,
  tema: 'castillo',
  estiloPared: 'almena',
  soportes: 'muralla',
  piezas: [
    // Adarve oeste, de sur a norte, con tramos sin barandilla hacia el patio (este)
    { tipo: 'salida', x: 0, z: 0, ...adarve },
    { tipo: 'suelo', x: 0, z: -1, ...adarve },
    { tipo: 'suelo', x: 0, z: -2, ...adarve, abierto: ['E'] },
    { tipo: 'suelo', x: 0, z: -3, ...adarve },
    { tipo: 'suelo', x: 0, z: -4, ...adarve },
    { tipo: 'suelo', x: 0, z: -5, ...adarve, abierto: ['E'] },
    { tipo: 'suelo', x: 0, z: -6, ...adarve, abierto: ['E'] },
    { tipo: 'suelo', x: 0, z: -7, ...adarve },
    // Esquina NO y adarve norte, con la brecha que se salta
    { tipo: 'curva', x: 0, z: -8, ...adarve }, // entra por el S y sale al E
    { tipo: 'suelo', x: 1, z: -8, ...adarve },
    { tipo: 'rampa-salto', x: 2, z: -8, ...adarve, rot: 90, inclinacion: 'media' }, // salta hacia el este
    // (3, -8) y (4, -8): la brecha (4 m)
    // Esquina NE: aterrizaje en arena contra la torre (corto, a la brecha; largo, rebotas en la torre
    // y puedes volver a caer en la brecha) y bajada hacia el sur
    { tipo: 'suelo', x: 5, z: -8, ...adarve, material: 'arena', abierto: ['O'] },
    { tipo: 'muralla', x: 6, z: -8, nivel: 6, ...piedra, estiloPared: 'almena' }, // la torre NE
    // Adarve este: tres rampas que bajan hasta el verde
    { tipo: 'rampa', x: 5, z: -7, nivel: 3, ...adoquin }, // baja hacia el sur
    { tipo: 'rampa', x: 5, z: -6, nivel: 2, ...adoquin },
    { tipo: 'rampa', x: 5, z: -5, nivel: N1, ...adoquin },
    // Verde
    // (la casilla donde cae el atajo, sin barandilla al este: con demasiada fuerza, al patio)
    ...[4, 5].flatMap((x) => [-2, -3, -4].map((z) => ({ tipo: x === 4 && z === -2 ? 'hoyo' : 'suelo', x, z, nivel: N1, ...piedra, ...(x === 5 && z === -4 ? { abierto: ['E'] } : {}) }))),
    // Atajo: caída del adarve a un puente sin barandilla que cruza el patio, y otra caída al verde
    { tipo: 'caida', x: 1, z: -4, ...adarve, rot: 90 }, // cae hacia el este
    { tipo: 'puente', x: 2, z: -4, nivel: N2, rot: 90, baranda: 'ninguna', ancho: 0.5 }, // 1 m de ancho
    { tipo: 'caida', x: 3, z: -4, nivel: N2, rot: 90, ...piedra, soportes: 'madera' }, // cae al verde
  ],
  obstaculos: [],
  decoracion: [
    // Torres: la NE es un bloque de muralla (lleva la torre encima); las otras, en el suelo por fuera
    { tipo: 'torre', x: 6, z: -8, nivel: 6, escala: 0.75 },
    { tipo: 'torre', x: -0.9, z: -8.9, escala: 1.1 },
    { tipo: 'torre', x: -1.6, z: 1.4, escala: 1 },
    { tipo: 'torre', x: 6.6, z: -1.4, escala: 1 },
    // Estandartes por fuera del adarve y antorchas
    { tipo: 'estandarte', x: -0.6, z: -3, nivel: N4, rot: 270, color: 0 },
    { tipo: 'estandarte', x: -0.6, z: -6, nivel: N4, rot: 270, color: 1 },
    { tipo: 'estandarte', x: 3, z: -8.6, nivel: N4, color: 0 },
    { tipo: 'estandarte', x: 5.6, z: -6, nivel: 3, rot: 90, color: 1 },
    { tipo: 'antorcha', x: -0.55, z: -0.5, nivel: N4 },
    { tipo: 'antorcha', x: 4.5, z: -8.6, nivel: N4 },
    { tipo: 'antorcha', x: 5.6, z: -1.45, nivel: N1 },
  ],
  // Ruta de prueba: el camino seguro por el adarve
  rutaPrueba: [
    { angulo: 0, velocidad: 9 }, // adarve oeste hasta la esquina (la curva la lleva al adarve norte)
    { objetivo: { x: 5, z: -8 }, velocidad: 9.25, salto: { nombre: 'Salto de la brecha', zona: { x0: 5, x1: 5, z0: -8, z1: -8, nivel: N4 } } },
    { objetivo: { x: 5, z: -3 }, velocidad: 4.5 }, // las tres rampas, al verde
    { objetivo: 'hoyo' },
  ],
  // El atajo: a mitad del adarve oeste, apuntando al puente estrecho
  rutaAtajo: [
    { angulo: 0, velocidad: 5 },
    { objetivo: { x: 3, z: -4 }, velocidad: 4.5, salto: { nombre: 'Caídas del atajo', zona: { x0: 4, x1: 5, z0: -4, z1: -2, nivel: N1 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 4, z: -2, nivel: N1 },
    { x: 5, z: -5, nivel: 2 },
    { x: 5, z: -8, nivel: N4 },
    { x: 3, z: -8, nivel: N4 },
    { x: 0, z: -8, nivel: N4 },
    { x: 0, z: -4, nivel: N4 },
    { x: 0, z: 0, nivel: N4 },
  ],
};
