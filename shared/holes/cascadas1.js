// Las Cascadas, hoyo 1: "Las piedras del río". Par 4. Cruzar un río ancho saltando de piedra en piedra.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…5; n = nivel (0,5 m); ≈ = agua del río
// (6 cm por debajo del suelo: se puede rebotar en ella como una piedra); P = piedra (losas con soportes
// de roca); ⤴ = rampa de salto (la flecha, hacia dónde salta); ↓ = rampa de bajada:
//
//   z=-6         ≈     [  ≈  ][HOYO ][verde]  ≈        ← el verde (orilla norte)
//   z=-5  [  ≈  ][  ≈  ][  ≈  ][verde][verde]  ≈
//   z=-4  [P B  ][⤴ E  ][  ≈  ][verde][  ≈  ]  ≈        ← piedra B (paja al norte) y su rampa al este
//   z=-3  [P B  ][  ≈  ][  ≈  ][  ≈  ][  ≈  ]  ≈
//   z=-2  [  ≈  ][  ≈  ][  ≈  ][  ≈  ][orilla]  ≈        ← orilla baja, a ras del agua
//   z=-1  [⤴ N  ][  ≈  ][  ≈  ][  ≈  ][↓ n1→0]  ≈        ← la rampa del atajo baja a la orilla
//   z= 0  [P A  ][P A  ][  ≈  ][⤴ O n1][SALIDA n1]  ≈    ← piedra A (paja al oeste)
//
// Camino seguro (par 4):
//   1. al oeste por la rampa de salto, sobre el río, a la piedra A (la paja de su punta para lo fuerte);
//   2. al norte por la rampa de la piedra A, sobre el río, a la piedra B (paja al norte);
//   3. al este por la rampa de la piedra B, sobre el río, al verde (contra su pared del este);
//   4. putt.
// Atajo: desde la salida, al norte y muy fuerte: rampa abajo, la bola rebota en el río como una piedra y
// llega al verde por el sur (cruza el río de un golpe): 2–3 golpes. Flojo o torcido, al agua.

const N0 = 0;
const N1 = 1;
// abierto: lados sin pared (contra las rampas y la orilla alta: si no, el agua pondría una pared)
const W = (x, z, abierto) => ({ tipo: 'agua', x, z, nivel: N0, ...(abierto && { abierto }) });
const STONE = { material: 'piedra', soportes: 'roca' };
const JUMP = { tipo: 'rampa-salto', nivel: N0, inclinacion: 'suave', ...STONE };

