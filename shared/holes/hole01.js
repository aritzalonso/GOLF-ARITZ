// Hoyo 1: "El salto del barranco". Par 5. Hoyo de muestra del prompt 12: largo, con saltos,
// pasarela sin barandillas, curvas peraltadas, varios niveles y un atajo arriesgado.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…6; n = nivel (0,5 m):
//
//   z=-10 [verde n1][verde][CAÍDA n2→n1][n2 setas][joroba n2][n2][esquina n2, paja]
//   z=-9  [verde n1][verde n1]                                [aterrizaje 2: baja n3→n2]
//   z=-8  [verde n1][HOYO n1]  ← el atajo cae a la izquierda  (hueco 2)
//   z=-7     (barranco)                                       [salto 2, suave n3]
//   z=-6     (barranco)                                       [rellano de arena n3]
//   z=-5  [SALTO DEL ATAJO, fuerte n3]                         [medio tubo que sube n2→n3]
//   z=-4  [rampa n2→n3][n2]                                   [acelerador ↑ n2]
//   z=-3  [arena n2][n2][pasarela][pasarela][pasarela][n2][curva-p. n2]
//   z=-2     (hueco 1)
//   z=-1  [salto 1, medio n2]
//   z= 0  [bajada n3→n2]
//   z= 1  [SALIDA n3]
//
// Camino seguro (par 5):
//   1. bajada y salto 1 sobre el hueco hasta la explanada (la arena frena la bola; si va fuerte,
//      sube la rampa del atajo y vuelve a la arena);
//   2. por la pasarela (1,2 m de ancho, 6 m, sin barandillas) y la curva peraltada hasta el
//      acelerador, que la lanza por el medio tubo arriba, hasta el rellano de arena;
//   3. salto 2 sobre otro hueco: el aterrizaje baja hasta la bala de paja de la esquina;
//   4. tramo de arriba con joroba y setas, y caída de 1 m al verde;
//   5. putt.
// Atajo: desde la arena, muy fuerte (90-100 %), rampa arriba y salto sobre el barranco hasta el
// verde, al lado del hoyo. Corto, al barranco. Bien dado: eagle.
// Prompt 18a (regla del 15 %): rampa que devuelve la bola a la arena, pasarela más ancha, el
// aterrizaje 2 en bajada con paja (antes la arena y una curva peraltada la dejaban en cualquier
// sitio) y el atajo con la rampa de salto fuerte en n3 (antes 28 % de ventana; ahora 12,5 %).
// Desde la salida, que está en alto, se ve todo: el salto, el barranco con la bandera detrás y,
// a la derecha, la pasarela.

const N1 = 1; // nivel del verde
const N2 = 2; // nivel de la explanada y la pasarela
const N3 = 3; // nivel de la salida y del tramo de arriba

