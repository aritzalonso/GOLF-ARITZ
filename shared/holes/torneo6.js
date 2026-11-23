// El Torneo, hoyo 6: "La gran final". Par 5, el último y el más difícil de todo el juego, ante el castillo y con las
// gradas llenas. Un foso con puente levadizo, el patio con un ariete, la torre de asedio (un ascensor), el adarve
// con dos hachas, una catapulta que cruza la brecha y, por fin, el palco real con su rastrillo y el hoyo.
//
// Vista desde arriba (el norte, -Z, queda arriba; todo en una fila, de oeste a este). x = 0…23; n = nivel (0,5 m):
//
//   n0   [SALIDA][ n0 ][FOSO + PUENTE][ n0 ][ n0 ][ARIETE][ n0 ][ n0 ][TORRE ↑]            patio y torre (x 0…8)
//   n8   [adarve n8 ][HACHA][ n8 ][HACHA][ n8 ][ n8 ][CATAPULTA]  ·  ·  ·  [arena][RASTRILLO][ n8 ][ n8 ][HOYO][ n8 ]
//                                                                  brecha        el palco real (x 18…23)
//   Atajo: la catapulta grande, al sur de la salida, lanza la bola por encima de todo, al ala de arena del palco.
//
// Camino seguro (par 5; ciclo común de 8 s: todos los golpes dependen de un momento):
//   1. de la salida, con el puente levadizo bajado, por el patio y el ariete, hasta el pie de la torre;
//   2. a la plataforma de la torre cuando está abajo: sube 4 m;
//   3. por el adarve, entre las dos hachas (en ola), hasta la boca de la catapulta, que cruza la brecha;
//   4. en el palco, por el rastrillo, hasta cerca del hoyo; 5. putt.
// Atajo: la catapulta grande (puntería muy fina): cruza todo el campo y cae en la arena del palco; de ahí, el
// rastrillo y el putt: 3 golpes. Si falla, cae al foso o al vacío y vuelve a la salida.

const N0 = 0;
const N8 = 8;
const LOSA = { material: 'piedra', aspecto: 'losas', soportes: 'muralla' };
const ADARVE = { material: 'piedra', aspecto: 'losas', soportes: 'muralla', estiloPared: 'almena' };
const TABLAS = { material: 'madera', aspecto: 'tablones', soportes: 'madera' };

