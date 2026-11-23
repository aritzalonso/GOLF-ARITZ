// Las Cascadas, hoyo 3: "El lago de los nenúfares". Par 5. Un lago con un tronco y una hoja de nenúfar
// gigante que van y vienen: se cruza saltando de uno a otro… o rodeándolo por la orilla alta.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…4; n = nivel (0,5 m); ≈ = el lago
// (casillas sin suelo con agua debajo: caer es "¡Al agua!"):
//
//   z=-6                      [HOYO n2][ n2 ][curva ┐ n2]        ← el verde, en alto (prompt 22b)
//   z=-5                                         [rampa ↑ n1→n2]
//   z=-4  [n2 paja][ n2 ][CAÍDA → n2→n1][ n1 ][plaza n1, paja]  ← la plaza: donde acaban los tres caminos
//   z=-3  [pasarela n2][ ≈ ][HOJA ⇄ ][  ⇄   ][orilla n1, paja]  ← la hoja va y viene de oeste a este
//   z=-2  [pasarela n2][ ≈ ][TRONCO ⇅][  ≈   ][  ≈  ]          ← tablones de 1 m, sin barandas
//   z=-1  [rampa ↑][ ≈  ][TRONCO ⇅][  ≈   ][  ≈  ]               ← el tronco va y viene de sur a norte
//   z= 0  [n1 paja][ n1 ][SALIDA n1][tablón][trampolín]          ← orilla sur
//
// Camino seguro (par 5): rodearlo por el oeste, sin esperar a nada.
//   1. al oeste por la orilla sur, contra la paja de la esquina;
//   2. al norte, rampa arriba y por los tablones de la orilla alta del oeste (1 m de ancho, sin barandas),
//      contra la paja de la esquina norte;
//   3. al este por la orilla norte: la caída la deja en la plaza, contra la paja del este;
//   4. al norte por la rampa y la curva, al verde en alto (prompt 22b: antes el verde estaba aquí mismo);
//   5. putt.
// Camino de los troncos (5 golpes, hay que esperar a cada uno; ciclo común de 8 s):
//   1. al tronco cuando está atracado junto a la salida (suelo que frena y barandas a los lados);
//   2. cuando el tronco llega al centro, a la hoja (baranda al norte: la bola se queda);
//   3. cuando la hoja llega al este, a la orilla este (paja), que es parte de la plaza;
//   4. por la rampa y la curva, al verde; 5. putt.
// Atajo: al este por un tablón estrecho (puntería fina) hasta el trampolín, que la lanza por encima del
// lago a la plaza; de ahí, al verde y putt: 3 golpes. Torcida, cae del tablón; floja, el trampolín no la
// lanza bastante.

const N1 = 1;
const N2 = 2;
const LAKE = { tipo: 'hueco', nivel: N1, fondo: 'agua' };
// Plataformas: ciclo común de 8 s. El tronco, junto a la salida de 0 a 2 s y en el centro de 4 a 6 s;
// la hoja, en el centro de 4 a 6 s (junto al tronco) y junto a la orilla este de 0 a 2 s
const FLOAT = { tipo: 'plataforma', nivel: N1, duracion: 2, pausa: 2, material: 'arena' };

