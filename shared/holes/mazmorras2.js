// Las Mazmorras, hoyo 2: "El pasillo de las cuchillas". Par 4. Una "U" de pasillos de piedra con
// péndulos (cuchillas y hachas) que cruzan el camino en ola (todos cada 6 s). Un tubo estrecho que corta
// la "U" es el atajo.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); · = vacío:
//
//   z=-5  [esquina+paja][CUCHILLA][ HACHA ][CUCHILLA][  n3  ][esquina+paja]   pasillo norte (al este)
//   z=-4  [   HACHA    ]                                      [caída↓ n3→2]
//   z=-3  [    n3      ]                                      [   n2   ]
//   z=-2  [   n3       ]                                      [   n2   ]
//   z=-1  [ CUCHILLA   ]                                      [ HOYO n2]
//   z= 0  [ SALIDA n3  ][tablón 0,6 m][tubo n3][tubo n3→2][tubo n2][ n2 ]   el atajo
//          x=0          1             2        3          4        5
//
// Camino seguro (par 4): 1. pasillo oeste entre la cuchilla y el hacha (momento) hasta la paja de la
// esquina NO; 2. pasillo norte entre los tres péndulos (momento) hasta la paja de la esquina NE;
// 3. la caída (el salto) y el pasillo este hasta el verde; 4. putt.
// Atajo: desde la salida, justo al este (±2°) por un tablón de 0,6 m sin barandilla hasta la boca del
// tubo, que baja un nivel y deja la bola junto al hoyo: 2 golpes. Torcido, al vacío; flojo, se queda
// en el tubo; fuerte, rebota al salir y vuelve.

const N2 = 2;
const N3 = 3;

const losa = { material: 'piedra' };
const tubo = { material: 'piedra' };
// Prompt 17b: todos los péndulos con el mismo periodo (6 s; las hachas oscilan menos que las
// cuchillas) y "en ola": cada uno va retrasado lo que tarda la bola en llegar a él desde el anterior
// (a 8 m/s). Así, los momentos en que cada uno cruza el centro del pasillo coinciden para la bola y
// queda un hueco de unos 2,5 s de cada 3 para pasar (regla del 25 % del ciclo)
const PERIODO = 6;
const cuchilla = { tipo: 'pendulo', aspecto: 'cuchilla', nivel: N3, periodo: PERIODO, amplitud: 55 };
const hacha = { tipo: 'pendulo', aspecto: 'hacha', nivel: N3, periodo: PERIODO, amplitud: 40 };

