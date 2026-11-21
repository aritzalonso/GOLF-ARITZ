// Valle de los Molinos, hoyo 1: "El arroyo". Par 4. El más suave del recorrido: cruzar un arroyo
// que serpentea por el prado, de puente en puente.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…6; n = nivel (0,5 m); ≈ = agua:
//
//   z=-7     ≈  [ ≈  ][verde][HOYO ]
//   z=-6  [ ≈  ][ ≈  ][verde][verde]
//   z=-5  [prado][PUENTE 2 →][verde][verde]
//   z=-4  [prado][ ≈  ][ ≈  ][ ≈  ][ ≈  ]      ← la charca
//   z=-3  [PUENTE 1 ↑][ ≈ ][ ≈  ][ ≈  ][ ≈  ]
//   z=-2  [orilla][orilla][orilla][orilla][orilla][CAÍDA ← n2][SALIDA n2]   (la colina)
//
// Camino seguro (par 4):
//   1. desde la colina, por la caída a la orilla sur, y al oeste hasta la bala de paja del final;
//   2. al norte por el puente 1 al prado, hasta la paja del fondo;
//   3. al este por el puente 2 al verde;
//   4. putt.
// Atajo: desde el final de la orilla, un golpe fuerte y rasante al nordeste que rebota en la charca
// (como una piedra) y llega al verde: 3 golpes. Flojo o torcido, al agua.
// Los puentes tienen el arroyo por debajo (`fondo: 'agua'`): si te caes, "¡Al agua!".

const N0 = 0;
const N2 = 2;
const B = { tipo: 'puente', nivel: N0, fondo: 'agua', baranda: 'cuerda' };
const W = (x, z) => ({ tipo: 'agua', x, z, nivel: N0 });

export default {
  id: 'valle1',
  nombre: 'El arroyo',
  par: 4,
  tema: 'valle',
  terreno: { colinas: 1.6 },
  piezas: [
    // La colina de la salida y la caída a la orilla
    { tipo: 'salida', x: 6, z: -2, nivel: N2 },
    { tipo: 'caida', x: 5, z: -2, nivel: N2, rot: 270 }, // cae hacia el oeste
    // Orilla sur (camino de tierra hasta el primer puente)
    ...[0, 1, 2, 3, 4].map((x) => ({ tipo: 'suelo', x, z: -2, nivel: N0 })),
    // Puente 1 (de sur a norte) y el prado del medio
    { ...B, x: 0, z: -3 },
    { tipo: 'suelo', x: 0, z: -4, nivel: N0 },
    { tipo: 'suelo', x: 0, z: -5, nivel: N0 },
    // Puente 2 (de oeste a este) y el verde
    { ...B, x: 1, z: -5, rot: 90 },
    { tipo: 'suelo', x: 2, z: -5, nivel: N0 },
    { tipo: 'suelo', x: 3, z: -5, nivel: N0 },
    { tipo: 'suelo', x: 2, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 3, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 2, z: -7, nivel: N0 },
    { tipo: 'hoyo', x: 3, z: -7, nivel: N0 },
    // El arroyo: la charca entre la orilla y el verde, y el brazo que rodea el prado
    ...[1, 2, 3, 4].flatMap((x) => [W(x, -3), W(x, -4)]),
    W(0, -6),
    W(1, -6),
    W(1, -7),
  ],
  obstaculos: [
    // Topes de paja: al final de la orilla y al fondo del prado
    { tipo: 'paja', x: -0.35, z: -2, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 0, z: -5.35, nivel: N0, largo: 1.8, fondo: 0.45 },
  ],
  // Decoración (solo se ve): molinos al fondo, vallas, ovejas, un campo y el camino de la salida
  decoracion: [
    { tipo: 'molino', x: 8, z: -6.5, escala: 1.1, rot: 250 },
    { tipo: 'molino', x: -3.5, z: -9, escala: 0.9, rot: 160 },
    { tipo: 'valla', x: 2, z: -1.2, largo: 10 },
    { tipo: 'valla', x: -0.9, z: -4.5, rot: 90, largo: 4 },
    { tipo: 'campo', x: 6.4, z: -5.2, ancho: 3.5, largo: 5 },
    { tipo: 'oveja', x: -2, z: -3, rot: 30 },
    { tipo: 'oveja', x: -2.6, z: -3.6, rot: 200 },
    { tipo: 'oveja', x: -1.8, z: -6.2, rot: 120 },
    { tipo: 'vaca', x: 5.2, z: -8, rot: 70, color: 1 },
    { tipo: 'camino', ancho: 1, puntos: [{ x: 9, z: 0.5 }, { x: 7.4, z: -0.7 }, { x: 4, z: -0.8 }, { x: 0.5, z: -0.7 }, { x: -2, z: -1.5 }] },
  ],
  rutaPrueba: [
    { angulo: 270, velocidad: 7 }, // la caída vale casi con cualquier fuerza (29-100 %): no es un salto que decida
    { angulo: 0, velocidad: 5 },
    { angulo: 90, velocidad: 5 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 270, velocidad: 7 },
    { angulo: 29, velocidad: 9, salto: { nombre: 'Rebote en la charca', zona: { x0: 2, x1: 3, z0: -7, z1: -5, nivel: N0 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 3, z: -7, nivel: N0 },
    { x: 1, z: -5, nivel: N0 },
    { x: 0, z: -4, nivel: N0 },
    { x: 0, z: -2, nivel: N0 },
    { x: 4, z: -2, nivel: N0 },
    { x: 6, z: -2, nivel: N2 },
  ],
};
