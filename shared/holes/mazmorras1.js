// Las Mazmorras, hoyo 1: "La bajada". Par 4. La entrada a las mazmorras: una escalera en zigzag que
// baja 3 m entre antorchas, a base de caídas y rampas, hasta la sala de abajo.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); · = vacío (caer es "fuera"):
//
//   z= 0        ·     [SALIDA n8][caída→ n8][caída→ n7][curva-p n6]   tramo 1 (hacia el este), bajando
//   z=-1        ·     [SALTO↑ n8]   ·        ·    [rampa↓ n6→5]     el atajo sale de la salida, al norte
//   z=-2  [curva-p n3][rampa← n4→3][ n4 ][caída← n5][curva-p n5]     tramo 2 (hacia el oeste), bajando
//   z=-3  [rampa↓ n3→2]  ·          ·        ·      ·
//   z=-4  [ n2 ][ n2 ][HOYO n2]                                    la sala de abajo
//          x=0        1       2        3        4
//
// Camino seguro (par 4): 1. tramo 1 por las dos caídas, la curva, la rampa abajo y la curva del tramo
// 2 (se queda al principio del tramo 2); 2. tramo 2 por la caída, la rampa, la curva y la rampa abajo
// a la sala (la pared norte la para); 3 y 4. putt (unos 4 m).
// Atajo (17b: más exigente que el camino seguro): desde la salida, recto al norte por la rampa de salto
// fuerte: vuela por encima del vacío, cae en el tramo 2 (en la rampa que baja al oeste) y sigue rodando
// por la curva y la rampa hasta la sala, saltándose el tramo 1. Solo con la fuerza justa (41–51 %);
// corto, al vacío; largo, se pasa del tramo 2 y cae al vacío.

const N2 = 2;
const N3 = 3;
const N4 = 4;
const N5 = 5;
const N6 = 6;
const N7 = 7;
const N8 = 8;

const losa = { material: 'piedra' };

export default {
  id: 'mazmorras1',
  nombre: 'La bajada',
  par: 4,
  tema: 'mazmorras',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // Tramo 1, hacia el este
    { tipo: 'salida', x: 1, z: 0, nivel: N8, ...losa },

    { tipo: 'caida', x: 2, z: 0, nivel: N8, rot: 90, ...losa }, // cae al este
    { tipo: 'caida', x: 3, z: 0, nivel: N7, rot: 90, ...losa },
    { tipo: 'curva-peraltada', x: 4, z: 0, nivel: N6, rot: 180, ...losa }, // entra por el O y sale al N
    { tipo: 'rampa', x: 4, z: -1, nivel: N5, rot: 180, ...losa, aspecto: 'adoquines' }, // baja hacia el norte
    // Tramo 2, hacia el oeste
    { tipo: 'curva-peraltada', x: 4, z: -2, nivel: N5, rot: 90, ...losa }, // entra por el S y sale al O
    { tipo: 'caida', x: 3, z: -2, nivel: N5, rot: 270, ...losa }, // cae al oeste
    { tipo: 'suelo', x: 2, z: -2, nivel: N4, ...losa },
    { tipo: 'rampa', x: 1, z: -2, nivel: N3, rot: 90, ...losa, aspecto: 'adoquines' }, // baja hacia el oeste
    { tipo: 'curva-peraltada', x: 0, z: -2, nivel: N3, rot: 270, ...losa }, // entra por el E y sale al N
    // Tramo 3: rampa abajo a la sala y curva hacia el hoyo
    { tipo: 'rampa', x: 0, z: -3, nivel: N2, rot: 180, ...losa, aspecto: 'adoquines' }, // baja hacia el norte
    { tipo: 'suelo', x: 0, z: -4, nivel: N2, ...losa }, // la bola que baja choca con la pared norte y se para
    { tipo: 'suelo', x: 1, z: -4, nivel: N2, ...losa },
    { tipo: 'hoyo', x: 2, z: -4, nivel: N2, ...losa },
    // El atajo: rampa de salto hacia el norte
    { tipo: 'rampa-salto', x: 1, z: -1, nivel: N8, inclinacion: 'fuerte', ...losa },
  ],
  obstaculos: [],
  // Antorchas a lo largo de la bajada (con su charco de luz), rejas de celda, cadenas que cuelgan
  // sobre el vacío desde la oscuridad y barriles en la sala de abajo
  decoracion: [
    { tipo: 'antorcha', x: 0.35, z: 0.3, nivel: N8 },
    { tipo: 'antorcha', x: 2.5, z: 0.62, nivel: N7 },
    { tipo: 'antorcha', x: 4.65, z: -0.5, nivel: N6 },
    { tipo: 'antorcha', x: 2, z: -2.62, nivel: N4 },
    { tipo: 'antorcha', x: -0.65, z: -2.5, nivel: N3 },
    { tipo: 'antorcha', x: 2.62, z: -4.4, nivel: N2 },
    { tipo: 'reja', x: 1.5, z: 2.4, rot: 180 }, // en el suelo de la mazmorra (lejos: no tapa la cámara)
    { tipo: 'reja', x: 3, z: -2.65, nivel: N5 },
    { tipo: 'reja', x: 1, z: -4.65, nivel: N2 },
    { tipo: 'cadena', x: 2.5, z: -1, y: 2, alto: 6 },
    { tipo: 'cadena', x: 3.4, z: -1.1, y: 3, alto: 5 },
    { tipo: 'cadena', x: 1.8, z: -3, y: 1.5, alto: 6 },
    { tipo: 'barril', x: -0.6, z: -4.55, nivel: N2 },
    { tipo: 'barril', x: -0.62, z: -4.1, nivel: N2, rot: 40 },
  ],
  // Camino seguro (cada golpe ≥ 15 %, prueba J). El segundo putt es el margen del par
  rutaPrueba: [
    { angulo: 90, velocidad: 6.25 }, // tramo 1: dos caídas, la curva, rampa abajo y la curva del tramo 2
    { angulo: 270, velocidad: 5.5 }, // tramo 2: caída, rampa, curva y rampa abajo a la sala
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  // Atajo: desde la salida, la rampa de salto hacia el norte, por encima de todo, a la sala de abajo
  rutaAtajo: [
    { angulo: 0, velocidad: 4.6, salto: { nombre: 'Salto del atajo', zona: { x0: 0, x1: 2, z0: -4, z1: -4, nivel: N2 } } },
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 2, z: -4, nivel: N2 },
    { x: 0, z: -4, nivel: N2 },
    { x: 0, z: -2, nivel: N3 },
    { x: 2, z: -2, nivel: N4 },
    { x: 4, z: -2, nivel: N5 },
    { x: 4, z: 0, nivel: N6 },
    { x: 2, z: 0, nivel: N8 },
    { x: 1, z: 0, nivel: N8 },
  ],
};
