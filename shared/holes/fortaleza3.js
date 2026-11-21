// La Fortaleza, hoyo 3: "El patio de armas". Par 5, el más difícil del recorrido. Un patio cerrado
// con trampas y, en la esquina NE, una torre alta (2 m) con el hoyo arriba. Dos formas de subir:
// la escalera y el adarve (largo y seguro) o la catapulta (corto y arriesgado).
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); ▓ = lienzo de muralla:
//
//   z=-10                                                    [torre n4][torre n4]
//   z=-9  [curva n3][n3][RASTRILLO n3][SALTO→][brecha][aterr. n3][rampa↑][HOYO n4][torre n4]
//   z=-8  [rampa↑ ]
//   z=-7  [n2     ][▓ ][patio][patio  ][patio  ][patio    ][▓]
//   z=-6  [rampa↑ ][▓ ][patio][patio  ][patio  ][patio    ][▓]     patio de armas n1 (adoquines)
//   z=-5  [n1     ][ARIETE][patio][patio][ARIETE][CATAPULTA◄][▓]   la catapulta, con la boca al oeste
//   z=-4          [patio ][patio][patio  ][patio  ][patio    ][▓]
//   z=-3       [▓][▓][RASTRILLO, túnel][▓][▓][▓]                     la puerta del patio
//   z=-2             [SALIDA n1]
//         x=0     1     2     3      4      5         6     7     8
//
// Camino seguro (par 5):
//   1. pasar el rastrillo de la puerta (momento) y entrar al patio; 2. al pie de la escalera, pasando
//   por debajo del ariete del oeste (momento); 3. escalera arriba y la esquina, hasta el adarve norte;
//   4. con el rastrillo del adarve abierto, salto sobre la brecha y rampa arriba hasta lo alto de la
//   torre (la torre no tiene almenas al este: con demasiada fuerza, te caes); 5. putt.
// Atajo: la catapulta del este del patio, con la boca al oeste y un ariete delante (momento). Si la bola
// entra, sale en arco alto y cae en lo alto de la torre, en la esquina contraria al hoyo: putt. 3 golpes.

const N1 = 1; // patio
const N3 = 3; // adarve
const N4 = 4; // lo alto de la torre (2 m)

const piedra = { material: 'piedra' }; // losas
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
const patio = { nivel: N1, ...adoquin, soportes: 'muralla' };
const adarve = { nivel: N3, ...piedra, estiloPared: 'almena', soportes: 'muralla' };
const torre = { nivel: N4, ...piedra, estiloPared: 'almena', soportes: 'muralla' };
const lienzo = { nivel: N3, ...piedra, estiloPared: 'almena' };

// Ciclo común de 5 s: los dos rastrillos y los arietes van a la par
const RASTRILLO = { tipo: 'puerta', aspecto: 'rastrillo', tiempoAbierta: 2.5, tiempoCerrada: 1.35, velocidad: 0.8 };

