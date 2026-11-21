// Hoyo 3: "La isla del cañón". Par 5. El más difícil del recorrido: de isla en isla sobre un lago.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = -1…4; n = nivel (0,5 m):
//
//   z=-7        [islote n1: curva][CINTA →][CAÑÓN ↓ dispara al sur, sobre el lago]
//   z=-6        [rampa n0→n1][agua][agua][agua][agua]
//   z=-5  [agua][pasarela]   [agua][agua][agua][agua]
//   z=-4  [agua][pasarela]   [agua][arena][arena][agua]   ← isla del verde (en L): arena, setas y el hoyo
//   z=-3  [agua][pasarela]   [agua][HOYO ][agua][agua]
//   z=-2  [agua][medio tubo] [agua][agua][agua][agua]
//   z=-1        [curva][orilla n0][orilla][orilla][arena]
//   z= 0                                     (hueco)
//   z= 1                                     [SALTO suave n2]
//   z= 2                                     [SALIDA n2]
//
// Camino seguro (par 5):
//   1. desde la salida, en el acantilado, salto sobre el hueco hasta la arena de la orilla;
//   2. al oeste por la orilla y la curva hasta el medio tubo (que centra la bola);
//   3. por la pasarela estrecha y la rampa hasta el islote: si te sales, al agua;
//   4. suave a la cinta, que te mete en el cañón: te dispara sobre el lago a la isla del verde;
//   5. putt.
// Prompt 18a (regla del 15 %): una bala de paja al fondo de la orilla (antes, el salto solo caía
// bien entre el 53 y el 60 %; ahora entre el 55 y el 80 %).
// Atajo: desde la orilla, un golpe fuerte y rasante hacia el noroeste rebota en el agua hasta la
// isla del verde, donde la arena lo frena junto al hoyo. Flojo, te hundes; mal apuntado, la seta o
// el agua de al lado. Solo entra con mucha fuerza y bien dirigido (unos ±2°).

const N0 = 0;
const N1 = 1;
const N2 = 2;

const piezas = [
  // Salida en el acantilado y salto a la orilla
  { tipo: 'salida', x: 4, z: 2, nivel: N2 },
  { tipo: 'rampa-salto', x: 4, z: 1, nivel: N2, inclinacion: 'suave' },
  // (4, 0): hueco del salto
  { tipo: 'suelo', x: 4, z: -1, nivel: N0, material: 'arena', abierto: ['S'] },
  { tipo: 'suelo', x: 3, z: -1, nivel: N0 },
  { tipo: 'suelo', x: 2, z: -1, nivel: N0 },
  { tipo: 'suelo', x: 1, z: -1, nivel: N0 },
  { tipo: 'curva', x: 0, z: -1, nivel: N0, rot: 270 }, // entra por el E y sale al N
  // Medio tubo, pasarela sobre el agua y rampa al islote
  { tipo: 'medio-tubo', x: 0, z: -2, nivel: N0 },
  { tipo: 'pasarela', x: 0, z: -3, nivel: N0, ancho: 0.4 },
  { tipo: 'pasarela', x: 0, z: -4, nivel: N0, ancho: 0.4 },
  { tipo: 'pasarela', x: 0, z: -5, nivel: N0, ancho: 0.4 },
  { tipo: 'rampa', x: 0, z: -6, nivel: N0 },
  // Islote del norte, más alto: curva, cinta y cañón
  { tipo: 'curva', x: 0, z: -7, nivel: N1 }, // entra por el S y sale al E
  // Por el sur el islote no tiene pared: si te caes, al agua
  { tipo: 'suelo', x: 1, z: -7, nivel: N1, abierto: ['S'] }, // cinta
  { tipo: 'suelo', x: 2, z: -7, nivel: N1, abierto: ['S'] }, // cañón
  // Isla del verde: el hoyo y arena (frena la bola que llega del cañón o rebotando por el agua)
  { tipo: 'hoyo', x: 2, z: -3, nivel: N0 },
  { tipo: 'suelo', x: 2, z: -4, nivel: N0, material: 'arena' },
  { tipo: 'suelo', x: 3, z: -4, nivel: N0, material: 'arena' },
];
// El lago. Junto a la pasarela y el medio tubo, el agua va abierta (sin pared): si te sales de la
// pasarela, caes al agua
const agua = [
  [-1, -2], [-1, -3], [-1, -4], [-1, -5],
  [1, -2], [2, -2], [3, -2], [4, -2],
  [1, -3], [1, -4], [1, -5], [1, -6],
  [3, -3], [4, -3], [4, -4],
  [2, -5], [3, -5], [4, -5],
  [2, -6], [3, -6], [4, -6],
];
for (const [x, z] of agua) {
  const abierto = [];
  if (x === -1) abierto.push('E');
  if (x === 1 && z <= -2) abierto.push('O');
  if (z === -6 && (x === 1 || x === 2)) abierto.push('N'); // bajo el islote
  piezas.push({ tipo: 'agua', x, z, nivel: N0, abierto });
}

export default {
  id: 'hole03',
  nombre: 'La isla del cañón',
  par: 5,
  tema: 'pradera',
  piezas,
  obstaculos: [
    { tipo: 'cinta', x: 1, z: -7, nivel: N1, rot: 90, velocidadCinta: 2.2, ancho: 1.9, largo: 1.9 }, // empuja al este
    // Con rot 90 su norte local es el este: la boca mira al oeste, hacia la cinta. angulo 90 =
    // hacia su este local = el sur del hoyo: dispara sobre el lago a la isla del verde
    { tipo: 'canon', x: 1.75, z: -7, nivel: N1, rot: 90, angulo: 90, inclinacion: 40, fuerza: 7, ancho: 2, boca: 1.7 },
    // Setas que guardan el verde por el sur (la orilla) y por el este
    { tipo: 'seta', x: 2.5, z: -2.55 },
    { tipo: 'seta', x: 3.45, z: -3.6 },
    // 18a: bala de paja al fondo del aterrizaje del salto (girada, para no tapar el atajo): lo que
    // se pasa se queda en la orilla en vez de caer al lago
    { tipo: 'paja', x: 4.3, z: -1.4, nivel: N0, rot: 25, largo: 1.3, fondo: 0.45, alto: 0.9 },
  ],
  rutaPrueba: [
    { angulo: 0, velocidad: 5.8, salto: { nombre: 'Salto del acantilado', zona: { x0: 1, x1: 4, z0: -1, z1: -1, nivel: N0 } } },
    { objetivo: { x: 1, z: -1 }, velocidad: 7 }, // por la orilla y la curva hasta el medio tubo
    { objetivo: { x: 0, z: -6 }, velocidad: 7.4, salto: { nombre: 'Pasarela al islote', zona: { x0: 0, x1: 0, z0: -7, z1: -7, nivel: N1 } } },
    { objetivo: { x: 1, z: -7 }, velocidad: 2.5 }, // a la cinta y al cañón
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 0, velocidad: 5.8 },
    { angulo: 319, velocidad: 9.2, salto: { nombre: 'Atajo por el agua', zona: { x0: 2, x1: 3, z0: -4, z1: -3, nivel: N0 } } },
    { objetivo: 'hoyo', velocidad: 4.2 }, // desde la arena hay que empujar más que en el césped
  ],
  camara: [
    { x: 2, z: -3, nivel: N0 },
    { x: 2, z: -7, nivel: N1 },
    { x: 0, z: -7, nivel: N1 },
    { x: 0, z: -2, nivel: N0 },
    { x: 2, z: -1, nivel: N0 },
    { x: 4, z: 2, nivel: N2 },
  ],
};
