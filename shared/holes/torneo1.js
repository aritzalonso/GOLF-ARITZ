// El Torneo, hoyo 1: "La entrada al torneo". Par 4. Un camino de banderines entre tiendas y puestos, un
// rastrillo de madera y un puente sobre el foso, hasta el hoyo, junto a las gradas.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…5; n = nivel (0,5 m); ≈ = foso (agua):
//
//   z=0  [SALIDA n4][ n4 ][ n4 ][ n4 ][rampa → n3][ PA n3 ]       camino de banderines (tierra batida)
//   z=1  [⤴ salto  ]                              [rampa ↓ n3→n2]
//   z=2  [≈ foso   ][≈    ][≈    ]               [ n2 ]
//   z=3  [ n2 ][HOYO n2][PUENTE][RASTRILLO][ n2 ][curva ┘ n2]      el campo, hacia el oeste
//   z=4                [≈    ]
//
// Camino seguro (par 4):
//   1. por el camino de banderines hasta la plaza PA (paja al fondo);
//   2. al sur: rampa abajo y la curva la gira al oeste; con el rastrillo abierto (momento, ciclo de 10 s) y el
//      puente de madera sobre el foso, hasta cerca del hoyo;
//   3. aproximación y 4. putt.
// Atajo: desde la salida, al sur y suave por la rampa de salto: salta el foso y cae junto al hoyo (2 golpes). Corto,
// "¡Al agua!"; largo, choca con la valla del fondo.

const N2 = 2;
const N3 = 3;
const N4 = 4;
const TIERRA = { aspecto: 'tierra', soportes: 'roca' };
const MADERA = { material: 'madera', aspecto: 'tablones', soportes: 'madera' };
// Ciclo del rastrillo: abierta 5,35 + cerrada 3,5 + 2 × 0,575 de movimiento = 10 s
const RASTRILLO = { tipo: 'puerta', aspecto: 'rastrillo', tiempoAbierta: 5.35, tiempoCerrada: 3.5, velocidad: 0.8 };

export default {
  id: 'torneo1',
  nombre: 'La entrada al torneo',
  par: 4,
  tema: 'torneo',
  terreno: { colinas: 1 },
  estiloPared: 'madera',
  piezas: [
    // El camino de banderines (tierra batida) y su rampa a la plaza PA
    { tipo: 'salida', x: 0, z: 0, nivel: N4, ...TIERRA },
    ...[1, 2, 3].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N4, ...TIERRA })),
    { tipo: 'rampa', x: 4, z: 0, nivel: N3, rot: 270, ...TIERRA },
    { tipo: 'suelo', x: 5, z: 0, nivel: N3, ...TIERRA }, // PA
    // El atajo: rampa de salto al sur de la salida
    { tipo: 'rampa-salto', x: 0, z: 1, nivel: N4, rot: 180, inclinacion: 'media', abierto: ['N'], ...TIERRA },
    // Bajada de PA al campo
    { tipo: 'rampa', x: 5, z: 1, nivel: N2, rot: 0, ...TIERRA },
    { tipo: 'suelo', x: 5, z: 2, nivel: N2, ...TIERRA },
    // El campo, hacia el oeste: curva, rastrillo, puente sobre el foso y el hoyo
    { tipo: 'curva', x: 5, z: 3, nivel: N2, rot: 180, ...TIERRA },
    { tipo: 'suelo', x: 4, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: 3, z: 3, nivel: N2, ...TIERRA }, // bajo el rastrillo
    { tipo: 'puente', x: 2, z: 3, nivel: N2, rot: 90, fondo: 'agua', baranda: 'baja', ...MADERA },
    { tipo: 'suelo', x: 1, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: 0, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: -1, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: -2, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'hoyo', x: -3, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: -4, z: 3, nivel: N2, ...TIERRA },
    // El foso
    { tipo: 'hueco', x: 0, z: 2, nivel: N2, fondo: 'agua', abierto: ['N'] },
    { tipo: 'hueco', x: 2, z: 2, nivel: N2, fondo: 'agua' },
    { tipo: 'hueco', x: 2, z: 4, nivel: N2, fondo: 'agua' },
  ],
  obstaculos: [
    { ...RASTRILLO, x: 3, z: 3, nivel: N2, rot: 270 },
    // Topes de paja: PA, el fondo del campo y junto al foso
    { tipo: 'paja', x: 5.39, z: 0, nivel: N3, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    { tipo: 'paja', x: -4.39, z: 3, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
  ],
  decoracion: [
    // Banderines sobre el camino y tiendas y puestos a su lado (fuera de las casillas)
    { tipo: 'banderin', x: 1, z: -0.8, y: 2 },
    { tipo: 'banderin', x: 3.2, z: -0.8, y: 2 },
    { tipo: 'tienda', x: 0.6, z: -2.2, rot: 10, color: 0, escala: 1.2 },
    { tipo: 'tienda', x: 3.2, z: -2.4, rot: -15, color: 1 },
    { tipo: 'puesto', x: 5.9, z: -0.4, rot: 90, color: 2, y: 1.5 },
    { tipo: 'puesto', x: 2.2, z: 1.2, rot: 180, color: 3, y: 0.3 },
    { tipo: 'barril', x: 5.6, z: 0.9, y: 1.5 },
    { tipo: 'escudo', x: 1.8, z: 1.9, rot: 20, color: 0, y: 0.3 },
    { tipo: 'estandarte', x: -0.7, z: -0.4, y: 2, color: 0 },
    { tipo: 'estandarte', x: 5.65, z: -0.6, y: 1.5, color: 1 },
    { tipo: 'lanza', x: -0.9, z: 0.6, y: 2 },
    // Las gradas junto al hoyo, con público (celebra cuando alguien emboca)
    { tipo: 'gradas', x: -2, z: 4.45, rot: 180, color: 1 },
    { tipo: 'estandarte', x: -4.7, z: 4, y: 0.3, color: 2 },
    { tipo: 'estandarte', x: 0.7, z: 4, y: 0.3, color: 0 },
    // El castillo del fondo, lejos
    { tipo: 'torre', x: -3.5, z: -4.5, escala: 2.2 },
    { tipo: 'torre', x: 8, z: 7, escala: 2 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 7, salto: { tipo: 'parada', nombre: 'A la plaza PA', zona: { x0: 5, x1: 5, z0: 0, z1: 0, nivel: N3 } } },
    { angulo: 180, velocidad: 9, momento: { periodo: 10, desde: 0, hasta: 5 } },
    { objetivo: { x: -2, z: 6 }, velocidad: 4.5 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 6.5, salto: { nombre: 'El salto del foso', zona: { x0: 0, x1: 1, z0: 3, z1: 3, nivel: N2 } } },
    { objetivo: { x: -2, z: 6 }, velocidad: 3.5 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: -3, z: 3, nivel: N2 },
    { x: 5, z: 3, nivel: N2 },
    { x: 5, z: 1, nivel: N2 },
    { x: 5, z: 0, nivel: N3 },
    { x: 2, z: 0, nivel: N4 },
    { x: 0, z: 0, nivel: N4 },
  ],
};