export default {
  id: 'cascadas3',
  nombre: 'El lago de los nenúfares',
  par: 5,
  tema: 'cascadas',
  terreno: { colinas: 1.5 },
  estiloPared: 'piedra',
  piezas: [
    // Orilla sur: la esquina, la salida, el tablón del atajo y el trampolín
    { tipo: 'suelo', x: 0, z: 0, nivel: N1 },
    { tipo: 'suelo', x: 1, z: 0, nivel: N1 },
    { tipo: 'salida', x: 2, z: 0, nivel: N1 },
    { tipo: 'pasarela', x: 3, z: 0, nivel: N1, rot: 90, ancho: 0.12, material: 'madera', soportes: 'madera' }, // 24 cm: puntería fina
    { tipo: 'suelo', x: 4, z: 0, nivel: N1 },
    // Orilla alta del oeste
    { tipo: 'rampa', x: 0, z: -1, nivel: N1, soportes: 'roca' },
    // Un tramo de pasarela de 1 m sin barandas sobre el agua: pide algo de puntería
    { tipo: 'pasarela', x: 0, z: -2, nivel: N2, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'pasarela', x: 0, z: -3, nivel: N2, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'suelo', x: 0, z: -4, nivel: N2, soportes: 'roca' },
    // Orilla norte: alta, con la caída al verde
    { tipo: 'suelo', x: 1, z: -4, nivel: N2, soportes: 'roca', pared: ['S'] },
    { tipo: 'caida', x: 2, z: -4, nivel: N2, rot: 90, soportes: 'roca', pared: ['S'] }, // cae al este
    // La plaza (n1): donde caen la caída y la hoja y aterriza el trampolín; de aquí sube la rampa al verde
    { tipo: 'suelo', x: 3, z: -4, nivel: N1 },
    { tipo: 'suelo', x: 4, z: -4, nivel: N1 },
    { tipo: 'suelo', x: 4, z: -3, nivel: N1 }, // la orilla este, donde deja la hoja
    // El verde, en alto (n2): rampa al norte, curva al oeste y el hoyo al fondo
    { tipo: 'rampa', x: 4, z: -5, nivel: N1 },
    { tipo: 'curva', x: 4, z: -6, nivel: N2, rot: 90, pared: ['S'] },
    { tipo: 'suelo', x: 3, z: -6, nivel: N2 },
    { tipo: 'hoyo', x: 2, z: -6, nivel: N2 },
    // El lago
    // (abierto: sin pared contra la orilla alta, la rampa ni el tablón del atajo, que si no haría de baranda)
    ...[1, 2, 3].flatMap((x) => [-1, -2, -3].map((z) => {
      const abierto = [...(x === 1 ? ['O'] : []), ...(z === -3 && x < 3 ? ['N'] : []), ...(x === 3 && z === -1 ? ['S'] : [])];
      return { ...LAKE, x, z, ...(abierto.length && { abierto }) };
    })),
    { ...LAKE, x: 4, z: -1 },
    { ...LAKE, x: 4, z: -2 },
  ],
  obstaculos: [
    // El tronco: de z = −1 (junto a la salida) a z = −2 (en el centro). Barandas a los lados
    { ...FLOAT, x: 2, z: -1, destino: { x: 0, z: -1, nivel: 0 }, barandas: ['E', 'O'], aspecto: 'tronco' },
    // La hoja: de x = 2 (en el centro, junto al tronco) a x = 3 (junto a la orilla este). Baranda al norte
    { ...FLOAT, x: 2, z: -3, destino: { x: 1, z: 0, nivel: 0 }, barandas: ['N'], desfase: 4, aspecto: 'hoja' },
    // Topes de paja: esquinas de la orilla sur y de la alta, verde y orilla este
    { tipo: 'paja', x: -0.39, z: 0, nivel: N1, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 0, z: -4.39, nivel: N2, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 4.39, z: -3, nivel: N1, rot: 90, largo: 1.8, fondo: 0.45 },
    { tipo: 'paja', x: 4.39, z: -4, nivel: N1, rot: 90, largo: 1.8, fondo: 0.45 }, // la plaza, contra el este
    { tipo: 'paja', x: 1.61, z: -6, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45 }, // detrás del hoyo
    { tipo: 'paja', x: 3, z: -3.61, nivel: N1, largo: 1.8, fondo: 0.45 }, // el verde, del lado del lago
    // El trampolín del atajo (fijo, hacia el norte)
    { tipo: 'trampolin', x: 4, z: 0, nivel: N1, direccion: 'fija', angulo: 45, fuerza: 9, ancho: 0.8, largo: 0.8 },
  ],
  // Decoración (solo se ve): una cascada al este que cae al lago, rocas musgosas, helechos, troncos y
  // nenúfares pequeños en los rincones del lago por donde no pasan el tronco, la hoja ni el vuelo
  decoracion: [
    { tipo: 'cascada', x: 5.6, z: -1.5, y: 2.6, rot: 270, ancho: 1.8, alto: 2.4 },
    { tipo: 'roca', x: 6.1, z: -0.8, escala: 2.2 },
    { tipo: 'roca', x: 6.2, z: -2.3, escala: 2.4, rot: 40 },
    { tipo: 'roca', x: 6.6, z: -1.5, y: 1.5, escala: 2.6, rot: 10 },
    { tipo: 'roca', x: -1.4, z: -4.7, nivel: 2, escala: 1.3 },
    { tipo: 'roca', x: 5.4, z: -4.8, escala: 1.2 },
    { tipo: 'roca', x: -1.2, z: 0.9, escala: 1.1 },
    { tipo: 'helecho', x: -1.3, z: -2, escala: 1.3 },
    { tipo: 'helecho', x: -1.4, z: -3.3, escala: 1.1 },
    { tipo: 'helecho', x: 1, z: -5.4, nivel: 2, escala: 1.2 },
    { tipo: 'helecho', x: 1, z: 1.3, escala: 1.2 },
    { tipo: 'tronco', x: 2.4, z: 1.4, rot: 5 },
    { tipo: 'tronco', x: -1.3, z: -1, rot: 85 },
    { tipo: 'nenufar', x: 1.2, z: -1.2, y: 0.22 },
    { tipo: 'nenufar', x: 1.3, z: -2.6, y: 0.22, rot: 80 },
    { tipo: 'nenufar', x: 3.6, z: -1.3, y: 0.22, rot: 160 },
    { tipo: 'nenufar', x: 1.6, z: -1.9, y: 0.22, rot: 230 },
  ],
  rutaPrueba: [
    { angulo: 270, velocidad: 6 },
    { angulo: 0, velocidad: 8 },
    { angulo: 90, velocidad: 6 },
    { angulo: 0, velocidad: 7 },
    { objetivo: 'hoyo' },
  ],
  rutaAlternativa: [
    { angulo: 0, velocidad: 3.25, momento: { periodo: 8, desde: 0, hasta: 0.5 } }, // al tronco
    { angulo: 0, velocidad: 5, momento: { periodo: 8, desde: 4, hasta: 4.5 } }, // del tronco a la hoja
    { angulo: 90, velocidad: 5, momento: { periodo: 8, desde: 0, hasta: 0.5 } }, // de la hoja a la orilla este
    { angulo: 0, velocidad: 7 },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    // El trampolín lanza siempre igual: lo difícil es la puntería del tablón (86–94°, ±4°)
    { angulo: 90, velocidad: 6 },
    { angulo: 0, velocidad: 7 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 2, z: -6, nivel: N2 },
    { x: 4, z: -6, nivel: N2 },
    { x: 4, z: -4, nivel: N1 },
    { x: 2, z: -4, nivel: N2 },
    { x: 0, z: -4, nivel: N2 },
    { x: 0, z: -2, nivel: N2 },
    { x: 0, z: 0, nivel: N1 },
    { x: 2, z: 0, nivel: N1 },
  ],
};
