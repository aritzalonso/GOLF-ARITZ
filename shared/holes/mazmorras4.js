// Las Mazmorras, hoyo 4: "Los calabozos". Par 4. Una cuadrícula de celdas unidas por pasillos con
// rastrillos que se abren "en ola": a lo largo de cada camino, cada rastrillo abre un poco después que
// el anterior (lo que tarda la bola en llegar), así un golpe bien medido cruza dos seguidos. El hoyo
// está en la celda del centro, más baja, y se llega a ella por dos caídas: hay dos caminos.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); R = rastrillo; · = vacío:
//
//   z=-4  [C7 paja][  R  ][C8 paja]
//   z=-3  [   R   ]   ·   [caída↓ ]
//   z=-2  [  C4   ]   ·   [C5 HOYO n1][caída←][C6 paja]
//   z=-1  [   R   ]   ·   [grieta↑]     ·    [   R   ]
//   z= 0  [SALIDA ][  R  ][  C2   ][  R  ][C3 paja]
//          x=0       1       2        3       4
//   (todo a nivel 2 salvo la celda del hoyo, C5, a nivel 1)
//
// Dos caminos de par 4 (cada uno con su ola de rastrillos):
//   oeste: 1. al norte por dos rastrillos hasta la paja de C7; 2. al este por un rastrillo hasta la
//          paja de C8; 3. al sur por la caída a C5; 4. putt.
//   este:  1. al este por dos rastrillos hasta la paja de C3; 2. al norte por un rastrillo hasta la
//          paja de C6; 3. al oeste por la caída a C5; 4. putt.
// Atajo: al este hasta C2, parando antes del segundo rastrillo (cerrado), y desde C2 al norte por la
// grieta: un tablón de 0,5 m sin barandilla que cae a C5. Torcido, al vacío.

const N1 = 1;
const N2 = 2;

const losa = { material: 'piedra' };
const adoquin = { material: 'piedra', aspecto: 'adoquines' };

// Rastrillos: ciclo común de 8 s (abierto 3,5 s, 1 s para cerrarse, cerrado 2,5 s, 1 s para abrirse)
const R = { tipo: 'puerta', aspecto: 'rastrillo', nivel: N2, tiempoAbierta: 3.5, tiempoCerrada: 2.5, velocidad: 0.46 };
const OLA = 0.8; // segundos de un rastrillo al siguiente de la misma ola (la bola tarda eso en llegar)

