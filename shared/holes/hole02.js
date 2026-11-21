// Hoyo 2: "El molino del prado". Par 5. Subir y bajar: a la cima en ascensor y al verde en tubo…
// o cruzar el molino.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = -1…5; n = nivel (0,5 m):
//
//   z=-7  [HOYO n0][verde n0]
//   z=-6  [verde n0][verde n0]←[tubo n0]←[tubo n1]←[tubo n2]←[medio tubo n3]←(ASCENSOR n1→n3)
//   z=-5           [CAÍDA n1→n0]                               [PUERTA n1]
//   z=-4           [MOLINO n1]                                 [PÉNDULO n1]
//   z=-3           [pasarela n1]                               [n1]
//   z=-2           [CRUCE n1][n1][SALTO →](hueco)[aterrizaje n1][curva n1]
//   z=-1           [rampa n0→n1]
//   z= 0           [BARRA n0]
//   z= 1           [SALIDA n0]
//
// Camino seguro (par 5), con buen momento en cada obstáculo:
//   1. pasa la barra giratoria (por un lado: en el centro está su poste) y sube al cruce;
//   2. al este: salto sobre el hueco, curva y hasta el pasillo del péndulo;
//   3. el péndulo y la puerta, hasta el ascensor (si está abajo): sube contigo a la cima;
//   4. desde el ascensor, arriba: al oeste por el canal en U y los tres tubos que bajan al verde;
//   5. putt.
// Atajo: desde el cruce, recto al norte por la pasarela sin barandillas y por el túnel del molino:
// si pasas entre las aspas, caes al verde (eagle). Si te da un aspa, te devuelve… y la pasarela
// no tiene barandillas.

const N0 = 0;
const N1 = 1;
const N3 = 3;

export default {
  id: 'hole02',
  nombre: 'El molino del prado',
  par: 5,
  tema: 'pradera',
  piezas: [
    // Salida, barra y rampa al cruce
    { tipo: 'salida', x: 0, z: 1, nivel: N0 },
    { tipo: 'suelo', x: 0, z: 0, nivel: N0 }, // barra
    { tipo: 'rampa', x: 0, z: -1, nivel: N0 },
    { tipo: 'suelo', x: 0, z: -2, nivel: N1 }, // el cruce
    // Atajo: pasarela, molino y caída al verde
    { tipo: 'pasarela', x: 0, z: -3, nivel: N1, ancho: 0.7 },
    { tipo: 'suelo', x: 0, z: -4, nivel: N1 }, // molino
    { tipo: 'caida', x: 0, z: -5, nivel: N1 },
    // Camino seguro: salto al este, curva y al norte
    { tipo: 'suelo', x: 1, z: -2, nivel: N1 },
    { tipo: 'rampa-salto', x: 2, z: -2, nivel: N1, rot: 90, inclinacion: 'suave' }, // salta hacia el este
    // (3, -2): hueco del salto
    { tipo: 'suelo', x: 4, z: -2, nivel: N1, abierto: ['O'] }, // aterrizaje
    { tipo: 'curva', x: 5, z: -2, nivel: N1, rot: 180 }, // entra por el O y sale al N
    { tipo: 'suelo', x: 5, z: -3, nivel: N1 },
    { tipo: 'suelo', x: 5, z: -4, nivel: N1 }, // péndulo
    { tipo: 'suelo', x: 5, z: -5, nivel: N1, abierto: ['N'] }, // puerta; al norte, el hueco del ascensor
    // (5, -6): hueco del ascensor. Arriba, al oeste, la cima: un canal en U y tres tubos que bajan
    { tipo: 'medio-tubo', x: 4, z: -6, nivel: N3, rot: 90, abierto: ['E'] }, // centra la bola para el tubo
    { tipo: 'tubo', x: 3, z: -6, nivel: 2, rot: 90, sube: true },
    { tipo: 'tubo', x: 2, z: -6, nivel: 1, rot: 90, sube: true },
    { tipo: 'tubo', x: 1, z: -6, nivel: 0, rot: 90, sube: true },
    // Verde
    { tipo: 'suelo', x: 0, z: -7, nivel: N0 },
    { tipo: 'hoyo', x: -1, z: -7, nivel: N0 }, // fuera de la línea del tubo
    { tipo: 'suelo', x: 0, z: -6, nivel: N0 },
    { tipo: 'suelo', x: -1, z: -6, nivel: N0 },
  ],
  obstaculos: [
    { tipo: 'barra', x: 0, z: 0, nivel: N0, velocidad: 0.08, largo: 1.2 }, // 17b: más lenta y corta (momento ≥ 25 %)
    { tipo: 'molino', x: 0, z: -4, nivel: N1, velocidad: 0.2, aspas: 4 }, // túnel de sur a norte
    { tipo: 'pendulo', x: 5, z: -4, nivel: N1, amplitud: 50, periodo: 10, cabeza: 'martillo' }, // 17b: más lento (va a la par del ciclo de 10 s)
    // Todo se repite cada 10 s: la puerta está abierta justo antes y mientras el ascensor espera abajo
    { tipo: 'puerta', x: 5, z: -5, nivel: N1, tiempoAbierta: 5.5, tiempoCerrada: 3.5, velocidad: 0.92, desfase: 1.5 }, // 17b: abierta más rato
    { tipo: 'plataforma', x: 5, z: -6, nivel: N1, destino: { x: 0, z: 0, nivel: 2 }, duracion: 1.5, pausa: 3.5, barandas: ['E', 'N'] }, // se sale por el oeste, arriba (17b: espera 3,5 s)
  ],
  // Ruta de prueba (npm run test:holes). "momento": se golpea cuando el tiempo del hoyo (módulo
  // periodo) está entre desde y hasta, como un jugador que espera a la barra, el molino o el ascensor
  rutaPrueba: [
    // Por el lado de la barra (en el centro está su poste), cuando no está en medio
    { angulo: 16, velocidad: 5.5, momento: { periodo: 6.25, desde: 2.1, hasta: 4.6 } },
    { objetivo: { x: 3, z: -2 }, velocidad: 7.5, salto: { nombre: 'Salto del cruce', zona: { x0: 4, x1: 5, z0: -4, z1: -2, nivel: N1 } } },
    // Péndulo y puerta hasta el ascensor, cuando está abajo (todo se repite cada 10 s)
    { angulo: 0, velocidad: 6, momento: { periodo: 10, desde: 0, hasta: 2.8 } },
    // Con el ascensor arriba: al oeste, por el canal en U y los tubos
    { objetivo: { x: 3, z: -6 }, velocidad: 4, momento: { periodo: 10, desde: 5, hasta: 8.5 } },
    { objetivo: 'hoyo' },
  ],
  // El atajo: por el túnel del molino cuando no pasa un aspa (cada 1,25 s pasa una)
  rutaAtajo: [
    { angulo: 16, velocidad: 5.5, momento: { periodo: 6.25, desde: 2.1, hasta: 4.6 } },
    {
      objetivo: { x: 0, z: -4 },
      velocidad: 5.5,
      momento: { periodo: 1.25, desde: 0.75, hasta: 0.95 },
      salto: { nombre: 'Atajo del molino', zona: { x0: -1, x1: 0, z0: -7, z1: -6, nivel: N0 } },
    },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: -1, z: -7, nivel: N0 },
    { x: 2, z: -6, nivel: 1 },
    { x: 5, z: -6, nivel: N3 },
    { x: 5, z: -4, nivel: N1 },
    { x: 3, z: -2, nivel: N1 },
    { x: 0, z: -2, nivel: N1 },
    { x: 0, z: 1, nivel: N0 },
  ],
};
