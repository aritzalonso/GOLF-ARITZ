// Las Mazmorras, hoyo 6: "La salida secreta". Par 5, el gran final. Portales mágicos con runas, una
// vía de vagoneta en la mina y la huida hacia la luz de la salida, donde está el hoyo.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); · = vacío:
//
//   z=-5     ·   [HOYO n3 + LUZ][  n3  ][PORTAL D n3][  n3  ]   el pasillo de la salida (hacia el oeste)
//   z=-4     ·         ·           ·         ·      [caída↑ n4]
//   z=-3  [esquina n4 ][═ raíles → ═][═ raíles ═][═ raíles ═][esquina n4]   la mina
//   z=-2  [PORTAL B n4]      ·           ·         ·        ·
//   z=-1     ·
//   z= 0  [SALIDA n3 ][RASTRILLO][  n3  ][PORTAL A n3]          la cripta
//   z= 1  [SALTO↓ n3 ]                                          el atajo, hacia el sur…
//   z= 2  (PORTAL C flotando sobre el vacío)
//          x=0          1           2          3          4
//
// Camino seguro (par 5):
//   1. por la cripta, con el rastrillo abierto, al portal A: sales por el portal B mirando al norte,
//      contra la paja de la esquina;
//   2. a los raíles, que llevan la bola por la mina hasta la paja del fondo;
//   3. al norte por la caída al pasillo de la salida;
//   4. hacia la luz, al oeste, hasta el hoyo;
//   5. putt.
// Atajo espectacular: desde la salida, al sur por una rampa de salto, por el aire a través del portal C
// que flota sobre el vacío: sales por el portal D, en el pasillo de la salida, junto al hoyo. Si fallas
// el portal (fuerza o puntería), al vacío.

const N3 = 3;
const N4 = 4;

const losa = { material: 'piedra' };
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
const portal = { tipo: 'teletransporte', aspecto: 'runas' };