export default {
  id: 'hole01',
  nombre: 'El salto del barranco',
  par: 5,
  tema: 'pradera',
  piezas: [
    // Salida en alto, bajada y salto 1
    { tipo: 'salida', x: 0, z: 1, nivel: N3 },
    { tipo: 'rampa', x: 0, z: 0, nivel: N2, rot: 180 }, // baja hacia el norte
    { tipo: 'rampa-salto', x: 0, z: -1, nivel: N2, inclinacion: 'media' },
    // (0, -2): hueco 1
    // Explanada de aterrizaje 2 × 2: arena a la izquierda (frena la bola), césped a la derecha
    { tipo: 'suelo', x: 0, z: -3, nivel: N2, material: 'arena', abierto: ['S'] },
    { tipo: 'rampa', x: 0, z: -4, nivel: N2 }, // 18a: sube al norte; lo que se pasa vuelve a la arena
    { tipo: 'suelo', x: 1, z: -3, nivel: N2 },
    { tipo: 'suelo', x: 1, z: -4, nivel: N2, pared: ['O'] },
    // Atajo
    { tipo: 'rampa-salto', x: 0, z: -5, nivel: N3, inclinacion: 'fuerte' }, // 18a: más alto y fuerte (antes, media en n2)
    // (0, -6) y (0, -7): el barranco
    // Camino seguro: pasarela, curva, acelerador y subida
    { tipo: 'pasarela', x: 2, z: -3, nivel: N2, rot: 90, ancho: 0.6 }, // 18a: 1,2 m (antes 1 m)
    { tipo: 'pasarela', x: 3, z: -3, nivel: N2, rot: 90, ancho: 0.6 },
    { tipo: 'pasarela', x: 4, z: -3, nivel: N2, rot: 90, ancho: 0.6 },
    { tipo: 'suelo', x: 5, z: -3, nivel: N2 },
    { tipo: 'curva-peraltada', x: 6, z: -3, nivel: N2, rot: 180 }, // entra por el O y sale al N
    { tipo: 'suelo', x: 6, z: -4, nivel: N2 }, // acelerador hacia el norte
    { tipo: 'medio-tubo', x: 6, z: -5, nivel: N2, sube: true },
    { tipo: 'suelo', x: 6, z: -6, nivel: N3 },
    // Salto 2
    { tipo: 'rampa-salto', x: 6, z: -7, nivel: N3, inclinacion: 'suave' },
    // (6, -8): hueco 2
    // 18a: el aterrizaje baja hacia el norte y la esquina tiene una bala de paja: la bola acaba
    // siempre en el mismo sitio (antes, en la arena, en la curva o en el tramo, y el golpe 4 fallaba)
    { tipo: 'rampa', x: 6, z: -9, nivel: N2, rot: 180, abierto: ['S'] }, // baja hacia el norte
    // Tramo de arriba, de este a oeste, y caída al verde
    { tipo: 'suelo', x: 6, z: -10, nivel: N2 }, // esquina: entra por el S y sale al O
    { tipo: 'suelo', x: 5, z: -10, nivel: N2 },
    { tipo: 'joroba', x: 4, z: -10, nivel: N2, rot: 90 },
    { tipo: 'suelo', x: 3, z: -10, nivel: N2 },
    { tipo: 'caida', x: 2, z: -10, nivel: N2, rot: 270 }, // cae hacia el oeste
    // Verde 2 × 3
    { tipo: 'suelo', x: 0, z: -8, nivel: N1, abierto: ['S'] },
    { tipo: 'hoyo', x: 1, z: -8, nivel: N1 },
    { tipo: 'suelo', x: 0, z: -9, nivel: N1 },
    { tipo: 'suelo', x: 1, z: -9, nivel: N1 },
    { tipo: 'suelo', x: 0, z: -10, nivel: N1 },
    { tipo: 'suelo', x: 1, z: -10, nivel: N1 },
  ],
  obstaculos: [
    { tipo: 'acelerador', x: 6, z: -4, nivel: N2, velocidad: 6 },
    // Setas en el tramo de arriba: una en el centro y otra en el carril norte. Por el carril sur
    // se pasa limpio… si se apunta bien
    { tipo: 'seta', x: 3, z: -10, nivel: N2 },
    { tipo: 'seta', x: 5, z: -9.65, nivel: N2 },
    // 18a: tope en la esquina del tramo de arriba
    { tipo: 'paja', x: 6.2, z: -10.35, nivel: N2, largo: 1.2, fondo: 0.6 },
  ],
  // Ruta de prueba (npm run test:holes): el camino seguro, golpe a golpe, desde la salida. Cada
  // golpe sale cuando la bola se para. "salto": dónde tiene que acabar la bola (casillas) para
  // medir la ventana de fuerza de ese salto.
  rutaPrueba: [
    // Salto 1: se queda en la arena; si va fuerte, sube la rampa del atajo y vuelve a la arena
    { angulo: 0, velocidad: 7, salto: { nombre: 'Salto 1', zona: { x0: 0, x1: 0, z0: -3, z1: -3, nivel: N2 } } },
    { objetivo: { x: 4.5, z: -3 }, velocidad: 9 }, // pasarela, curva, acelerador y medio tubo
    // Salto 2: el aterrizaje baja hasta la bala de paja de la esquina
    { objetivo: { x: 6, z: -10 }, velocidad: 8.5, salto: { nombre: 'Salto 2', zona: { x0: 6, x1: 6, z0: -10, z1: -9, nivel: N2 } } },
    { objetivo: { x: 1.5, z: -10.35 }, velocidad: 7 }, // por el carril sur, la caída y al verde
    { objetivo: 'hoyo' }, // putt
  ],
  // El atajo: desde la arena, muy fuerte, rampa arriba y salto sobre el barranco (90-100 %)
  rutaAtajo: [
    { angulo: 0, velocidad: 7 },
    { angulo: 0, velocidad: 9.5, salto: { nombre: 'Atajo', zona: { x0: 0, x1: 1, z0: -10, z1: -8, nivel: N1 } } },
    { objetivo: 'hoyo' },
  ],
  // Vuelo de cámara de la presentación: de la bandera a la salida por el camino principal
  camara: [
    { x: 1, z: -8, nivel: N1 },
    { x: 2, z: -10, nivel: N2 },
    { x: 6, z: -10, nivel: N2 },
    { x: 6, z: -6, nivel: N3 },
    { x: 6, z: -3, nivel: N2 },
    { x: 2, z: -3, nivel: N2 },
    { x: 0, z: -2, nivel: N2 },
    { x: 0, z: 1, nivel: N3 },
  ],
};