export default {
  id: 'cascadas1',
  nombre: 'Las piedras del río',
  par: 4,
  tema: 'cascadas',
  terreno: { colinas: 1.4 },
  estiloPared: 'piedra',
  piezas: [
    // La salida (medio metro más alta), su rampa de salto al oeste y la rampa del atajo al norte
    { tipo: 'salida', x: 4, z: 0, nivel: N1, pared: ['E'] },
    { tipo: 'rampa-salto', x: 3, z: 0, nivel: N1, rot: 270, inclinacion: 'media' },
    { tipo: 'rampa', x: 4, z: -1, nivel: N0, rot: 180 }, // baja al norte, a la orilla baja
    { tipo: 'suelo', x: 4, z: -2, nivel: N0 }, // orilla baja, a ras del agua: desde aquí se rebota en ella
    // Piedra A (dos casillas) y su rampa al norte
    { tipo: 'suelo', x: 1, z: 0, nivel: N0, ...STONE },
    { tipo: 'suelo', x: 0, z: 0, nivel: N0, ...STONE },
    { ...JUMP, x: 0, z: -1 },
    // Piedra B (dos casillas) y su rampa al este
    { tipo: 'suelo', x: 0, z: -3, nivel: N0, ...STONE },
    { tipo: 'suelo', x: 0, z: -4, nivel: N0, ...STONE },
    { ...JUMP, x: 1, z: -4, rot: 90 },
    // El verde (orilla norte): 2 × 3 casillas
    { tipo: 'suelo', x: 3, z: -4, nivel: N0 },
    { tipo: 'suelo', x: 3, z: -5, nivel: N0 },
    { tipo: 'suelo', x: 4, z: -5, nivel: N0 },
    { tipo: 'hoyo', x: 3, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 4, z: -6, nivel: N0 },
    // El río
    W(2, 0, ['E']),
    W(5, 0, ['O']),
    W(1, -1, ['O']),
    W(2, -1),
    W(3, -1, ['E', 'S']),
    W(5, -1, ['O']),
    ...[0, 1, 2, 3, 5].map((x) => W(x, -2, x === 0 ? ['S'] : undefined)),
    ...[1, 2, 3, 4, 5].map((x) => W(x, -3, x === 1 ? ['N'] : undefined)),
    W(2, -4, ['O']),
    W(4, -4),
    W(5, -4),
    W(0, -5),
    W(1, -5, ['S']),
    W(2, -5),
    W(5, -5),
    W(2, -6),
    W(5, -6),
  ],
  obstaculos: [
    // Topes de paja: en la punta de cada piedra
    { tipo: 'paja', x: -0.39, z: 0, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 0, z: -4.39, nivel: N0, largo: 1.8, fondo: 0.45 },
    // y en el borde este del verde (el río está al mismo nivel: sin ella, lo fuerte se iría al agua)
    { tipo: 'paja', x: 3.39, z: -4, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
  ],
  // Decoración (solo se ve): la cascada que alimenta el río por el oeste, rocas musgosas, helechos,
  // troncos caídos y algunos nenúfares en las zonas del río por donde no pasa la bola
  decoracion: [
    // La cascada cae DENTRO del río, en su rincón del noroeste (por ahí no salta la bola)
    { tipo: 'cascada', x: -0.5, z: -5, y: 2.3, rot: 90, ancho: 1.8, alto: 2.36 },
    { tipo: 'roca', x: -1.05, z: -4.2, escala: 2.2 },
    { tipo: 'roca', x: -1.1, z: -5.8, escala: 2.3, rot: 40 },
    { tipo: 'roca', x: -1.6, z: -5, y: 1.3, escala: 2.6, rot: 15 },
    { tipo: 'roca', x: -1.6, z: -1.6, escala: 1.5 },
    { tipo: 'roca', x: 6.3, z: -2.5, escala: 1.4, rot: 70 },
    { tipo: 'roca', x: 6.2, z: -5.6, escala: 1.1 },
    { tipo: 'roca', x: 2.6, z: 1.3, escala: 0.9 },
    { tipo: 'helecho', x: 5.4, z: 1, escala: 1.1 },
    { tipo: 'helecho', x: 1.6, z: 1.2, escala: 1.2 },
    { tipo: 'helecho', x: -1.3, z: 0.6 },
    { tipo: 'helecho', x: 2.3, z: -7.4, escala: 1.2 },
    { tipo: 'helecho', x: 5.2, z: -6.8 },
    { tipo: 'tronco', x: 0.8, z: -6.7, rot: 20 },
    { tipo: 'tronco', x: 6.4, z: -0.8, rot: 100, escala: 0.9 },
    { tipo: 'nenufar', x: 2.2, z: -5.2, y: -0.05 },
    { tipo: 'nenufar', x: 1.6, z: -5.6, y: -0.05, rot: 60 },
    { tipo: 'nenufar', x: 5.2, z: -1.6, y: -0.05, rot: 120 },
    { tipo: 'nenufar', x: 5.4, z: -4.6, y: -0.05 },
    { tipo: 'nenufar', x: 1.7, z: -2.4, y: -0.05, rot: 200 },
  ],
  rutaPrueba: [
    { angulo: 270, velocidad: 7, salto: { nombre: 'A la piedra A', zona: { x0: 0, x1: 1, z0: 0, z1: 0, nivel: N0 } } },
    { angulo: 0, velocidad: 8.5, salto: { nombre: 'A la piedra B', zona: { x0: 0, x1: 0, z0: -4, z1: -3, nivel: N0 } } },
    { angulo: 90, velocidad: 8.5, salto: { nombre: 'Al verde', zona: { x0: 3, x1: 3, z0: -4, z1: -4, nivel: N0 } } },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 0, velocidad: 9.5, salto: { nombre: 'Rebote en el río', zona: { x0: 3, x1: 4, z0: -6, z1: -5, nivel: N0 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 3, z: -6, nivel: N0 },
    { x: 1, z: -4, nivel: N0 },
    { x: 0, z: -3, nivel: N0 },
    { x: 0, z: 0, nivel: N0 },
    { x: 3, z: 0, nivel: N1 },
    { x: 4, z: 0, nivel: N1 },
  ],
};