export default {
  id: 'mazmorras6',
  nombre: 'La salida secreta',
  par: 5,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // La cripta (comienzo)
    { tipo: 'salida', x: 0, z: 0, nivel: N3, ...losa },
    { tipo: 'suelo', x: 1, z: 0, nivel: N3, ...adoquin }, // rastrillo
    { tipo: 'suelo', x: 2, z: 0, nivel: N3, ...losa },
    { tipo: 'suelo', x: 3, z: 0, nivel: N3, ...losa }, // portal A
    // El atajo: rampa de salto hacia el sur, al vacío
    { tipo: 'rampa-salto', x: 0, z: 1, nivel: N3, rot: 180, inclinacion: 'media', ...losa },
    // La mina: el portal B, la esquina y la vía de vagoneta
    { tipo: 'suelo', x: 0, z: -2, nivel: N4, ...losa }, // portal B
    { tipo: 'suelo', x: 0, z: -3, nivel: N4, ...losa }, // esquina (paja)
    ...[1, 2, 3].map((x) => ({ tipo: 'suelo', x, z: -3, nivel: N4, ...adoquin })), // raíles
    { tipo: 'suelo', x: 4, z: -3, nivel: N4, ...losa }, // esquina (paja)
    // La caída y el pasillo de la salida
    { tipo: 'caida', x: 4, z: -4, nivel: N4, ...adoquin }, // cae al norte
    { tipo: 'suelo', x: 4, z: -5, nivel: N3, ...losa },
    { tipo: 'suelo', x: 3, z: -5, nivel: N3, ...losa }, // portal D
    { tipo: 'suelo', x: 2, z: -5, nivel: N3, ...losa },
    { tipo: 'hoyo', x: 1, z: -5, nivel: N3, ...losa },
  ],
  obstaculos: [
    // El rastrillo de la cripta: abierto 3 s de cada 6
    { tipo: 'puerta', aspecto: 'rastrillo', x: 1, z: 0, nivel: N3, rot: 90, tiempoAbierta: 3, tiempoCerrada: 1, velocidad: 0.46 },
    // Portales: A (al final de la cripta) lleva a B (en la mina, mirando al norte)
    { ...portal, x: 3, z: 0, nivel: N3, rot: 90, nombre: 'A', destino: 'B' },
    { ...portal, x: 0, z: -2, nivel: N4, nombre: 'B' },
    // La vía de vagoneta: tres casillas hacia el este
    { tipo: 'cinta', aspecto: 'railes', x: 2, z: -3, nivel: N4, rot: 90, largo: 5.9, ancho: 1.6, velocidadCinta: 3, arrastre: 6 },
    // Jergones de paja en las esquinas
    { tipo: 'paja', x: 0, z: -3.4, nivel: N4, largo: 1.7, fondo: 0.4 },
    { tipo: 'paja', x: 4.4, z: -3, nivel: N4, rot: 90, largo: 1.7, fondo: 0.4 },
    // El atajo: C flota sobre el vacío al sur de la rampa de salto y lleva a D, en el pasillo de la
    // salida (sale despacio hacia el oeste, hacia el hoyo)
    { ...portal, x: 0, z: 2.4, nivel: 5.25, nombre: 'C', destino: 'D', velocidadSalida: 0.5 }, // por D sale despacio
    { ...portal, x: 3, z: -5, nivel: N3, rot: 90, nombre: 'D' },
  ],
  decoracion: [
    { tipo: 'luz', x: 1, z: -5, nivel: N3, alto: 10 }, // la luz de fuera que entra por la salida
    { tipo: 'antorcha', x: -0.65, z: 0.4, nivel: N3 },
    { tipo: 'antorcha', x: 3.65, z: 0.4, nivel: N3 },
    { tipo: 'antorcha', x: -0.65, z: -2.4, nivel: N4 },
    { tipo: 'antorcha', x: 2, z: -2.62, nivel: N4 },
    { tipo: 'antorcha', x: 4.65, z: -3.4, nivel: N4 },
    { tipo: 'antorcha', x: 4.65, z: -5.4, nivel: N3 },
    { tipo: 'cadena', x: 2, z: -1.5, y: 1, alto: 7 },
    { tipo: 'cadena', x: 3, z: -4, y: 1, alto: 7 },
    { tipo: 'barril', x: 4.6, z: -2.5, nivel: N4 },
    { tipo: 'barril', x: 0.6, z: -3.6, nivel: N4, rot: 30 },
    { tipo: 'reja', x: 2, z: -6.5, rot: 0 },
  ],
  // Camino seguro (fuerza ≥ 15 % y tiempo ≥ 25 % del ciclo, prueba J). Rastrillo: ciclo de 6 s
  rutaPrueba: [
    { angulo: 90, velocidad: 6.5, momento: { periodo: 6, desde: 0, hasta: 2.2 } }, // rastrillo y portal A → B
    { angulo: 90, velocidad: 4 }, // a los raíles, hasta la paja del fondo de la mina
    { angulo: 0, velocidad: 4, salto: { nombre: 'Caída al pasillo de la salida', zona: { x0: 4, x1: 4, z0: -5, z1: -5, nivel: N3 } } },
    { objetivo: 'hoyo', velocidad: 5 }, // hacia la luz
    { objetivo: 'hoyo' },
  ],
  // Atajo: casi a tope, recto al sur por la rampa de salto y a través del portal C, que flota sobre el
  // vacío: sale (despacio) por el portal D, en el pasillo de la salida
  rutaAtajo: [
    { angulo: 180, velocidad: 9.5, salto: { nombre: 'Portal flotante', zona: { x0: 2, x1: 3, z0: -5, z1: -5, nivel: N3 } } },
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 1, z: -5, nivel: N3 },
    { x: 4, z: -5, nivel: N3 },
    { x: 4, z: -3, nivel: N4 },
    { x: 2, z: -3, nivel: N4 },
    { x: 0, z: -3, nivel: N4 },
    { x: 3, z: 0, nivel: N3 },
    { x: 0, z: 0, nivel: N3 },
  ],
};
