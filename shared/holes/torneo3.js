// El Torneo, hoyo 3: "Las gradas". Par 5, el más difícil del recorrido. Se sube a las gradas de madera: un tablado
// que sube 2 m, un trampolín que lanza la bola a la grada alta y otro tablado que cruza el vacío hasta el palco real,
// donde está el hoyo.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…10; n = nivel (0,5 m):
//
//   z=-8                                                  [ paja ][ n8 ]
//   z=-7                                                  [ HOYO n8 ]   el palco real (n8)
//   z=-6                                                  [ n8 ]
//   z=-5                                                  [ n8 ]
//   z=-4                                                  [ n8 ]
//   z=-3                                                  [ ≈ ] ← tablado 2 cruza el vacío (n8, ciclo de 10 s)
//   z=-2                                                  [ ≈ ]
//   z=-1                                                  [ n8 ]  grada alta (aterrizaje del trampolín)
//   z= 0  [SALIDA n0][ n0 ][ n0 ][TABLADO 1][ n4 ][ n4 ][TRAMPOLÍN →]  ·  ·  [ P2 n8 ]
//   z= 1  [CATAPULTA]                      sube n0 → n4 (ciclo de 10 s)
//
// Camino seguro (par 5; ciclo común de 10 s):
//   1. de la salida al tablado 1 cuando está abajo (momento): sube 2 m;
//   2. desde lo alto, al este por la grada baja, hasta el trampolín (vector fijo): vuela hasta la grada alta;
//   3. desde la grada alta, al norte: al tablado 2 cuando está en este lado (momento): cruza el vacío;
//   4. desde el tablado, al norte por el palco, hasta cerca del hoyo; 5. putt.
// Atajo: la catapulta, al sur de la salida: la bola entra por su boca y sale lanzada por encima de las gradas, al
// palco, junto al hoyo (hoyo en 3). Hay que entrar por la boca (puntería fina).

const N0 = 0;
const N4 = 4;
const N8 = 8;
const MAD = { material: 'madera', aspecto: 'tablones', soportes: 'madera' };
const SUELO = { aspecto: 'tierra', soportes: 'madera' };