export default {
  id: 'fortaleza3',
  nombre: 'El patio de armas',
  par: 5,
  tema: 'castillo',
  estiloPared: 'piedra',
  piezas: [
    // Salida y la puerta del patio (túnel con rastrillo), en una muralla
    { tipo: 'salida', x: 2, z: -2, nivel: N1, ...adoquin },
    { tipo: 'tunel', x: 2, z: -3, nivel: N1, ...adoquin },
    ...[0, 1, 3, 4, 5, 6].map((x) => ({ tipo: 'muralla', x, z: -3, ...lienzo })),
    // Patio de armas
    // (prompt 16b: la entrada del patio, de alfombra: frena la bola y el primer golpe es más fácil)
    ...[1, 2, 3, 4, 5].flatMap((x) => [-4, -5, -6, -7].filter((z) => x > 1 || z > -6).map((z) => ({ tipo: 'suelo', x, z, ...patio, ...(x <= 3 && z === -4 ? { material: 'alfombra' } : {}) }))),
    // Muro entre la escalera y el patio
    { tipo: 'muralla', x: 1, z: -6, ...lienzo },
    { tipo: 'muralla', x: 1, z: -7, ...lienzo },
    ...[-4, -5, -6, -7].map((z) => ({ tipo: 'muralla', x: 6, z, ...lienzo })),
    // Escalera del oeste: el pie, de 2 casillas (prompt 16b: más fácil pararse), y dos rampas
    { tipo: 'suelo', x: 0, z: -4, ...patio },
    { tipo: 'suelo', x: 0, z: -5, ...patio },
    { tipo: 'rampa', x: 0, z: -6, nivel: N1, ...adoquin, soportes: 'muralla' }, // sube hacia el norte
    { tipo: 'suelo', x: 0, z: -7, nivel: 2, ...adoquin, soportes: 'muralla' },
    { tipo: 'rampa', x: 0, z: -8, nivel: 2, ...adoquin, soportes: 'muralla' },
    // Adarve norte, con el segundo rastrillo y la brecha
    { tipo: 'curva', x: 0, z: -9, ...adarve }, // entra por el S y sale al E
    { tipo: 'suelo', x: 1, z: -9, ...adarve },
    { tipo: 'suelo', x: 2, z: -9, ...adarve },
    { tipo: 'rampa-salto', x: 3, z: -9, ...adarve, rot: 90, inclinacion: 'media' }, // salta hacia el este
    // (4, -9): la brecha
    { tipo: 'suelo', x: 5, z: -9, ...adarve, abierto: ['O'] },
    // Rampa a lo alto de la torre (sube hacia el este)
    { tipo: 'rampa', x: 6, z: -9, nivel: N3, rot: 90, ...adoquin, soportes: 'muralla' },
    // Lo alto de la torre: 3 × 2 casillas (prompt 16b: una más, para que el salto obligatorio sea
    // generoso). El hoyo, en la esquina SO (la catapulta deja la bola más al NE). El lado este de la
    // fila de llegada, sin almenas: con muchísima fuerza, te caes de la torre
    ...[7, 8, 9].flatMap((x) => [-9, -10].map((z) => ({ tipo: x === 7 && z === -9 ? 'hoyo' : 'suelo', x, z, ...torre, ...(x === 9 && z === -9 ? { abierto: ['E'] } : {}) }))),
  ],
  obstaculos: [
    // La puerta del patio y el rastrillo del adarve (el del adarve, cruzado: rot 90)
    { ...RASTRILLO, x: 2, z: -3, nivel: N1 },
    { ...RASTRILLO, x: 2, z: -9, nivel: N3, rot: 90 },
    // La catapulta, al este del patio con la boca al oeste (rot 90), apuntando a lo alto de la torre
    { tipo: 'canon', aspecto: 'catapulta', x: 5, z: -5, nivel: N1, rot: 90, angulo: -60, inclinacion: 60, fuerza: 11, boca: 0.9, ancho: 1.5 },
    // Arietes que se balancean de oeste a este: uno delante de la boca de la catapulta y otro entre
    // la entrada y la escalera
    { tipo: 'ariete', x: 1, z: -5, nivel: N1, rot: 90, periodo: 2.5, desfase: 0.6 }, // en el camino a la escalera
    { tipo: 'ariete', x: 4, z: -5, nivel: N1, rot: 90, periodo: 2.5, desfase: 1.25 },
  ],
  decoracion: [
    { tipo: 'torre', x: 0, z: -3, nivel: N3, escala: 0.75 },
    { tipo: 'torre', x: 6, z: -3, nivel: N3, escala: 0.75 },
    { tipo: 'torre', x: -0.9, z: -9.9, escala: 1.1 },
    { tipo: 'estandarte', x: 7.5, z: -10.6, nivel: N4, color: 0 },
    { tipo: 'estandarte', x: 8.6, z: -9.5, nivel: N4, rot: 90, color: 1 },
    { tipo: 'estandarte', x: 3.5, z: -8.6, nivel: N3, rot: 180, color: 1 },
    { tipo: 'estandarte', x: 6.5, z: -5.5, nivel: N3, rot: 90, color: 0 },
    { tipo: 'antorcha', x: 1.45, z: -2.45, nivel: N1 },
    { tipo: 'antorcha', x: 2.55, z: -2.45, nivel: N1 },
    { tipo: 'antorcha', x: -0.55, z: -7, nivel: 2 },
    { tipo: 'antorcha', x: 6.55, z: -10.4, nivel: N4 },
  ],
  // Ruta de prueba: el camino seguro. Los momentos van con los ciclos: rastrillos cada 5 s (abiertos de
  // 0 a 2,5 s) y arietes cada 2,5 s
  rutaPrueba: [
    { angulo: 0, velocidad: 3.5, momento: { periodo: 5, desde: 0, hasta: 1.5 } }, // por el rastrillo, a la alfombra de la entrada
    { objetivo: { x: 0, z: -4 }, velocidad: 5 }, // al pie de la escalera por la fila de abajo, sin pasar por el ariete
    { objetivo: { x: 0, z: -7 }, velocidad: 8 }, // apuntando a la escalera: arriba, la esquina y el adarve
    {
      objetivo: { x: 5, z: -9 },
      velocidad: 8,
      momento: { periodo: 5, desde: 0, hasta: 1.2 }, // con el rastrillo del adarve abierto
      salto: { nombre: 'Brecha del adarve', zona: { x0: 7, x1: 9, z0: -10, z1: -9, nivel: N4 } },
    },
    { objetivo: 'hoyo' },
  ],
  // El atajo: a la catapulta entre los arietes; cae en lo alto de la torre; putt
  rutaAtajo: [
    { angulo: 0, velocidad: 4.5, momento: { periodo: 5, desde: 0, hasta: 1.5 } }, // un poco más: a la fila de la catapulta
    {
      angulo: 90,
      velocidad: 4.6,
      momento: { periodo: 2.5, desde: 0.6, hasta: 0.8 },
      salto: { nombre: 'Catapulta', zona: { x0: 7, x1: 9, z0: -10, z1: -9, nivel: N4 } },
    },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 7, z: -9, nivel: N4 },
    { x: 6, z: -9, nivel: N3 },
    { x: 4, z: -9, nivel: N3 },
    { x: 0, z: -9, nivel: N3 },
    { x: 0, z: -6, nivel: N1 },
    { x: 2, z: -5, nivel: N1 },
    { x: 2, z: -2, nivel: N1 },
  ],
};
