// El Torneo, hoyo 2: "El campo de justas". Par 4. Una pista larga con dos carriles separados por una barrera
// central (un pasillo vacío entre dos muros): lanzas giratorias en el carril norte y arietes en el sur. Solo se
// cambia de carril por la puerta del extremo este (rastrillo que abre y cierra).
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…8; n = nivel (0,5 m):
//
//   z=0  [SALIDA n3][ n3 ][LANZA][ n3 ][LANZA][ n3 ][LANZA][ n3 ][ PA n3 ]     carril norte →
//   z=1  [⤴ salto  ]  ░░░░░░░░░░░░ barrera central ░░░░░░░░░░░░    [rampa ↓ n3→n2]
//   z=2                                                            [RASTRILLO n2]
//   z=3  [ n2 ][HOYO n2][ n2 ][ARIETE][ n2 ][ARIETE][ n2 ][ n2 ][curva ┘ n2]   carril sur ←
//
// Camino seguro (par 4):
//   1. por el carril norte, pasando las lanzas (momento), hasta la cámara PA (paja al fondo);
//   2. al sur: rampa abajo, rastrillo (momento) y la curva gira la bola al oeste: carril sur, hasta el primer ariete;
//   3. pasando los arietes (momento) hasta cerca del hoyo; 4. putt.
// Atajo: desde la salida, al sur y suave por la rampa de salto: salta la barrera central y cae en el carril sur,
// al oeste del hoyo (2 golpes). Corto, cae al pasillo ("¡Fuera!"); largo, choca con la valla del fondo.

const N2 = 2;
const N3 = 3;
const TIERRA = { aspecto: 'tierra', soportes: 'roca' };
// Ciclo común de 10 s: lanzas (1 vuelta en 10 s), arietes (periodo 5 s) y rastrillo (5,35 + 3,5 + 2 × 0,575)
const RASTRILLO = { tipo: 'puerta', aspecto: 'rastrillo', tiempoAbierta: 4.2, tiempoCerrada: 4.65, velocidad: 0.8 }; // 23b: más cerrado
const LANZA = { tipo: 'barra', aspecto: 'lanza', velocidad: 0.1, largo: 1.8 };