export default {
  id: 'mazmorras4',
  nombre: 'Los calabozos',
  par: 4,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // Celdas (2 × 2 m)
    { tipo: 'salida', x: 0, z: 0, nivel: N2, ...losa },
    { tipo: 'suelo', x: 2, z: 0, nivel: N2, ...losa }, // C2
    { tipo: 'suelo', x: 4, z: 0, nivel: N2, ...losa }, // C3
    { tipo: 'suelo', x: 0, z: -2, nivel: N2, ...losa }, // C4
    { tipo: 'suelo', x: 4, z: -2, nivel: N2, ...losa }, // C6
    { tipo: 'suelo', x: 0, z: -4, nivel: N2, ...losa }, // C7
    { tipo: 'suelo', x: 2, z: -4, nivel: N2, ...losa }, // C8
    { tipo: 'hoyo', x: 2, z: -2, nivel: N1, ...losa, pared: ['S'] }, // C5 (su pared sur queda bajo la grieta)
    // Pasillos con rastrillo
    ...[[1, 0], [3, 0], [0, -1], [0, -3], [1, -4], [4, -1]].map(([x, z]) => ({ tipo: 'suelo', x, z, nivel: N2, ...adoquin })),
    // Las dos caídas a la celda del hoyo
    { tipo: 'caida', x: 2, z: -3, nivel: N2, rot: 180, ...adoquin }, // desde C8, cae al sur
    { tipo: 'caida', x: 3, z: -2, nivel: N2, rot: 270, ...adoquin }, // desde C6, cae al oeste
    // La grieta del atajo: un tablón estrecho desde C2 que cae a C5 por el norte
    { tipo: 'pasarela', x: 2, z: -1, nivel: N2, ancho: 0.25, material: 'madera', soportes: 'madera', abierto: ['N'] },
  ],
  obstaculos: [
    // Ola del oeste: los dos rastrillos del pasillo hacia el norte y el de C7 a C8
    { ...R, x: 0, z: -1 },
    { ...R, x: 0, z: -3, desfase: -OLA },
    { ...R, x: 1, z: -4, rot: 90 },
    // Ola del este: los dos rastrillos del pasillo hacia el este y el de C3 a C6
    { ...R, x: 1, z: 0, rot: 90 },
    { ...R, x: 3, z: 0, rot: 90, desfase: -OLA },
    { ...R, x: 4, z: -1 },
    // Jergones de paja: topes en las celdas de las esquinas
    { tipo: 'paja', x: 0, z: -4.4, nivel: N2, largo: 1.7, fondo: 0.4 }, // C7, contra el norte
    { tipo: 'paja', x: 2.4, z: -4, nivel: N2, rot: 90, largo: 1.7, fondo: 0.4 }, // C8, contra el este
    { tipo: 'paja', x: 4.4, z: 0, nivel: N2, rot: 90, largo: 1.7, fondo: 0.4 }, // C3, contra el este
    { tipo: 'paja', x: 4, z: -2.4, nivel: N2, largo: 1.7, fondo: 0.4 }, // C6, contra el norte
  ],
  decoracion: [
    { tipo: 'antorcha', x: -0.65, z: 0.4, nivel: N2 },
    { tipo: 'antorcha', x: -0.65, z: -2, nivel: N2 },
    { tipo: 'antorcha', x: -0.65, z: -4.4, nivel: N2 },
    { tipo: 'antorcha', x: 2.65, z: -4.4, nivel: N2 },
    { tipo: 'antorcha', x: 4.65, z: 0.4, nivel: N2 },
    { tipo: 'antorcha', x: 4.65, z: -2.4, nivel: N2 },
    { tipo: 'antorcha', x: 1.4, z: -2.6, nivel: N1 },
    { tipo: 'reja', x: 1, z: -1.4, rot: 0 },
    { tipo: 'reja', x: 3, z: -3.4, rot: 0 },
    { tipo: 'cadena', x: 1, z: -2, y: 0, alto: 6 },
    { tipo: 'cadena', x: 3, z: -1, y: 0, alto: 6 },
    { tipo: 'barril', x: 1.1, z: -3.2 },
    { tipo: 'barril', x: 3.2, z: -0.9, rot: 40 },
  ],
  // Camino seguro por el oeste (fuerza ≥ 15 % y tiempo ≥ 25 % del ciclo, prueba J). Rastrillos: 8 s
  rutaPrueba: [
    { angulo: 0, velocidad: 7, momento: { periodo: 8, desde: 0, hasta: 2.6 } }, // ola del oeste, a la paja de C7
    { angulo: 90, velocidad: 5, momento: { periodo: 8, desde: 0, hasta: 2.6 } }, // al este, a la paja de C8
    { objetivo: 'hoyo', velocidad: 4.5, salto: { nombre: 'Caída a la celda del hoyo', zona: { x0: 2, x1: 2, z0: -2, z1: -2, nivel: N1 } } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: flojo hasta C2 (con el primer rastrillo abierto) y por la grieta al hoyo
  rutaAtajo: [
    { angulo: 90, velocidad: 3, momento: { periodo: 8, desde: 0, hasta: 2.6 } },
    { objetivo: 'hoyo', velocidad: 3.75 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 2, z: -2, nivel: N1 },
    { x: 2, z: -4, nivel: N2 },
    { x: 0, z: -4, nivel: N2 },
    { x: 0, z: -2, nivel: N2 },
    { x: 0, z: 0, nivel: N2 },
  ],
};
