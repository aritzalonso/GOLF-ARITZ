// Valle de los Molinos, hoyo 5: "Los campos de trigo". Par 5. Senderos de tierra de 1 m entre trigales:
// el trigo es zona-fuera (si la bola entra, vuelve a su último golpe). Molinillos de viento que soplan
// hacia el trigo y aceleradores.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = -1…5; n = nivel (0,5 m); T = trigal:
//
//   z=-10      ·   [verde n1][HOYO n1]
//   z=-9       ·  [esquina n1, paja][sendero →][verde n1][verde n1]
//   z=-8   ·  [rampa ↑ ][ T n1 ][senda 0,5 m][ T n1 ]
//   z=-7   T  [sendero ↑, MOLINILLO][ T n1 ][senda 0,5 m, MOLINILLO][ T n1 ]   ← meseta de trigo (n1)
//   z=-6   T  [sendero ↑][ T n1 ][senda 0,5 m][ T n1 ]
//   z=-5   T  [sendero ↑, MOLINILLO][ T n1 ][senda 0,5 m][ T n1 ]
//   z=-4   T  [sendero ↑][ T n1 ][ACELERADOR n1][ T n1 ]
//   z=-3   T  [sendero ↑, ACELERADOR]  ·  [rampa ↑ n0→n1]
//   z=-2   T  [esquina, paja][sendero ←][CRUCE][sendero ←][caída ← n1][SALIDA n1]
//   z=-1   T   T  [ T ][ T ]
//
// Camino seguro (par 5; la ruta lo hace en 4):
//   1. desde el alto, por la caída, el cruce y al oeste hasta la paja de la esquina;
//   2. al norte por el sendero largo cuando los molinillos están apagados: acelerador, rampa y paja;
//   3. al este, al verde;
//   4. putt.
// Atajo: un primer golpe muy suave que se quede en el cruce y, desde ahí, recto al norte con el
// molinillo de la senda apagado: rampa, acelerador y la senda de 0,5 m entre el trigo hasta el verde:
// 3 golpes. Torcido o con viento, al trigo.

const N0 = 0;
const N1 = 1;
const S = (x, z, extra = {}) => ({ tipo: 'sendero', x, z, nivel: N0, ...extra });
const T = (x, z, nivel = N0, extra = {}) => ({ tipo: 'trigal', x, z, nivel, ...extra });
const TIERRA = { aspecto: 'tierra' };

