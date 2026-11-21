// La Fortaleza, hoyo 5: "Las caballerizas". Par 4. Los establos del castillo, sin techo: pasillos de
// tablones con paredes de madera en "U" alrededor de las cuadras (los fosos de tierra con paja del
// centro). De precisión: un ariete colgado nada más salir, una trampilla, balas de paja que estrechan
// el pasillo y, al final, el cuarto de los arreos con alfombra (frena).
//
// Vista desde arriba (el norte, -Z, queda arriba). Todo a nivel 1 salvo el pajar (nivel 2) y el
// cuarto de los arreos (nivel 0):
//
//   z=-6  [arreos][HOYO]                     cuarto de los arreos (nivel 0, alfombra)
//   z=-5  [rampa↓]
//   z=-4  [curva ][paja  ][ arco ][paja  ]   pasillo norte (hacia el oeste)
//   z=-3  [pajar ]                [pasillo]  ← el pajar: tablón de 0,6 m sin barandilla, abierto al N
//   z=-2  [pajar ]    cuadras     [pasillo]
//   z=-1  [rampa↑]                [TRAMPILLA]
//   z= 0  [SALIDA][ARIETE][      ][paja  ]   pasillo sur (hacia el este)
//          x=0     1       2       3
//
// Camino seguro (par 4): las esquinas SE y NE tienen balas de paja contra la pared, que paran la bola
// en seco: 1. por el lado del ariete hasta la paja SE; 2. al norte por encima de la trampilla cerrada
// hasta la paja NE; 3. el pasillo norte, la curva NO y la rampa abajo a los arreos; 4. putt.
// Atajo: desde la salida, recto al norte: la rampa sube al pajar, la bola cruza el tablón y cae por
// el otro lado a la curva NO, que la manda rampa abajo a los arreos. Torcido, a las cuadras.

const N0 = 0; // el cuarto de los arreos
const N1 = 1;
const N2 = 2; // el pajar

const tablones = { material: 'madera' };
const alfombra = { material: 'alfombra', aspecto: 'alfombra', estiloPared: 'piedra' };

