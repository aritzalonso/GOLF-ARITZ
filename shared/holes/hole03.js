// Hoyo 3: "La isla del cañón". Par 4. Obstáculos que actúan sobre la bola y agua.
//
// Vista desde arriba (el norte, -Z, queda arriba). Entre paréntesis, (x, z):
//
//   z=-9:  [hoyo](1,-9)   [suelo](2,-9)     ← isla del green, con tres setas
//   z=-8:  [suelo](1,-8)  [suelo](2,-8)
//   z=-7:  [agua](1,-7)   [agua](2,-7)      ← lago (con valor, se puede cruzar rebotando)
//   z=-6:  [curva](0,-6)  [CINTA →](1,-6)  [CAÑÓN](2,-6)   dispara al norte, a la isla
//   z=-5:  [suelo](0,-5)                    ← aterrizaje del trampolín
//   z=-4:  [agua](0,-4)
//   z=-3:  [agua](0,-3)                     ← lago del trampolín
//   z=-2:  [TRAMPOLÍN](0,-2)                (lanza siempre hacia el norte)
//   z=-1:  [ACELERADOR](0,-1)
//   z= 0:  [salida](0,0)
//
// 1. Golpe de salida: el acelerador te lleva al trampolín, que salta el lago.
// 2. Desde el aterrizaje, por la curva hasta la cinta, que te mete en el cañón… o, si te atreves,
//    un golpe fuerte y rasante desde la cinta cruza el lago rebotando.
// 3-4. El cañón te deja en la isla: mete el putt entre las setas (¡cuidado, rebotan!).

export default {
  id: 'hole03',
  nombre: 'La isla del cañón',
  par: 4,
  tema: 'pradera',
  piezas: [
    { tipo: 'salida', x: 0, z: 0 },
    { tipo: 'suelo', x: 0, z: -1 }, // acelerador
    { tipo: 'suelo', x: 0, z: -2 }, // trampolín
    { tipo: 'agua', x: 0, z: -3 },
    { tipo: 'agua', x: 0, z: -4 },
    { tipo: 'suelo', x: 0, z: -5, material: 'arena' }, // aterrizaje: la arena frena la bola
    { tipo: 'curva', x: 0, z: -6, rot: 0 }, // conecta S y E
    { tipo: 'suelo', x: 1, z: -6 }, // cinta
    { tipo: 'suelo', x: 2, z: -6 }, // cañón
    { tipo: 'agua', x: 1, z: -7 },
    { tipo: 'agua', x: 2, z: -7 },
    { tipo: 'suelo', x: 1, z: -8 },
    { tipo: 'suelo', x: 2, z: -8 },
    { tipo: 'hoyo', x: 1, z: -9 },
    { tipo: 'suelo', x: 2, z: -9 },
  ],
  obstaculos: [
    { tipo: 'acelerador', x: 0, z: -1, velocidad: 5 },
    { tipo: 'trampolin', x: 0, z: -2, angulo: 40, fuerza: 8.6, direccion: 'fija', ancho: 1.4, largo: 1.2 },
    { tipo: 'cinta', x: 1, z: -6, rot: 90, velocidadCinta: 2.2, ancho: 1.9, largo: 1.9 }, // empuja al este
    // Con rot 90 su norte local es el este: la boca (al sur local) mira al oeste, hacia la cinta,
    // y está justo en el borde de la casilla (x = 1.75 → la boca queda en x = 1.5). Es ancha, como
    // un embudo, para que entre la bola venga por donde venga.
    // angulo −90 = hacia su oeste local = el norte del hoyo
    { tipo: 'canon', x: 1.75, z: -6, rot: 90, angulo: -90, inclinacion: 38, fuerza: 5.4, ancho: 2, boca: 1.7 },
    { tipo: 'seta', x: 0.72, z: -8.6 },
    { tipo: 'seta', x: 1.5, z: -9.35, desfase: 0 },
    { tipo: 'seta', x: 1.55, z: -8.4 },
  ],
};
