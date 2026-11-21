// Las Mazmorras, hoyo 3: "El abismo de las cadenas". Par 5, el más difícil de los tres. Una sala
// grande con un pozo oscuro en el centro; se cruza en dos plataformas colgadas de cadenas que van y
// vienen. A 3 m de altura: caer al pozo es "fuera".
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); · = pozo (hueco sin fondo):
//
//   z=-5  [paja][ n5 ][ n5 ][ n5 ][HOYO n5][ n5 ]          el verde: galería norte (más baja)
//   z=-4     ·     ·     ·     ·      ·   [caída↑ n6]
//   z=-3     ·     ·     ·  [PLAT. 2 ⇄ ][  ⇄  ][rellano n6 + paja]
//   z=-2     ·     ·     ·  [PLAT. 1 ⇅ ]  ·      ·
//   z=-1     ·     ·     ·  [ (va y viene) ]
//   z= 0  [TRAMPOLÍN][tablón][tablón][SALIDA n6]               el borde sur
//          x=0     1     2     3      4        5
//
// Camino seguro (par 5): 1. a la plataforma 1 cuando está junto a la salida (momento); 2. de la
// plataforma 1 a la 2 cuando se juntan en medio del pozo (momento: la baranda norte de la 2 la para);
// 3. de la plataforma 2 al rellano este cuando ha llegado a él (momento; la paja la para); 4. la caída
// al verde (el salto); 5. putt.
// Atajo: desde la salida, justo al oeste (±3,5°) por 4 m de tablón de 0,5 m sin barandilla hasta un
// trampolín que lanza la bola por encima del pozo hasta la otra punta del verde (la paja la para): 2–3
// golpes. Torcido, al pozo.

const N5 = 5;
const N6 = 6;

const losa = { material: 'piedra' };
// Plataformas: ciclo común de 8 s. La 1 está junto a la salida de 0 a 2 s y en medio de 4 a 6 s; la
// 2, en medio de 4 a 6 s (junto a la 1) y junto al rellano este de 0 a 2 s
const plataforma = {
  tipo: 'plataforma',
  nivel: N6,
  destino: { x: 0, z: -1, nivel: 0 },
  duracion: 2,
  pausa: 2,
  material: 'arena', // frena mucho: la bola se para encima (solo cambia la física: se ve igual)
  barandas: ['E', 'O'],
  cadenas: 7,
};

export default {
  id: 'mazmorras3',
  nombre: 'El abismo de las cadenas',
  par: 5,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // El borde sur: la salida, el tablón y el trampolín del atajo
    { tipo: 'salida', x: 3, z: 0, nivel: N6, ...losa },
    { tipo: 'pasarela', x: 2, z: 0, nivel: N6, rot: 90, ancho: 0.25, material: 'madera', soportes: 'madera' },
    { tipo: 'pasarela', x: 1, z: 0, nivel: N6, rot: 90, ancho: 0.25, material: 'madera', soportes: 'madera' },
    { tipo: 'suelo', x: 0, z: 0, nivel: N6, ...losa },
    // El pozo: casillas sin suelo bajo las plataformas (la 1 va de norte a sur y la 2, de oeste a este)
    ...[-1, -2, -3].map((z) => ({ tipo: 'hueco', x: 3, z, nivel: N6, estiloPared: 'piedra' })),
    { tipo: 'hueco', x: 4, z: -3, nivel: N6, estiloPared: 'piedra' },
    // El rellano este (paja), la caída y el verde: una galería larga de oeste a este
    { tipo: 'suelo', x: 5, z: -3, nivel: N6, ...losa },
    { tipo: 'caida', x: 5, z: -4, nivel: N6, ...losa }, // cae al norte
    ...[0, 1, 2, 3].map((x) => ({ tipo: 'suelo', x, z: -5, nivel: N5, ...losa })),
    { tipo: 'hoyo', x: 4, z: -5, nivel: N5, ...losa },
    { tipo: 'suelo', x: 5, z: -5, nivel: N5, ...losa },
  ],
  obstaculos: [
    // La 1: de z = −1 (junto a la salida) a z = −2 (en medio del pozo). Barandas a los lados
    { ...plataforma, x: 3, z: -1 },
    // La 2: de x = 3 (en medio, junto a la 1) a x = 4 (junto al rellano este). Baranda al norte: la
    // bola que llega desde la 1 choca con ella y se queda encima
    { ...plataforma, x: 3, z: -3, destino: { x: 1, z: 0, nivel: 0 }, barandas: ['N'], desfase: 4 },
    { tipo: 'paja', x: 5.4, z: -3, nivel: N6, rot: 90, largo: 1.7, fondo: 0.4 },
    // Donde aterriza el atajo, contra la pared norte del verde: para la bola que llega volando
    { tipo: 'paja', x: 0.2, z: -5.4, nivel: N5, largo: 1.7, fondo: 0.4, alto: 0.9 },
    { tipo: 'trampolin', x: 0, z: 0, nivel: N6, direccion: 'fija', angulo: 45, fuerza: 10.75, ancho: 0.8, largo: 0.8 },
  ],
  decoracion: [
    { tipo: 'antorcha', x: 3.65, z: 0.4, nivel: N6 },
    { tipo: 'antorcha', x: 3.65, z: -5.4, nivel: N6 },
    { tipo: 'antorcha', x: -0.65, z: -4.6, nivel: N5 },
    { tipo: 'antorcha', x: -0.65, z: 0.4, nivel: N6 },
    { tipo: 'cadena', x: 1.5, z: -2, y: 0, alto: 9 },
    { tipo: 'cadena', x: 0.5, z: -3, y: 1, alto: 8 },
    { tipo: 'cadena', x: 2.2, z: -3.6, y: 0.5, alto: 9 },
    { tipo: 'reja', x: 1.5, z: -5.65, nivel: N5 },
    { tipo: 'reja', x: 2, z: 2.4, rot: 180 }, // en el suelo de la mazmorra (lejos: no tapa la cámara)
    { tipo: 'barril', x: 3.6, z: -4.6, nivel: N6 },
  ],
  // Camino seguro (cada golpe ≥ 15 %, prueba J). Plataformas: ciclo de 8 s
  rutaPrueba: [
    { angulo: 0, velocidad: 3.25, momento: { periodo: 8, desde: 0, hasta: 0.5 } }, // a la plataforma 1
    { angulo: 0, velocidad: 6, momento: { periodo: 8, desde: 4, hasta: 4.5 } }, // de la 1 a la 2
    { angulo: 90, velocidad: 6.5, momento: { periodo: 8, desde: 0, hasta: 0.5 } }, // de la 2 al rellano
    { angulo: 0, velocidad: 4, salto: { nombre: 'Caída al verde', zona: { x0: 0, x1: 5, z0: -5, z1: -5, nivel: N5 } } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: justo al oeste por el tablón hasta el trampolín, que la lanza al otro lado del pozo
  rutaAtajo: [
    { angulo: 270, velocidad: 6 },
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 4, z: -5, nivel: N5 },
    { x: 5, z: -5, nivel: N5 },
    { x: 5, z: -3, nivel: N6 },
    { x: 4, z: -3, nivel: N6 },
    { x: 3, z: -3, nivel: N6 },
    { x: 3, z: -1, nivel: N6 },
    { x: 3, z: 0, nivel: N6 },
  ],
};
