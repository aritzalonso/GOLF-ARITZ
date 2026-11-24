// El Torneo, hoyo 4: "La herrería". Par 4. Un taller de herrero sin techo: dos calles separadas por un foso de
// brasas (zona prohibida, sin paredes), con una mesa de forja que empuja, un martillo y un fuelle que sopla hacia
// las brasas.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…9; n = nivel (0,5 m); ▒ = brasas:
//
//   z=0  [SALIDA n4][rampa →][MESA →][ n3 ][MARTILLO][ n3 ][ n3 ][ n3 ][ PA n3 ]       calle norte →
//   z=1  [⎯ tablón ⎯]        ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒   [ n3 ]                   foso de brasas
//   z=2  [ n4 ][HOYO n4][rampa ↑][ n3 ][ n3 ][FUELLE][ n3 ][ n3 ][curva ┘ n3]        calle sur ←
//
// Camino seguro (par 4):
//   1. por la mesa de forja (la cinta empuja) y el martillo, a la esquina PA (paja al fondo);
//   2. al sur y, por la curva, a la calle sur, hasta justo antes del fuelle;
//   3. el fuelle sopla hacia las brasas (7 s de cada 10 encendido): con él apagado, aproximación rampa arriba hasta
//      el verde alto (el yunque del fondo para lo que va fuerte) y 4. putt.
// Prompt 24: el hoyo estaba al pie de la rampa y la rampa devolvía la bola que se pasaba (un embudo): desde la calle
// sur cualquier putt largo entraba y el camino seguro salía en 3. Ahora el hoyo está ARRIBA de la rampa: desde abajo
// solo entra de un golpe con la fuerza justa (~7–7,5 m/s, un 2,5 %).
// Atajo: desde la salida, al sur por un tablón de 0,5 m entre dos yunques: llega al verde alto, junto al hoyo
// (2 golpes). Con la fuerza justa (3–3,5 m/s): flojo se queda en el tablón y cae; fuerte, se sale por el borde sur
// del verde (sin pared). Torcido, cae al vacío. En todos los casos vuelve a la salida.

const N3 = 3;
const N4 = 4;
const TIERRA = { aspecto: 'tierra', soportes: 'madera' };
const HIERRO = { material: 'piedra', aspecto: 'losas', soportes: 'roca' };

