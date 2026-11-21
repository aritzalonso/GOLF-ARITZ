// Valle de los Molinos, hoyo 2: "Las colinas". Par 4. Una montaña rusa de lomas: de la colina de la
// salida al valle y del valle a la colina del verde.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…4; n = nivel (0,5 m):
//
//   z=-7  [verde n3][HOYO n3 ]                                        ← colina B
//   z=-6  [verde n3][verde n3][rampa ↑ n2→n3][rampa ↑ n1→n2][curva-p n1]
//   z=-5      ·         ·          ·              ·          [  n1   ]
//   z=-4      ·     (el valle)     ·              ·          [joroba n1]
//   z=-3      ·         ·          ·              ·          [bajada n2→n1]
//   z=-2  [SALTO ↑ n4]  ·          ·              ·          [bajada n3→n2]
//   z=-1  [SALIDA n4][ n4 ][joroba n4][bajada n4→n3][curva-p n3]  ← colina A, la loma
//
// Camino seguro (par 4):
//   1. por la loma (con su joroba), la curva y la bajada larga hasta el fondo del valle;
//   2. ... (ver la ruta)
// Atajo: desde la salida, la rampa de salto al norte vuela por encima del valle (6 m de vacío) hasta
// el verde de la colina B. Corto, al valle; largo, por el borde norte del verde, que no tiene pared.

const N0 = 0;
const N1 = 1;
const N2 = 2;
const N3 = 3;
const N4 = 4;

export default {
  id: 'valle2',
  nombre: 'Las colinas',
  par: 4,
  tema: 'valle',
  terreno: { colinas: 1.8 },
  piezas: [
    // Colina A: la salida y la loma, con dos jorobas
    { tipo: 'salida', x: 0, z: -1, nivel: N4 },
    { tipo: 'suelo', x: 1, z: -1, nivel: N4 },
    { tipo: 'joroba', x: 2, z: -1, nivel: N4, rot: 90 },
    { tipo: 'suelo', x: 3, z: -1, nivel: N4 },
    { tipo: 'joroba', x: 4, z: -1, nivel: N4, rot: 90, altura: 0.08 },
    { tipo: 'rampa', x: 5, z: -1, nivel: N3, rot: 270 }, // baja hacia el este
    { tipo: 'curva-peraltada', x: 6, z: -1, nivel: N3, rot: 180 }, // entra por el O y sale al N
    // La bajada larga al valle
    { tipo: 'rampa', x: 6, z: -2, nivel: N2, rot: 180 }, // baja hacia el norte
    { tipo: 'rampa', x: 6, z: -3, nivel: N1, rot: 180 },
    { tipo: 'rampa', x: 6, z: -4, nivel: N0, rot: 180 }, // y baja otra vez: la bola llega siempre al fondo
    { tipo: 'suelo', x: 6, z: -5, nivel: N0 }, // el fondo del valle: esquina con una bala de paja
    // La subida a la colina B y el verde
    { tipo: 'rampa', x: 5, z: -5, nivel: N0, rot: 270 }, // sube hacia el oeste
    { tipo: 'rampa', x: 4, z: -5, nivel: N1, rot: 270 },
    { tipo: 'joroba', x: 3, z: -5, nivel: N2, rot: 90 },
    { tipo: 'suelo', x: 2, z: -5, nivel: N2 },
    { tipo: 'suelo', x: 1, z: -5, nivel: N2 },
    { tipo: 'suelo', x: 0, z: -5, nivel: N2, material: 'arena', abierto: ['S'] }, // aquí cae el atajo (la arena lo frena)
    { tipo: 'suelo', x: 2, z: -6, nivel: N2 },
    { tipo: 'hoyo', x: 1, z: -6, nivel: N2 },
    { tipo: 'suelo', x: 0, z: -6, nivel: N2, abierto: ['N'] }, // pasarse en el atajo = caerse
    // El atajo: rampa de salto desde la colina A
    { tipo: 'rampa-salto', x: 0, z: -2, nivel: N4, inclinacion: 'fuerte' },
  ],
  obstaculos: [
    // Tope en la esquina del fondo del valle: la bajada deja la bola siempre aquí
    { tipo: 'paja', x: 6.2, z: -5.35, nivel: N0, largo: 1.2, fondo: 0.6 },
    // Y otra en el verde, antes de la arena del atajo: la subida acaba siempre junto al hoyo
    { tipo: 'paja', x: 0.5, z: -5, nivel: N2, rot: 90, largo: 1.4, fondo: 0.45 },
  ],
  // Decoración (solo se ve): trigo y vacas en el fondo del valle, molinos en las colinas de alrededor
  decoracion: [
    { tipo: 'campo', x: 3, z: -3, ancho: 5.5, largo: 3.2 },
    { tipo: 'vaca', x: 1.6, z: -2.4, rot: 40 },
    { tipo: 'vaca', x: 4.6, z: -3.9, rot: 250, color: 2 },
    { tipo: 'molino', x: -3.5, z: -3.5, escala: 1.3, rot: 110 },
    { tipo: 'molino', x: 9.5, z: -5.5, escala: 1.1, rot: 280 },
    { tipo: 'molino', x: 3, z: 3.5, escala: 0.9, rot: 10 },
    { tipo: 'valla', x: 7.7, z: -3, rot: 90, largo: 8 },
    { tipo: 'oveja', x: 8.4, z: -1.5, rot: 80 },
    { tipo: 'oveja', x: 8.8, z: -2.2, rot: 300 },
  ],
  rutaPrueba: [
    // Por la loma, la curva y la bajada: se para en el fondo del valle (la subida la devuelve)
    { angulo: 90, velocidad: 8 },
    // Del valle, al oeste, subida y joroba hasta el verde
    { angulo: 270, velocidad: 7.5 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 0, velocidad: 8, salto: { nombre: 'De colina a colina', zona: { x0: 0, x1: 1, z0: -6, z1: -5, nivel: N2 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 1, z: -6, nivel: N2 },
    { x: 3, z: -5, nivel: N2 },
    { x: 6, z: -5, nivel: N0 },
    { x: 6, z: -3, nivel: N1 },
    { x: 6, z: -1, nivel: N3 },
    { x: 3, z: -1, nivel: N4 },
    { x: 0, z: -1, nivel: N4 },
  ],
};
