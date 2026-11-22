// Las Cascadas, hoyo 2: "La corriente". Par 4. Un río con corriente que arrastra la bola hacia una cascada
// pequeña: hay que cruzarla sin que te lleve… o dejarse llevar con mucha fuerza.
//
// Vista desde arriba (el norte, -Z, queda arriba; aquí el hoyo baja hacia el sur, +Z). Columnas x = 0…6;
// n = nivel (0,5 m); → = la corriente (cinta con aspecto de agua que arrastra hacia el este); ≈ = agua:
//
//   z=0  [SALIDA n2][orilla][orilla][orilla]                        ← orilla norte
//   z=1  [ →  n2  ][  →   ][  →   ][  →   ][CASCADA n2→]  ≈ poza   [verde n0]
//   z=2  [orilla n2]                                        ≈ poza   [verde]
//   z=3  [rampa ↓ n2→n1]                                             [HOYO ]
//   z=4  [rampa ↓ n1→n0]                                             [verde]
//   z=5  [ n0 ][  n0  ][  n0  ][  n0  ][  n0  ][  n0  ]→             [verde]   ← la orilla baja
//
// Camino seguro (par 4): evitarla.
//   1. al sur, cruzando la corriente de frente (firme: la cruza en un momento; flojo, te arrastra a la
//      cascada) y, por la orilla sur, dos rampas abajo hasta la orilla baja (la pared del fondo la para);
//   2. al este por la orilla baja hasta el verde (paja al fondo);
//   3. putt (y uno de margen).
// Atajo: usarla a favor. Desde la salida, al este y muy fuerte por la corriente: la corriente frena la bola
// rápida, pero si llega a la cascada con fuerza suficiente salta la poza y cae en el verde (paja al
// fondo): 2–3 golpes. Floja, cae a la poza ("¡Al agua!").

const N0 = 0;
const N1 = 1;
const N2 = 2;
const ROCK = { soportes: 'roca' };

export default {
  id: 'cascadas2',
  nombre: 'La corriente',
  par: 4,
  tema: 'cascadas',
  terreno: { colinas: 1.6 },
  estiloPared: 'piedra',
  piezas: [
    // Orilla norte con la salida
    { tipo: 'salida', x: 0, z: 0, nivel: N2, ...ROCK },
    ...[1, 2, 3].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N2, ...ROCK })),
    // El cauce de la corriente (la cinta va encima) y la cascada
    ...[0, 1, 2, 3].map((x) => ({ tipo: 'suelo', x, z: 1, nivel: N2, material: 'piedra', aspecto: 'cesped', ...ROCK })),
    // La cascada: cae al este. Su losa resbala (hielo, aunque se ve de piedra): lo que llega por la corriente
    // nunca se queda arriba, siempre se va por la cascada
    { tipo: 'caida', x: 4, z: 1, nivel: N2, rot: 90, material: 'hielo', aspecto: 'losas', ...ROCK },
    // La poza al pie de la cascada
    { tipo: 'agua', x: 5, z: 1, nivel: N0, abierto: ['O'] },
    { tipo: 'agua', x: 5, z: 2, nivel: N0 },
    // Orilla sur y las dos rampas abajo
    { tipo: 'suelo', x: 0, z: 2, nivel: N2, ...ROCK },
    { tipo: 'rampa', x: 0, z: 3, nivel: N1 }, // baja hacia el sur (n2 → n1)
    { tipo: 'rampa', x: 0, z: 4, nivel: N0 }, // (n1 → n0)
    // La orilla baja, hacia el este
    ...[0, 1, 2, 3, 4, 5].map((x) => ({ tipo: 'suelo', x, z: 5, nivel: N0 })),
    // El verde, en una columna al este (al otro lado de la poza)
    ...[1, 2, 4, 5].map((z) => ({ tipo: 'suelo', x: 6, z, nivel: N0 })),
    { tipo: 'hoyo', x: 6, z: 3, nivel: N0 },
  ],
  obstaculos: [
    // La corriente: 4 casillas que arrastran hacia el este
    { tipo: 'cinta', x: 1.5, z: 1, nivel: N2, rot: 90, largo: 7.9, ancho: 1.9, velocidadCinta: 2.5, arrastre: 4, aspecto: 'corriente' },
    // Topes de paja en el borde del verde (al otro lado está el río)
    { tipo: 'paja', x: 6.39, z: 1, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 6.39, z: 2, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 6.39, z: 5, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
  ],
  // Decoración (solo se ve): la cascada pequeña sobre la poza, la grande que alimenta la corriente por el
  // oeste, rocas musgosas, helechos y troncos
  decoracion: [
    { tipo: 'cascada', x: 4.55, z: 1, y: 1, rot: 90, ancho: 1.8, alto: 1.06 },
    { tipo: 'cascada', x: -0.62, z: 1, y: 3.6, rot: 90, ancho: 1.8, alto: 2.6 },
    { tipo: 'roca', x: -1.3, z: 0.2, y: 1.2, escala: 2.6 },
    { tipo: 'roca', x: -1.3, z: 1.9, y: 1.2, escala: 2.4, rot: 50 },
    { tipo: 'roca', x: -1.9, z: 1, y: 2.4, escala: 2.8, rot: 20 },
    { tipo: 'roca', x: 5.2, z: 3.4, escala: 1.4 },
    { tipo: 'roca', x: 4.3, z: -0.6, escala: 1.3, rot: 30 },
    { tipo: 'roca', x: 7.3, z: 3, escala: 1.2 },
    { tipo: 'helecho', x: 2, z: 2.4, escala: 1.2 },
    { tipo: 'helecho', x: 3.3, z: 2.3 },
    { tipo: 'helecho', x: 1.3, z: 3.6, escala: 1.3 },
    { tipo: 'helecho', x: 3.7, z: 4, escala: 1.1 },
    { tipo: 'helecho', x: 7.2, z: 5.2 },
    { tipo: 'tronco', x: 2.6, z: 3.7, rot: 10 },
    { tipo: 'tronco', x: 2.4, z: -0.8, rot: 175, escala: 1.1 },
    { tipo: 'nenufar', x: 5.2, z: 2.4, y: -0.05, rot: 40 },
  ],
  rutaPrueba: [
    { angulo: 180, velocidad: 6 },
    { angulo: 90, velocidad: 7 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 102, velocidad: 9.4, salto: { nombre: 'La cascada', zona: { x0: 6, x1: 6, z0: 1, z1: 5, nivel: N0 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 6, z: 3, nivel: N0 },
    { x: 4, z: 5, nivel: N0 },
    { x: 0, z: 5, nivel: N0 },
    { x: 0, z: 3, nivel: N1 },
    { x: 0, z: 2, nivel: N2 },
    { x: 0, z: 0, nivel: N2 },
  ],
};