export default {
  id: 'valle5',
  nombre: 'Los campos de trigo',
  par: 5,
  tema: 'valle',
  terreno: { colinas: 1.4 },
  piezas: [
    // El alto de la salida, la caída y el sendero hasta el cruce
    { tipo: 'salida', x: 5, z: -2, nivel: N1 },
    { tipo: 'caida', x: 4, z: -2, nivel: N1, rot: 270, ...TIERRA }, // cae hacia el oeste
    S(3, -2, { rot: 90 }),
    // El cruce y el camino seguro: oeste, norte por el sendero largo, rampa y la esquina de arriba
    { tipo: 'suelo', x: 2, z: -2, nivel: N0, ...TIERRA },
    S(1, -2, { rot: 90 }),
    { tipo: 'suelo', x: 0, z: -2, nivel: N0, ...TIERRA },
    ...[-3, -4, -5, -6, -7].map((z) => S(0, z, { pared: ['E'] })),
    { tipo: 'rampa', x: 0, z: -8, nivel: N0, ...TIERRA },
    { tipo: 'suelo', x: 0, z: -9, nivel: N1, ...TIERRA },
    // El atajo: rampa (lo que se pasa vuelve al cruce), acelerador y la senda estrecha
    { tipo: 'rampa', x: 2, z: -3, nivel: N0, ...TIERRA },
    { tipo: 'suelo', x: 2, z: -4, nivel: N1, ...TIERRA },
    ...[-5, -6, -7, -8].map((z) => S(2, z, { nivel: N1, ancho: 0.25 })),
    // El verde
    S(1, -9, { nivel: N1, rot: 90 }),
    { tipo: 'suelo', x: 2, z: -9, nivel: N1 },
    { tipo: 'suelo', x: 3, z: -9, nivel: N1 },
    { tipo: 'suelo', x: 2, z: -10, nivel: N1, abierto: ['N'] }, // pasarse en el atajo = caerse
    { tipo: 'hoyo', x: 3, z: -10, nivel: N1 },
    // La meseta de trigo (n1) a los lados de la senda del atajo
    ...[-4, -5, -6, -7, -8].flatMap((z) => [T(1, z, N1, z === -8 ? { pared: ['O'] } : {}), T(3, z, N1)]),
    // Los trigales de abajo (n0)
    ...[0, -1, -2, -3, -4, -5, -6, -7].map((z) => T(-1, z)),
    T(1, -1),
    T(2, -1),
    T(3, -1),
  ],
  obstaculos: [
    // Paja de las esquinas
    { tipo: 'paja', x: -0.35, z: -2, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 0, z: -9.35, nivel: N1, largo: 1.8, fondo: 0.45 },
    // Acelerador del sendero largo (hacia el norte) y el del atajo
    { tipo: 'acelerador', x: 0, z: -3, nivel: N0, velocidad: 6, ancho: 0.9, largo: 1.2 },
    { tipo: 'acelerador', x: 2, z: -4, nivel: N1, velocidad: 7, ancho: 0.9, largo: 1.2 },
    // Molinillos junto al sendero largo: soplan hacia el este (hacia el trigo), 3 s de cada 6, en ola
    { tipo: 'ventilador', x: -0.45, z: -4.5, nivel: N0, rot: 90, aspecto: 'molinillo', fuerza: 9, alcance: 1.6, ancho: 1.6, encendido: 3, apagado: 3 },
    { tipo: 'ventilador', x: -0.45, z: -6.5, nivel: N0, rot: 90, aspecto: 'molinillo', fuerza: 9, alcance: 1.6, ancho: 1.6, encendido: 3, apagado: 3, desfase: -0.5 },
    // Molinillo de la senda del atajo: sopla de través (hacia el oeste) 3 s de cada 6
    { tipo: 'ventilador', x: 2.45, z: -6.5, nivel: N1, rot: 270, aspecto: 'molinillo', fuerza: 12, alcance: 1.4, ancho: 1.8, encendido: 3, apagado: 3 },
  ],
  decoracion: [
    { tipo: 'molino', x: 6.5, z: -3, escala: 1, rot: 260 },
    { tipo: 'molino', x: -4, z: -9, escala: 0.7, rot: 140 },
    { tipo: 'valla', x: 5.2, z: -6, rot: 90, largo: 6 },
    { tipo: 'vaca', x: 5.8, z: 0.5, rot: 200, color: 2 },
    { tipo: 'oveja', x: -3, z: 1, rot: 40 },
    { tipo: 'oveja', x: -3.4, z: 0.4, rot: 220 },
    { tipo: 'camino', ancho: 1, puntos: [{ x: 7, z: -1 }, { x: 5.6, z: -2 }] },
  ],
  rutaPrueba: [
    { angulo: 270, velocidad: 7 }, // caída, cruce y al oeste hasta la paja de la esquina
    // Al norte por el sendero largo cuando los molinillos están apagados: acelerador, rampa y paja
    { objetivo: { x: 0, z: -8 }, velocidad: 8.5, momento: { periodo: 6, desde: 2.5, hasta: 4 } },
    { angulo: 90, velocidad: 5 }, // al este, al verde
    { objetivo: 'hoyo' },
  ],
  // Atajo: muy suave para quedarse en el cruce y, desde ahí, recto por la senda del atajo con el
  // molinillo apagado
  rutaAtajo: [
    { angulo: 270, velocidad: 3.9 },
    { angulo: 0, velocidad: 7, momento: { periodo: 6, desde: 3, hasta: 4 }, salto: { nombre: 'Senda del atajo', zona: { x0: 2, x1: 3, z0: -10, z1: -9, nivel: N1 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 3, z: -10, nivel: N1 },
    { x: 0, z: -9, nivel: N1 },
    { x: 0, z: -5, nivel: N0 },
    { x: 0, z: -2, nivel: N0 },
    { x: 2, z: -2, nivel: N0 },
    { x: 4, z: -2, nivel: N1 },
  ],
};
