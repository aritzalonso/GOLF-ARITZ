// Hoyo 2: "El molino del prado". Par 4. El primer hoyo con obstáculos.
//
// Vista desde arriba (el norte, -Z, queda arriba). Entre paréntesis, (x, z):
//
//   z=-8:                                  [hoyo n2](3,-8) [suelo n2](4,-8)
//   z=-7:                                  [suelo n2](3,-7) [suelo n2](4,-7)  ← green alto
//   z=-6:                                                   ( ASCENSOR )      sube 1 m
//   z=-5:                                                   [PUERTA](4,-5)    borde abierto
//   z=-4:                                                   [PÉNDULO](4,-4)
//   z=-3:  [curva](0,-3) [suelo](1,-3) [MOLINO](2,-3) [suelo](3,-3) [curva](4,-3)
//   z=-2:  [BARRA](0,-2)
//   z=-1:  [suelo](0,-1)
//   z= 0:  [salida](0,0)
//
// 1. Pasa la barra giratoria (o espera a que se aparte) hasta la primera curva.
// 2. Cruza el túnel del molino entre las aspas.
// 3. Esquiva el péndulo, espera a que baje la puerta y súbete al ascensor cuando esté abajo:
//    si llegas al borde y no está, caes al vacío y vuelves a tu último golpe.
// 4. Arriba, en el green, mete el putt.

export default {
  id: 'hole02',
  nombre: 'El molino del prado',
  par: 4,
  tema: 'pradera',
  piezas: [
    { tipo: 'salida', x: 0, z: 0, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 0, z: -1, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 0, z: -2, rot: 0, nivel: 0 }, // barra
    { tipo: 'curva', x: 0, z: -3, rot: 0, nivel: 0 }, // conecta S y E
    { tipo: 'suelo', x: 1, z: -3, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 2, z: -3, rot: 0, nivel: 0 }, // molino
    { tipo: 'suelo', x: 3, z: -3, rot: 0, nivel: 0 },
    { tipo: 'curva', x: 4, z: -3, rot: 180, nivel: 0 }, // conecta O y N
    { tipo: 'suelo', x: 4, z: -4, rot: 0, nivel: 0 }, // péndulo
    { tipo: 'suelo', x: 4, z: -5, rot: 0, nivel: 0, abierto: ['N'] }, // puerta; al norte, el hueco
    // (4, -6): hueco del ascensor
    { tipo: 'suelo', x: 4, z: -7, rot: 0, nivel: 2, abierto: ['S'] },
    { tipo: 'suelo', x: 3, z: -7, rot: 0, nivel: 2 },
    { tipo: 'suelo', x: 4, z: -8, rot: 0, nivel: 2 },
    { tipo: 'hoyo', x: 3, z: -8, rot: 0, nivel: 2 },
  ],
  obstaculos: [
    { tipo: 'barra', x: 0, z: -2, velocidad: 0.25, largo: 1.8 },
    { tipo: 'molino', x: 2, z: -3, rot: 90, velocidad: 0.2, aspas: 4 }, // la bola lo cruza de oeste a este
    { tipo: 'pendulo', x: 4, z: -4, amplitud: 50, periodo: 2.6, cabeza: 'martillo' },
    { tipo: 'puerta', x: 4, z: -5, tiempoAbierta: 2.5, tiempoCerrada: 1.8, velocidad: 0.7, desfase: 1 },
    { tipo: 'plataforma', x: 4, z: -6, destino: { x: 0, z: 0, nivel: 2 }, duracion: 2.5, pausa: 2.5, barandas: ['E', 'O'] },
  ],
};