export default {
  id: 'torneo4',
  nombre: 'La herrería',
  par: 4,
  tema: 'torneo',
  terreno: { colinas: 1 },
  estiloPared: 'piedra',
  piezas: [
    // Calle norte
    { tipo: 'salida', x: 0, z: 0, nivel: N4, ...HIERRO },
    { tipo: 'rampa', x: 1, z: 0, nivel: N3, rot: 270, ...HIERRO },
    ...[2, 3, 4, 5, 6, 7, 8, 9].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N3, ...HIERRO })),
    // El foso de brasas, entre las dos calles (sin paredes: la bola que se sale cae en ellas)
    ...[2, 3, 4, 5, 6, 7, 8].map((x) => ({ tipo: 'brasas', x, z: 1, nivel: N3, ...(x === 2 ? { pared: ['S'] } : {}) })), // la de x = 2, con pared contra la rampa
    // El atajo: tablón de 0,5 m sobre el vacío, al sur de la salida
    { tipo: 'pasarela', x: 0, z: 1, nivel: N4, ancho: 0.25, material: 'madera', soportes: 'madera' },
    // Enlace por el extremo este y calle sur
    { tipo: 'suelo', x: 9, z: 1, nivel: N3, ...HIERRO },
    { tipo: 'curva', x: 9, z: 2, nivel: N3, rot: 180, ...HIERRO },
    ...[8, 7, 6, 5, 4, 3].map((x) => ({ tipo: 'suelo', x, z: 2, nivel: N3, ...HIERRO })),
    { tipo: 'rampa', x: 2, z: 2, nivel: N3, rot: 270, ...HIERRO }, // sube al oeste, al verde alto del hoyo
    { tipo: 'hoyo', x: 1, z: 2, nivel: N4, ...HIERRO },
    { tipo: 'suelo', x: 0, z: 2, nivel: N4, ...HIERRO, abierto: ['S'] }, // sin pared al sur: el atajo que llega fuerte se cae
  ],
  obstaculos: [
    // La mesa de forja: la cinta lleva la bola al este
    { tipo: 'cinta', aspecto: 'mesa', x: 2.5, z: 0, nivel: N3, rot: 90, largo: 3.9, ancho: 1.9, velocidadCinta: 2, arrastre: 3 },
    // El martillo de forja de la calle norte (cruza el carril; periodo 10 s)
    { tipo: 'pendulo', aspecto: 'martillo', x: 5, z: 0, nivel: N3, rot: 90, amplitud: 55, periodo: 10 },
    // El fuelle de la calle sur: sopla hacia el norte (las brasas) 7 s de cada 10
    { tipo: 'ventilador', aspecto: 'fuelle', x: 6, z: 2.42, nivel: N3, rot: 0, fuerza: 12, alcance: 2.2, ancho: 1.6, encendido: 7, apagado: 3 },
    // Topes de paja y yunques
    { tipo: 'paja', x: 9.39, z: 0, nivel: N3, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'yunque' },
    { tipo: 'paja', x: -0.39, z: 2, nivel: N4, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'yunque' },
  ],
  // El tablón entre los yunques y su abanico de tiros (declarado: no es un hoyo en uno por azar)
  atajos: [{ nombre: 'El tablón entre los yunques', angulo: [175, 235], fuerza: [10, 100] }],
  decoracion: [
    // El taller: tiendas del herrero, estandartes, barriles, escudos y lanzas por las paredes; el castillo, al fondo
    { tipo: 'tienda', x: 2, z: -1.9, rot: 5, color: 0, escala: 1.2, y: 1.2 },
    { tipo: 'tienda', x: 6.5, z: -1.9, rot: -8, color: 2, y: 1.2 },
    { tipo: 'puesto', x: 4.3, z: -1.6, rot: 0, color: 3, y: 1.2 },
    { tipo: 'barril', x: 9.9, z: 0.4, y: 1.2 },
    { tipo: 'barril', x: 10.1, z: 1.1, y: 1.2 },
    { tipo: 'estandarte', x: -0.7, z: -0.6, y: 2, color: 0 },
    { tipo: 'estandarte', x: 9.7, z: -0.7, y: 1.5, color: 1 },
    { tipo: 'escudo', x: 4.5, z: 3.5, rot: 180, color: 1, y: 1.2 },
    { tipo: 'escudo', x: 6.4, z: 3.5, rot: 180, color: 0, y: 1.2 },
    { tipo: 'lanza', x: 3, z: 3.5, y: 1.2 },
    { tipo: 'lanza', x: 7.5, z: 3.5, y: 1.2 },
    { tipo: 'banderin', x: 4, z: 3.8, rot: 0, y: 1.2 },
    { tipo: 'torre', x: 4, z: -6, escala: 2.6 },
    { tipo: 'torre', x: 12, z: -4, escala: 2.1 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 8, momento: { periodo: 10, desde: 1.5, hasta: 3 } },
    { angulo: 180, velocidad: 8, momento: { periodo: 10, desde: 3.8, hasta: 4.4 } }, // por la curva, hasta justo antes del fuelle
    // aproximación rampa arriba (el yunque para la bola junto al hoyo); la bola está justo antes del fuelle: se pasa
    // con él apagado (de 7 a 10 s del ciclo)
    { objetivo: 'hoyo', velocidad: 10, momento: { periodo: 10, desde: 7.8, hasta: 8.6 } },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 3.25, salto: { nombre: 'El tablón entre los yunques', zona: { x0: 0, x1: 1, z0: 2, z1: 2, nivel: N4 } } },
    { objetivo: 'hoyo', velocidad: 3 },
  ],
  camara: [
    { x: 1, z: 2, nivel: N4 },
    { x: 3, z: 2, nivel: N3 },
    { x: 9, z: 2, nivel: N3 },
    { x: 9, z: 0, nivel: N3 },
    { x: 5, z: 0, nivel: N3 },
    { x: 2, z: 0, nivel: N3 },
    { x: 0, z: 0, nivel: N4 },
  ],
};