export default {
  id: 'torneo2',
  nombre: 'El campo de justas',
  par: 4,
  tema: 'torneo',
  terreno: { colinas: 1 },
  estiloPared: 'madera',
  piezas: [
    // Carril norte (n3)
    { tipo: 'salida', x: 0, z: 0, nivel: N3, ...TIERRA },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N3, ...TIERRA })),
    // El atajo: rampa de salto al sur de la salida, sobre la barrera
    { tipo: 'rampa-salto', x: 0, z: 1, nivel: N3, rot: 180, inclinacion: 'media', abierto: ['N'], ...TIERRA },
    // La puerta del extremo este: rampa abajo y rastrillo
    { tipo: 'rampa', x: 9, z: 1, nivel: N2, rot: 0, ...TIERRA },
    { tipo: 'suelo', x: 9, z: 2, nivel: N2, ...TIERRA },
    // Carril sur (n2), hacia el oeste
    { tipo: 'curva', x: 9, z: 3, nivel: N2, rot: 180, ...TIERRA },
    ...[8, 7, 6, 5, 4, 3, 2].map((x) => ({ tipo: 'suelo', x, z: 3, nivel: N2, ...TIERRA })),
    { tipo: 'hoyo', x: 1, z: 3, nivel: N2, ...TIERRA },
    { tipo: 'suelo', x: 0, z: 3, nivel: N2, ...TIERRA },
  ],
  obstaculos: [
    // Lanzas giratorias en ola (cada una, retrasada lo que tarda la bola en llegar)
    { ...LANZA, x: 2, z: -0.45, nivel: N3, sentido: 1, desfase: 0 },
    { ...LANZA, x: 4, z: -0.45, nivel: N3, sentido: 1, desfase: -0.6 },
    { ...LANZA, x: 6, z: -0.45, nivel: N3, sentido: 1, desfase: -1.2 },
    { ...RASTRILLO, x: 9, z: 2, nivel: N2, rot: 0, desfase: -1.5 },
    // Arietes del carril sur (periodo 5 s)
    { tipo: 'ariete', x: 4.2, z: 3, nivel: N2, rot: 90, periodo: 5, amplitud: 55, desfase: 0 },
    { tipo: 'ariete', x: 2.4, z: 3, nivel: N2, rot: 90, periodo: 5, amplitud: 55, desfase: 1.2 },
    // Topes de paja y vallas de justas
    { tipo: 'paja', x: 9.39, z: 0, nivel: N3, rot: 90, largo: 1.8, fondo: 0.45, aspecto: 'valla' },
    // La valla del aterrizaje del atajo: lo que cae corto choca con ella y se va al pasillo
    { tipo: 'paja', x: 0, z: 2.78, nivel: N2, largo: 1.8, fondo: 0.6, aspecto: 'valla' },
    { tipo: 'paja', x: -0.39, z: 3, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
  ],
  decoracion: [
    // Las gradas del lado norte, con público (celebra cuando alguien emboca), y banderines sobre la pista
    { tipo: 'gradas', x: 2.2, z: -1.6, rot: 0, y: 0.9, escala: 1.15 },
    { tipo: 'gradas', x: 5.8, z: -1.6, rot: 0, y: 0.9, escala: 1.15 },
    { tipo: 'banderin', x: 4, z: -1.0, y: 1.5 },
    { tipo: 'banderin', x: 7, z: -1.0, y: 1.5 },
    { tipo: 'estandarte', x: -0.8, z: -0.7, y: 1.5, color: 0 },
    { tipo: 'estandarte', x: 8.7, z: -0.7, y: 1.5, color: 1 },
    // Tiendas, puestos y armas al sur
    { tipo: 'tienda', x: 1.5, z: 4.6, rot: 5, color: 0, escala: 1.2 },
    { tipo: 'tienda', x: 4.5, z: 4.7, rot: -10, color: 1 },
    { tipo: 'tienda', x: 7.2, z: 4.8, rot: 8, color: 2, escala: 1.1 },
    { tipo: 'puesto', x: 9.5, z: 3, rot: 270, color: 3, y: 0.3 },
    { tipo: 'barril', x: 9.4, z: 1.2, y: 0.3 },
    { tipo: 'escudo', x: 0, z: 4.3, rot: 0, color: 1, y: 0.3 },
    { tipo: 'escudo', x: 2.3, z: 4.1, rot: 0, color: 0, y: 0.3 },
    { tipo: 'lanza', x: 3.2, z: 4.1, y: 0.3 },
    { tipo: 'lanza', x: 3.5, z: 4.15, y: 0.3 },
    { tipo: 'lanza', x: 6, z: 4.1, y: 0.3 },
    { tipo: 'estandarte', x: -1, z: 3.5, y: 0.3, color: 2 },
    // El castillo, al fondo
    { tipo: 'torre', x: -3, z: -3.5, escala: 2.2 },
    { tipo: 'torre', x: 11, z: -2, escala: 2.0 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 9.5, momento: { periodo: 10, desde: 3.2, hasta: 5.2 } },
    { angulo: 180, velocidad: 8, momento: { periodo: 10, desde: 1.4, hasta: 3.4 } },
    { angulo: 270, velocidad: 6.5 },
    { objetivo: 'hoyo', velocidad: 2.5 },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 7.5, salto: { nombre: 'El salto de la barrera', zona: { x0: 0, x1: 0, z0: 3, z1: 3, nivel: N2 } } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 1, z: 3, nivel: N2 },
    { x: 9, z: 3, nivel: N2 },
    { x: 9, z: 1, nivel: N2 },
    { x: 9, z: 0, nivel: N3 },
    { x: 4, z: 0, nivel: N3 },
    { x: 0, z: 0, nivel: N3 },
  ],
};