export default {
  id: 'torneo3',
  nombre: 'Las gradas',
  par: 5,
  tema: 'torneo',
  terreno: { colinas: 1.2 },
  estiloPared: 'madera',
  piezas: [
    // Fila de la salida (n0) y el pozo del tablado 1
    { tipo: 'salida', x: 0, z: 0, nivel: N0, ...SUELO },
    { tipo: 'suelo', x: 1, z: 0, nivel: N0, ...SUELO },
    { tipo: 'suelo', x: 2, z: 0, nivel: N0, ...SUELO },
    { tipo: 'hueco', x: 3, z: 0, nivel: N0, abierto: ['E'] },
    // La grada baja (n4) y el trampolín
    { tipo: 'suelo', x: 4, z: 0, nivel: N4, abierto: ['O'], ...MAD },
    { tipo: 'suelo', x: 5, z: 0, nivel: N4, ...MAD },
    { tipo: 'suelo', x: 6, z: 0, nivel: N4, ...MAD },
    // La grada alta (n8): aterrizaje del trampolín y camino al tablado 2
    { tipo: 'suelo', x: 9, z: 0, nivel: N8, ...MAD },
    { tipo: 'suelo', x: 9, z: -1, nivel: N8, ...MAD },
    { tipo: 'hueco', x: 9, z: -2, nivel: N8 },
    { tipo: 'hueco', x: 9, z: -3, nivel: N8 },
    // El palco real (n8)
    ...[-4, -5, -6, -7, -8, -9].map((z) => ({ tipo: 'suelo', x: 9, z, nivel: N8, ...MAD })),
    { tipo: 'hoyo', x: 9, z: -10, nivel: N8, ...MAD },
    { tipo: 'suelo', x: 9, z: -11, nivel: N8, ...MAD },
    // El ala oeste del palco: donde cae la bola de la catapulta
    ...[-4, -5, -6, -7, -8].map((z) => ({ tipo: 'suelo', x: 8, z, nivel: N8, material: 'arena', soportes: 'madera' })),
    // El atajo: la catapulta, al sur de la salida
    { tipo: 'suelo', x: 0, z: 1, nivel: N0, ...SUELO },
    { tipo: 'suelo', x: 0, z: 2, nivel: N0, ...SUELO },
    { tipo: 'suelo', x: 0, z: 3, nivel: N0, ...SUELO },
  ],
  obstaculos: [
    // Tablado 1: sube de n0 a n4 (2 m) en 2 s y espera 3 s arriba y abajo
    { tipo: 'plataforma', x: 3, z: 0, nivel: N0, destino: { x: 0, z: 0, nivel: 4 }, duracion: 2.3, pausa: 2.7, material: 'arena', barandas: ['N', 'S'] },
    // El trampolín: lanza siempre hacia el este y arriba, a la grada alta
    { tipo: 'trampolin', x: 6, z: 0, nivel: N4, rot: 90, direccion: 'fija', angulo: 45, fuerza: 11, ancho: 0.8, largo: 0.8 },
    // Tablado 2: de la grada alta al palco, sobre el vacío (2 casillas, ciclo de 10 s)
    { tipo: 'plataforma', x: 9, z: -2, nivel: N8, destino: { x: 0, z: -1, nivel: 0 }, duracion: 2.3, pausa: 2.7, material: 'arena', barandas: ['E', 'O'] },
    // La catapulta del atajo (boca al norte, hacia la salida)
    { tipo: 'canon', aspecto: 'catapulta', x: 0, z: 3, nivel: N0, rot: 180, angulo: -136, inclinacion: 52, fuerza: 18, boca: 0.5, ancho: 1.5 },
    // Topes de paja
    { tipo: 'paja', x: 6.39, z: 0, nivel: N4, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
    { tipo: 'paja', x: 9.39, z: 0, nivel: N8, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9 },
    ...[-5, -6, -7].map((z) => ({ tipo: 'paja', x: 9.39, z, nivel: N8, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' })),
    // La barandilla entre el ala de arena y el palco: lo que cae de la catapulta tiene que rodearla (no hay hoyo directo)
    ...[-7, -8, -9].map((z) => ({ tipo: 'paja', x: 8.5, z, nivel: N8, rot: 90, largo: 1.8, fondo: 0.3, aspecto: 'valla' })),
    { tipo: 'paja', x: 9, z: -11.39, nivel: N8, largo: 1.8, fondo: 0.45, aspecto: 'valla' },
  ],
  decoracion: [
    // Las gradas del palco real, a los dos lados, con público (celebra cuando alguien emboca)
    { tipo: 'gradas', x: 11.3, z: -6, rot: 270, y: 3.6, escala: 1.3 },
    { tipo: 'gradas', x: 6.7, z: -6, rot: 90, y: 3.6, escala: 1.3 },
    // Las gradas del campo, junto a la salida y al tablado 1
    { tipo: 'gradas', x: 2, z: -1.9, rot: 0, y: 0.1, escala: 1.1 },
    { tipo: 'gradas', x: 5, z: 2.1, rot: 180, y: 0.1, escala: 1 },
    // Estandartes del palco, banderines y escudos
    { tipo: 'estandarte', x: 7.7, z: -3.6, y: 4, color: 0, escala: 1.2 },
    { tipo: 'estandarte', x: 10.3, z: -3.6, y: 4, color: 1, escala: 1.2 },
    { tipo: 'estandarte', x: 7.7, z: -8.4, y: 4, color: 2, escala: 1.2 },
    { tipo: 'estandarte', x: 10.3, z: -8.4, y: 4, color: 3, escala: 1.2 },
    { tipo: 'banderin', x: 1.5, z: 0.9, y: 0.1, rot: 0 },
    { tipo: 'banderin', x: 6, z: 0.9, y: 2, rot: 0 },
    { tipo: 'escudo', x: 4.5, z: -0.9, y: 2, rot: 0, color: 0 },
    { tipo: 'escudo', x: 5.5, z: -0.9, y: 2, rot: 0, color: 1 },
    { tipo: 'lanza', x: 1.2, z: -0.9, y: 0.1 },
    { tipo: 'lanza', x: 1.5, z: -0.95, y: 0.1 },
    { tipo: 'tienda', x: -1.4, z: 1.2, rot: 20, color: 2, escala: 1.1 },
    { tipo: 'tienda', x: -1.4, z: -1.9, rot: -10, color: 0 },
    { tipo: 'barril', x: 2.8, z: 1.4, y: 0.1 },
    { tipo: 'puesto', x: 1.4, z: 2.1, rot: 180, color: 1, y: 0.1 },
    { tipo: 'torre', x: 5, z: -11, escala: 2.4 },
    { tipo: 'torre', x: -3, z: -6, escala: 2.1 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 5, momento: { periodo: 10, desde: 0.2, hasta: 1.6 } },
    { angulo: 90, velocidad: 8, momento: { periodo: 10, desde: 5.3, hasta: 7.5 } },
    { angulo: 0, velocidad: 4, momento: { periodo: 10, desde: 9, hasta: 11.5 } },
    { angulo: 0, velocidad: 6, momento: { periodo: 10, desde: 5.3, hasta: 7.5 } },
    { objetivo: 'hoyo', velocidad: 5.5 },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 5 },
    { objetivo: { x: 9.2, z: -5.6 }, velocidad: 5 },
    { objetivo: 'hoyo', velocidad: 6 },
  ],
  camara: [
    { x: 9, z: -10, nivel: N8 },
    { x: 9, z: -5, nivel: N8 },
    { x: 9, z: -1, nivel: N8 },
    { x: 6, z: 0, nivel: N4 },
    { x: 3, z: 0, nivel: N4 },
    { x: 0, z: 0, nivel: N0 },
  ],
};