const hole = {
  id: 'torneo6',
  nombre: 'La gran final',
  par: 5,
  tema: 'torneo',
  terreno: { colinas: 1.6 },
  estiloPared: 'piedra',
  piezas: [
    // El patio de la salida (n0) y el foso
    { tipo: 'salida', x: 0, z: 0, nivel: N0, ...LOSA },
    { tipo: 'suelo', x: 1, z: 0, nivel: N0, ...LOSA },
    { tipo: 'hueco', x: 2, z: 0, nivel: N0, fondo: 'agua' },
    ...[3, 4, 5].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N0, ...LOSA })),
    ...[6, 7].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N0, ...LOSA })),
    // El pozo de la torre de asedio
    { tipo: 'hueco', x: 8, z: 0, nivel: N0, abierto: ['E'] },
    // El adarve (n8): dos hachas, y la catapulta al final
    { tipo: 'suelo', x: 9, z: 0, nivel: N8, abierto: ['O'], ...ADARVE },
    ...[10, 11, 12, 13, 14].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N8, ...ADARVE })),
    // El palco real (n8): el ala de arena (donde cae la catapulta), el rastrillo y el hoyo
    { tipo: 'suelo', x: 18, z: 0, nivel: N8, material: 'arena', soportes: 'muralla' },
    ...[19, 20, 21, 22].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N8, ...TABLAS })),
    { tipo: 'hoyo', x: 23, z: 0, nivel: N8, ...TABLAS },
    { tipo: 'suelo', x: 24, z: 0, nivel: N8, ...TABLAS },
    // El atajo: el pasillo de la catapulta grande, al sur de la salida
    { tipo: 'suelo', x: 0, z: 1, nivel: N0, ...LOSA },
    { tipo: 'suelo', x: 0, z: 2, nivel: N0, ...LOSA },
    { tipo: 'suelo', x: 0, z: 3, nivel: N0, ...LOSA },
  ],
  obstaculos: [
    // El puente levadizo: bajado 2,8 s, sube y baja en 0,8 s y espera 3,6 s arriba (ciclo de 8 s)
    { tipo: 'puente-levadizo', x: 2, z: 0, nivel: N0, rot: 90, tiempoAbajo: 3.6, duracion: 0.8, tiempoArriba: 2.8 },
    // El ariete del patio (ciclo de 8 s)
    { tipo: 'ariete', x: 5, z: 0, nivel: N0, rot: 90, amplitud: 55, periodo: 8, desfase: 3 },
    // La torre de asedio: sube 4 m en 1,8 s y espera 2,2 s arriba y abajo (ciclo de 8 s)
    { tipo: 'plataforma', x: 8, z: 0, nivel: N0, destino: { x: 0, z: 0, nivel: 8 }, duracion: 1.8, pausa: 2.2, material: 'arena', barandas: ['N', 'S'], cadenas: 0 },
    // Las hachas del adarve, en ola (ciclo de 8 s)
    { tipo: 'pendulo', aspecto: 'hacha', x: 10.5, z: 0, nivel: N8, rot: 90, periodo: 8 },
    { tipo: 'pendulo', aspecto: 'hacha', x: 12, z: 0, nivel: N8, rot: 90, periodo: 8, desfase: -0.4 },
    // La catapulta del adarve: cruza la brecha hasta el ala de arena
    { tipo: 'canon', aspecto: 'catapulta', x: 14, z: 0, nivel: N8, rot: 90, angulo: 0, inclinacion: 45, fuerza: 8, boca: 0.9, ancho: 1.5 },
    // El rastrillo del palco (ciclo de 8 s)
    { tipo: 'puerta', aspecto: 'rastrillo', x: 19, z: 0, nivel: N8, rot: 90, tiempoAbierta: 2.8, tiempoCerrada: 4.05, velocidad: 0.8 },
    // El rastrillo del pasillo del atajo: abierto solo 1,6 s de cada 8 (ciclo de 8 s)
    { tipo: 'puerta', aspecto: 'rastrillo', x: 0, z: 2, nivel: N0, rot: 0, tiempoAbierta: 1.6, tiempoCerrada: 5.25, velocidad: 0.8 },
    // La catapulta grande del atajo (boca al norte, hacia la salida)
    { tipo: 'canon', aspecto: 'catapulta', x: 0, z: 3, nivel: N0, rot: 180, angulo: -102.5, inclinacion: 45, fuerza: 20, boca: 0.5, ancho: 1.5 },
    // Topes de paja
    { tipo: 'paja', x: 24.39, z: 0, nivel: N8, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
  ],
  decoracion: [
    // Las gradas llenas del palco (celebran cuando alguien emboca) y las del patio
    { tipo: 'gradas', x: 20.4, z: -2.55, rot: 0, y: 3.6, escala: 1.3 },
    { tipo: 'gradas', x: 23.6, z: -2.55, rot: 0, y: 3.6, escala: 1.3 },
    { tipo: 'gradas', x: 20.4, z: 2.55, rot: 180, y: 3.6, escala: 1.3 },
    { tipo: 'gradas', x: 23.6, z: 2.55, rot: 180, y: 3.6, escala: 1.3 },
    // Estandartes, banderines y escudos
    { tipo: 'estandarte', x: 18.6, z: -1.2, y: 4, color: 0, escala: 1.2 },
    { tipo: 'estandarte', x: 18.6, z: 1.2, y: 4, color: 1, escala: 1.2 },
    { tipo: 'estandarte', x: 25.2, z: -1.2, y: 4, color: 2, escala: 1.2 },
    { tipo: 'estandarte', x: 25.2, z: 1.2, y: 4, color: 3, escala: 1.2 },
    { tipo: 'banderin', x: 11, z: -1.3, rot: 0, y: 4 },
    { tipo: 'banderin', x: 6.5, z: -1.3, rot: 0, y: 0.1 },
    { tipo: 'escudo', x: 1, z: -1.3, color: 0, y: 0.1 },
    { tipo: 'escudo', x: 2.6, z: -1.3, color: 1, y: 0.1 },
    { tipo: 'lanza', x: 3.6, z: -1.4, y: 0.1 },
    { tipo: 'tienda', x: -1.5, z: -2, rot: 10, color: 2, y: 0.1 },
    { tipo: 'tienda', x: -1.6, z: 2.4, rot: -8, color: 0, y: 0.1 },
    // El castillo, detrás (las torres, grandes) y el humo de las antorchas
    { tipo: 'torre', x: 6, z: -7, escala: 3 },
    { tipo: 'torre', x: 16, z: -7, escala: 3 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 6.5, momento: { periodo: 8, desde: 0.2, hasta: 1.2 } },
    { angulo: 90, velocidad: 3, momento: { periodo: 8, desde: 0.2, hasta: 1.2 } },
    { angulo: 90, velocidad: 9, momento: { periodo: 8, desde: 4.2, hasta: 5 } },
    { angulo: 90, velocidad: 5, momento: { periodo: 8, desde: 0, hasta: 1 } },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 180, velocidad: 5, momento: { periodo: 8, desde: 0, hasta: 0.8 } },
    { angulo: 90, velocidad: 5, momento: { periodo: 8, desde: 0, hasta: 1 } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 23, z: 0, nivel: N8 },
    { x: 19, z: 0, nivel: N8 },
    { x: 14, z: 0, nivel: N8 },
    { x: 10, z: 0, nivel: N8 },
    { x: 8, z: 0, nivel: N0 },
    { x: 4, z: 0, nivel: N0 },
    { x: 0, z: 0, nivel: N0 },
  ],
};

// El hoyo mide 48 m de largo: se desplaza 12 casillas hacia el oeste para que quede centrado en el origen (un
// agujero a más de ~40 m del origen perdía la mitad de su copa en la física: ver CLAUDE.md, 23b)
const SHIFT = -12;
const moved = (list) => (list ?? []).map((item) => ({ ...item, x: item.x + SHIFT }));
export default { ...hole, piezas: moved(hole.piezas), obstaculos: moved(hole.obstaculos), decoracion: moved(hole.decoracion), camara: moved(hole.camara) };
