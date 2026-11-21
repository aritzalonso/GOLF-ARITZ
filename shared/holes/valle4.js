// Valle de los Molinos, hoyo 4: "El granero". Par 4. Dentro de un granero sin tejado: la planta baja
// con cintas de grano, rampas al altillo y un pasillo con trampillas, y el verde al fondo.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…3; n = nivel (0,5 m):
//
//   z=-7  [verde n0][verde n0][verde n0][HOYO n0 ]       ← el verde, al fondo del granero
//   z=-6  [verde n0][verde n0][verde n0]    ·
//   z=-5  [bajada n1→n0]  ·       ·    [SALTO ↑ n3]       ← atajo, en línea con el hoyo
//   z=-4  [bajada n2→n1]  ·       ·    [rampa ↑ n2→n3]
//   z=-3  [curva n2 ][TRAMPILLA][TRAMPILLA][esquina del altillo n2]   ← el altillo, de este a oeste
//   z=-2      ·          ·        ·    [rampa ↑ n1→n2]
//   z=-1      ·          ·        ·    [rampa ↑ n0→n1]
//   z= 0  [SALIDA n0][CINTA →][CINTA →][esquina n0, paja]  ← la planta baja
//
// Camino seguro (par 4):
//   1. de la salida a las cintas de grano, que llevan la bola hasta la paja de la esquina;
//   2. rampas arriba hasta el altillo (lo que va fuerte sube la rampa del fondo y vuelve);
//   3. al oeste por el pasillo de las trampillas (se abren en ola: hay que esperar a que se cierren),
//      la curva y las dos bajadas al verde;
//   4. putt.
// Atajo: desde la esquina del altillo, al norte y fuerte: la rampa y la rampa de salto vuelan por
// encima del hueco en línea con el hoyo: bien dado, emboca (3). Corto, al hueco; largo, se pasa.

const N0 = 0;
const N1 = 1;
const N2 = 2;
const N3 = 3;
const HUECO = { tipo: 'hueco', nivel: N2 }; // bajo las trampillas, el vacío (caer = volver)
const TRAMPILLA = { tipo: 'trampilla', nivel: N2, rot: 90, periodo: 6, abierta: 1.2, duracion: 0.4 };

export default {
  id: 'valle4',
  nombre: 'El granero',
  par: 4,
  tema: 'valle',
  piezas: [
    // Planta baja: salida, cintas y la esquina de la paja (suelo de tablones)
    { tipo: 'salida', x: 0, z: 0, nivel: N0 },
    { tipo: 'suelo', x: 1, z: 0, nivel: N0, aspecto: 'tablones' },
    { tipo: 'suelo', x: 2, z: 0, nivel: N0, aspecto: 'tablones' },
    { tipo: 'suelo', x: 3, z: 0, nivel: N0, aspecto: 'tablones' },
    // Rampas al altillo
    { tipo: 'rampa', x: 3, z: -1, nivel: N0, material: 'madera' },
    { tipo: 'rampa', x: 3, z: -2, nivel: N1, material: 'madera' },
    // El altillo: esquina, pasillo con trampillas, curva y caída
    { tipo: 'suelo', x: 3, z: -3, nivel: N2, material: 'madera' },
    { ...HUECO, x: 2, z: -3 },
    { ...HUECO, x: 1, z: -3 },
    { tipo: 'curva', x: 0, z: -3, nivel: N2, rot: 270, material: 'madera' }, // entra por el E y sale al N
    { tipo: 'rampa', x: 0, z: -4, nivel: N1, rot: 180, material: 'madera' }, // baja hacia el norte
    { tipo: 'rampa', x: 0, z: -5, nivel: N0, rot: 180, material: 'madera' },
    // El atajo: rampa (lo flojo vuelve al altillo) y rampa de salto
    { tipo: 'rampa', x: 3, z: -4, nivel: N2, material: 'madera' },
    { tipo: 'rampa-salto', x: 3, z: -5, nivel: N3, inclinacion: 'media', material: 'madera' },
    // El verde, al fondo, al pie de la bajada
    { tipo: 'suelo', x: 0, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 1, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 2, z: -6, nivel: N0 },
    { tipo: 'suelo', x: 0, z: -7, nivel: N0 },
    { tipo: 'suelo', x: 1, z: -7, nivel: N0 },
    { tipo: 'suelo', x: 2, z: -7, nivel: N0 },
    { tipo: 'hoyo', x: 3, z: -7, nivel: N0, abierto: ['S'] }, // por el sur llega el salto
  ],
  obstaculos: [
    { tipo: 'cinta', x: 1.5, z: 0, nivel: N0, rot: 90, aspecto: 'grano', velocidadCinta: 2.5, arrastre: 5, ancho: 1.8, largo: 3.9 },
    // Tope de la planta baja: la paja de la esquina (las cintas llevan la bola hasta ella)
    { tipo: 'paja', x: 3.225, z: 0, nivel: N0, rot: 90, largo: 1.8, fondo: 0.45 }, // la bola acaba en la línea del hoyo
    // Trampillas en ola (la segunda, un poco después: lo que tarda la bola de una a otra)
    { ...TRAMPILLA, x: 2, z: -3 },
    { ...TRAMPILLA, x: 1, z: -3, desfase: -0.6 },
  ],
  decoracion: [
    { tipo: 'granero', x0: 0, x1: 3, z0: -7, z1: 0, nivel: N0, margen: 0.6 },
    { tipo: 'barril', x: -0.6, z: 0.6, nivel: N0 },
    { tipo: 'barril', x: 4.4, z: -6.5, nivel: N0, escala: 0.9 },
    { tipo: 'vaca', x: -2.5, z: -2, rot: 60 },
    { tipo: 'molino', x: 7, z: -4, escala: 0.8, rot: 270 },
    { tipo: 'campo', x: 6.5, z: 0, ancho: 4, largo: 5 },
    { tipo: 'camino', ancho: 1, puntos: [{ x: 0, z: 3.5 }, { x: 0, z: 1.6 }] },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 4 }, // a las cintas: acaba siempre en la paja de la esquina
    { angulo: 0, velocidad: 7 }, // rampas arriba, hasta el altillo
    // Por el pasillo cuando las trampillas están cerradas, la curva y la bajada al verde
    { objetivo: { x: 0, z: -3 }, velocidad: 7, momento: { periodo: 6, desde: 0, hasta: 2.5 } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: desde la esquina del altillo, al norte: rampa y rampa de salto en línea con el hoyo
  rutaAtajo: [
    { angulo: 90, velocidad: 4 },
    { angulo: 0, velocidad: 7 },
    { angulo: 0, velocidad: 7.25, salto: { nombre: 'Salto del altillo', zona: { x0: 3, x1: 3, z0: -7, z1: -7, nivel: N0 } } },
  ],
  camara: [
    { x: 3, z: -7, nivel: N0 },
    { x: 0, z: -6, nivel: N0 },
    { x: 0, z: -4, nivel: N2 },
    { x: 2, z: -3, nivel: N2 },
    { x: 3, z: -2, nivel: N1 },
    { x: 3, z: 0, nivel: N0 },
    { x: 0, z: 0, nivel: N0 },
  ],
};