export default {
  id: 'fortaleza5',
  nombre: 'Las caballerizas',
  par: 4,
  tema: 'castillo',
  estiloPared: 'madera',
  soportes: 'madera',
  piezas: [
    // Pasillo sur, hacia el este
    { tipo: 'salida', x: 0, z: 0, nivel: N1, ...tablones },
    { tipo: 'suelo', x: 1, z: 0, nivel: N1, ...tablones },
    { tipo: 'suelo', x: 2, z: 0, nivel: N1, ...tablones },
    { tipo: 'suelo', x: 3, z: 0, nivel: N1, ...tablones }, // esquina con paja: la bola se para en seco
    // Pasillo este, hacia el norte: la trampilla y dos casillas rectas
    { tipo: 'hueco', x: 3, z: -1, nivel: N1 },
    { tipo: 'suelo', x: 3, z: -2, nivel: N1, ...tablones },
    { tipo: 'suelo', x: 3, z: -3, nivel: N1, ...tablones },
    { tipo: 'suelo', x: 3, z: -4, nivel: N1, ...tablones }, // esquina con paja: la bola se para en seco
    // Pasillo norte, hacia el oeste
    { tipo: 'arco', x: 2, z: -4, nivel: N1, rot: 90, ...tablones }, // la puerta del establo
    { tipo: 'suelo', x: 1, z: -4, nivel: N1, ...tablones },
    { tipo: 'curva', x: 0, z: -4, nivel: N1, rot: 270, ...tablones }, // entra por el E y sale al N (sin peralte: la pared alta tapaba la caída del pajar)
    // Rampa abajo al cuarto de los arreos (medio metro más bajo, con alfombra: la bola se para sola)
    { tipo: 'rampa', x: 0, z: -5, nivel: N0, rot: 180, ...tablones, estiloPared: 'piedra' },
    { tipo: 'suelo', x: 0, z: -6, nivel: N0, ...alfombra },
    { tipo: 'hoyo', x: 1, z: -6, nivel: N0, ...alfombra },
    // El pajar (atajo): rampa y dos tablones sin barandilla, abiertos al norte (se cae a la curva)
    { tipo: 'rampa', x: 0, z: -1, nivel: N1, ...tablones },
    { tipo: 'pasarela', x: 0, z: -2, nivel: N2, ancho: 0.3, ...tablones },
    { tipo: 'pasarela', x: 0, z: -3, nivel: N2, ancho: 0.3, ...tablones, abierto: ['N'] },
  ],
  obstaculos: [
    // El ariete del pasillo sur (oscila a lo largo del pasillo, de este a oeste)
    { tipo: 'ariete', x: 1, z: 0, nivel: N1, rot: 90, periodo: 4 },
    // La trampilla: abierta 1,5 s de cada 5
    { tipo: 'trampilla', x: 3, z: -1, nivel: N1, periodo: 5, abierta: 1.5 },
    // Las esquinas SE y NE: balas de paja contra la pared, la bola que llega se para en seco
    { tipo: 'paja', x: 3.4, z: 0, nivel: N1, rot: 90, largo: 1.7, fondo: 0.4 },
    { tipo: 'paja', x: 3.4, z: 0.05, nivel: 1.9, rot: 96, largo: 1, fondo: 0.4 },
    // (NE) balas de paja contra la pared norte, la bola que llega se para en seco
    { tipo: 'paja', x: 3, z: -4.4, nivel: N1, largo: 1.7, fondo: 0.4 },
    { tipo: 'paja', x: 3.05, z: -4.4, nivel: 1.9, largo: 1, fondo: 0.4, rot: 6 },
    // Balas de paja contra la pared norte del pasillo norte: lo estrechan a 1,5 m y llevan la bola por
    // el lado de fuera de la curva NO (pegada a la esquina de dentro, la curva la devolvía)
    { tipo: 'paja', x: 1, z: -4.38, nivel: N1, largo: 1.7, fondo: 0.45 },
    // Paja en las cuadras (en el foso: si la bola cae ahí, ya está fuera)
    { tipo: 'paja', x: 1.3, z: -1.4, nivel: -1 },
    { tipo: 'paja', x: 1.9, z: -2.2, nivel: -1, rot: 90, alto: 0.9 }, // dos balas, una sobre otra
    { tipo: 'paja', x: 1.5, z: -2.6, nivel: -1, rot: 30 },
  ],
  decoracion: [
    { tipo: 'antorcha', x: -0.6, z: -5.4, nivel: N0 },
    { tipo: 'antorcha', x: 1.6, z: -6.6, nivel: N0 },
    { tipo: 'estandarte', x: 0.5, z: -6.65, nivel: N0, color: 0 },
    { tipo: 'torre', x: 5.5, z: 1.5, escala: 0.8 },
    { tipo: 'torre', x: -2.5, z: -7.5, escala: 0.8 },
  ],
  // Camino seguro (prompt 16b: cada golpe con una ventana de al menos el 15 %)
  rutaPrueba: [
    // Por el lado del ariete (el tronco solo barre el centro del pasillo), cuando se aleja, hasta la
    // paja de la esquina SE
    { objetivo: { x: 2.5, z: 0.3 }, velocidad: 5.5, momento: { periodo: 4, desde: 0, hasta: 0.8 } },
    // Al norte por encima de la trampilla cerrada (cerrada de 0 a 2,8 s de cada 5) hasta la paja NE
    { angulo: 0, velocidad: 8, momento: { periodo: 5, desde: 0, hasta: 1.5 } },
    { objetivo: { x: 0, z: -3.7 }, velocidad: 7.5 }, // pasillo norte por el lado sur, curva NO y rampa abajo
    { objetivo: 'hoyo' },
  ],
  // Atajo: recto al pajar (±2°), cruzar los tablones y caer a la curva NO, que la manda a los arreos
  rutaAtajo: [
    { angulo: 0, velocidad: 8, salto: { nombre: 'Pajar', zona: { x0: 0, x1: 1, z0: -6, z1: -6, nivel: N0 } } },
    { objetivo: 'hoyo' },
  ],
  // De la bandera a la salida por el camino principal
  camara: [
    { x: 1, z: -6, nivel: N0 },
    { x: 0, z: -5, nivel: N1 },
    { x: 0, z: -4, nivel: N1 },
    { x: 2, z: -4, nivel: N1 },
    { x: 3, z: -4, nivel: N1 },
    { x: 3, z: -2, nivel: N1 },
    { x: 3, z: 0, nivel: N1 },
    { x: 1, z: 0, nivel: N1 },
    { x: 0, z: 0, nivel: N1 },
  ],
};