export default {
  id: 'mazmorras2',
  nombre: 'El pasillo de las cuchillas',
  par: 4,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // Pasillo oeste, hacia el norte
    { tipo: 'salida', x: 0, z: 0, nivel: N3, ...losa },
    { tipo: 'suelo', x: 0, z: -1, nivel: N3, ...losa },
    { tipo: 'suelo', x: 0, z: -2, nivel: N3, ...losa },
    { tipo: 'suelo', x: 0, z: -3, nivel: N3, ...losa },
    { tipo: 'suelo', x: 0, z: -4, nivel: N3, ...losa },
    { tipo: 'suelo', x: 0, z: -5, nivel: N3, ...losa }, // esquina NO (paja)
    // Pasillo norte, hacia el este
    ...[1, 2, 3, 4].map((x) => ({ tipo: 'suelo', x, z: -5, nivel: N3, ...losa })),
    { tipo: 'suelo', x: 5, z: -5, nivel: N3, ...losa }, // esquina NE (paja)
    // Pasillo este, hacia el sur: la caída y el verde
    { tipo: 'caida', x: 5, z: -4, nivel: N3, rot: 180, ...losa }, // cae al sur
    { tipo: 'suelo', x: 5, z: -3, nivel: N2, ...losa },
    { tipo: 'suelo', x: 5, z: -2, nivel: N2, ...losa },

    { tipo: 'hoyo', x: 5, z: -1, nivel: N2, ...losa },
    { tipo: 'suelo', x: 5, z: 0, nivel: N2, ...losa, abierto: ['S'] }, // aquí sale el tubo; abierta al sur: pasarse = caerse
    // El atajo: un tablón de 0,6 m sin barandilla hasta la boca del tubo, que baja un nivel por el camino
    { tipo: 'pasarela', x: 1, z: 0, nivel: N3, rot: 90, ancho: 0.3, material: 'madera', soportes: 'madera' },
    { tipo: 'tubo', x: 2, z: 0, nivel: N3, rot: 90, ...tubo },
    { tipo: 'tubo', x: 3, z: 0, nivel: N2, rot: 270, sube: true, ...tubo }, // baja hacia el este
    { tipo: 'tubo', x: 4, z: 0, nivel: N2, rot: 90, ...tubo },
  ],
  obstaculos: [
    // Pasillo oeste (de sur a norte, se balancean de oeste a este)
    { ...cuchilla, x: 0, z: -1 },
    { ...hacha, x: 0, z: -4, desfase: -0.85 },
    // Pasillo norte (de oeste a este: rot 90, se balancean de norte a sur)
    { ...cuchilla, x: 1, z: -5, rot: 90 },
    { ...hacha, x: 2, z: -5, rot: 90, desfase: -0.27 },
    { ...cuchilla, x: 3, z: -5, rot: 90, desfase: -0.55 },
    // Jergones de paja en las esquinas: paran la bola en seco
    { tipo: 'paja', x: 0, z: -5.4, nivel: N3, largo: 1.7, fondo: 0.4 },
    { tipo: 'paja', x: 5.4, z: -5, nivel: N3, rot: 90, largo: 1.7, fondo: 0.4 },
  ],
  decoracion: [
    { tipo: 'antorcha', x: -0.65, z: -0.5, nivel: N3 },
    { tipo: 'antorcha', x: -0.65, z: -3, nivel: N3 },
    { tipo: 'antorcha', x: 1.5, z: -5.65, nivel: N3 },
    { tipo: 'antorcha', x: 3.5, z: -5.65, nivel: N3 },
    { tipo: 'antorcha', x: 5.65, z: -3, nivel: N2 },
    { tipo: 'antorcha', x: 5.65, z: 0.4, nivel: N2 },
    { tipo: 'reja', x: 2.5, z: -5.65, nivel: N3 },
    { tipo: 'reja', x: -2.3, z: -2, rot: 90 }, // en el suelo de la mazmorra (lejos: no tapa la cámara)
    { tipo: 'reja', x: 7.3, z: -1.5, rot: 270 },
    { tipo: 'cadena', x: 2, z: -2, y: 1, alto: 6 },
    { tipo: 'cadena', x: 3, z: -3, y: 1.5, alto: 5 },
    { tipo: 'barril', x: -0.6, z: 1.6, nivel: N3 },
    { tipo: 'barril', x: 5.6, z: 1.6, nivel: N2, rot: 30 },
  ],
  // Camino seguro (cada golpe ≥ 15 %, prueba J). Péndulos: ciclo común de 6 s
  rutaPrueba: [
    { angulo: 0, velocidad: 8, momento: { periodo: 6, desde: 0.3, hasta: 2.2 } }, // pasillo oeste a la paja NO
    { angulo: 90, velocidad: 8, momento: { periodo: 6, desde: 0.1, hasta: 2.6 } }, // pasillo norte a la paja NE
    { angulo: 180, velocidad: 4.25, salto: { nombre: 'Caída al pasillo este', zona: { x0: 5, x1: 5, z0: -3, z1: 0, nivel: N2 } } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: justo al este por el tablón y el tubo, que deja la bola junto al hoyo
  rutaAtajo: [
    { angulo: 90, velocidad: 5.5 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 5, z: -1, nivel: N2 },
    { x: 5, z: -3, nivel: N2 },
    { x: 5, z: -5, nivel: N3 },
    { x: 3, z: -5, nivel: N3 },
    { x: 1, z: -5, nivel: N3 },
    { x: 0, z: -5, nivel: N3 },
    { x: 0, z: -3, nivel: N3 },
    { x: 0, z: 0, nivel: N3 },
  ],
};
