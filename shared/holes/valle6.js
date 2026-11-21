// Valle de los Molinos, hoyo 6: "La presa". Par 5. El gran final del valle: de lo alto de una presa (4 m)
// al hoyo, a su pie, bajando en dos esclusas… o por el aliviadero.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…5; n = nivel (0,5 m); ≈ = agua:
//
//   z=-1  [≈ n8 ][≈ n8 ][≈ n8 ][≈ n8 ][≈ n8 ]               ← el embalse
//   z= 0  [COMPUERTA del aliviadero][SALIDA n8][COMPUERTA n8][ n8 ][ESCLUSA 1 n8→n4]   ← la coronación
//   z= 1  [aliviadero ↓][muro][muro][≈ n4 ][canal n4][≈ n4 ]
//   z= 2  [aliviadero ↓][muro][muro][≈ n4 ][canal n4][≈ n4 ]
//   z= 3  [aliviadero ↓]   ·     ·  [ESCLUSA 2 n4→n0][esquina n4, paja]
//   z= 4  [aliviadero ↓][verde][verde][ n0 ]
//   z= 5  [verde n0 ][verde][HOYO][verde]                     ← al pie de la presa
//
// Camino seguro (par 5), todo sincronizado cada 10 s:
//   1. al este por la coronación, por la compuerta cuando está abierta, hasta la esclusa 1 cuando está
//      arriba (suelo de arena y baranda al fondo: la bola se queda);
//   2. la esclusa baja (n8→n4); abajo, al sur por el canal hasta la paja de la esquina;
//   3. al oeste, a la esclusa 2 cuando está arriba; baja (n4→n0);
//   4. al sur, al verde;
//   5. putt.
// Atajo espectacular: desde la salida, al oeste por la compuerta del aliviadero, que solo se abre un
// momento, y abajo por el medio tubo empinado (4 m) hasta el verde: 2–3 golpes. Con la compuerta
// cerrada rebota; de más, sale disparada por el verde.

const N0 = 0;
const N4 = 4;
const N6 = 6;
const N8 = 8;
const W = (x, z, nivel, extra = {}) => ({ tipo: 'agua', x, z, nivel, ...extra });
const LOSAS = { material: 'piedra' };

export default {
  id: 'valle6',
  nombre: 'La presa',
  par: 5,
  tema: 'valle',
  terreno: { colinas: 1.6 },
  estiloPared: 'piedra',
  piezas: [
    // La coronación (losas) con el embalse detrás
    { tipo: 'suelo', x: 0, z: 0, nivel: N8, ...LOSAS },
    { tipo: 'salida', x: 1, z: 0, nivel: N8 },
    { tipo: 'suelo', x: 2, z: 0, nivel: N8, ...LOSAS },
    { tipo: 'suelo', x: 3, z: 0, nivel: N8, ...LOSAS, abierto: ['E'], pared: ['S'] }, // al este, la esclusa 1
    // Esclusa 1 (prompt 19): arriba en (4, 0) a n8, abajo en (4, 1) a n4. Sus dos casillas son pozos con
    // agua: si llegas cuando no está, al agua
    { tipo: 'hueco', x: 4, z: 0, nivel: N8, fondo: 'agua', profundidad: 2, abierto: ['S'], pared: ['N'] },
    ...[0, 1, 2, 3, 4].map((x) => W(x, -1, N8, x === 4 ? { pared: ['S'] } : {})),
    // El muro de la presa
    ...[1, 2].flatMap((x) => [{ tipo: 'muralla', x, z: 1, nivel: N8 }, { tipo: 'muralla', x, z: 2, nivel: N8 }]),
    // Abajo de la esclusa 1: el canal hasta la esquina, con agua a los dos lados
    { tipo: 'hueco', x: 4, z: 1, nivel: N4, fondo: 'agua', profundidad: 1, abierto: ['N'] },
    { tipo: 'suelo', x: 4, z: 2, nivel: N4, ...LOSAS },
    { tipo: 'suelo', x: 4, z: 3, nivel: N4, ...LOSAS, abierto: ['O'] }, // al oeste, la esclusa 2
    W(3, 1, N4, { pared: ['N'] }),
    W(3, 2, N4, { pared: ['S'] }),
    W(5, 1, N4),
    W(5, 2, N4),
    // Esclusa 2: arriba en (3, 3) a n4, abajo en (3, 4) a n0, junto al verde; pozos con agua
    { tipo: 'hueco', x: 3, z: 3, nivel: N4, fondo: 'agua', profundidad: 2, abierto: ['S'] },
    // El aliviadero: compuerta y medio tubo que baja 4 m
    { tipo: 'medio-tubo', x: 0, z: 1, nivel: N6, sube: 2 },
    { tipo: 'medio-tubo', x: 0, z: 2, nivel: N4, sube: 2 },
    { tipo: 'medio-tubo', x: 0, z: 3, nivel: 2, sube: 2 },
    { tipo: 'medio-tubo', x: 0, z: 4, nivel: N0, sube: 2 },
    // El verde, al pie de la presa
    { tipo: 'suelo', x: 0, z: 5, nivel: N0 },
    { tipo: 'suelo', x: 1, z: 5, nivel: N0 },
    { tipo: 'hoyo', x: 2, z: 5, nivel: N0 },
    { tipo: 'suelo', x: 3, z: 5, nivel: N0 },
    { tipo: 'suelo', x: 2, z: 4, nivel: N0 },
    { tipo: 'hueco', x: 3, z: 4, nivel: N0, fondo: 'agua', profundidad: 0.3, abierto: ['N'] },
  ],
  obstaculos: [
    // Compuerta de la coronación (ciclo de 10 s: abierta de 0 a 3,5 s)
    { tipo: 'puerta', x: 2, z: 0, nivel: N8, rot: 90, aspecto: 'compuerta', tiempoAbierta: 3.5, tiempoCerrada: 4.5, velocidad: 0.46 },
    // Compuerta del aliviadero: abierta muy poco (1,2 s de cada 10)
    // (en el borde entre la coronación y el medio tubo: cierra la bajada)
    { tipo: 'puerta', x: 0, z: 0.5, nivel: N8, aspecto: 'compuerta', tiempoAbierta: 1.2, tiempoCerrada: 6.8, velocidad: 0.46, desfase: -3 },
    // Esclusa 1: arriba de 0 a 3 s, baja, abajo de 5 a 8 s, sube (ciclo 10 s). Baranda al este
    { tipo: 'plataforma', x: 4, z: 0, nivel: N8, destino: { x: 0, z: 1, nivel: -4 }, duracion: 1, pausa: 4, aspecto: 'esclusa', material: 'arena', barandas: ['E'], desfase: -0.5 },
    // Esclusa 2: igual, desfasada; baranda al oeste
    { tipo: 'plataforma', x: 3, z: 3, nivel: N4, destino: { x: 0, z: 1, nivel: -4 }, duracion: 2, pausa: 3, aspecto: 'esclusa', material: 'arena', barandas: ['O'], desfase: -5 },
    // Paja al final del aliviadero: lo frena junto al verde (sin ella rebotaba y volvía al tubo)
    { tipo: 'paja', x: 0, z: 5.35, nivel: N0, largo: 1.8, fondo: 0.45 },
    // Paja de la esquina del canal
    { tipo: 'paja', x: 4, z: 3.35, nivel: N4, largo: 1.8, fondo: 0.45 },
  ],
  decoracion: [
    { tipo: 'molino', x: 7.5, z: -3, escala: 0.9, rot: 230 },
    { tipo: 'molino', x: -3.5, z: 6, escala: 0.7, rot: 60 },
    { tipo: 'valla', x: 6, z: 4.5, rot: 90, largo: 4 },
    { tipo: 'oveja', x: 5.5, z: 6.5, rot: 30 },
    { tipo: 'vaca', x: -2.5, z: 3, rot: 100, color: 1 },
  ],
  rutaPrueba: [
    // Por la compuerta abierta a la esclusa 1 cuando está arriba (si no está, al agua del pozo)
    { angulo: 90, velocidad: 4.5, momento: { periodo: 10, desde: 0, hasta: 1.5 } },
    // Con la esclusa abajo (junto al canal), al sur hasta la paja de la esquina
    { angulo: 180, velocidad: 4, momento: { periodo: 10, desde: 5.5, hasta: 8 } },
    // A la esclusa 2 cuando está arriba (si no, al agua de su pozo)
    { angulo: 270, velocidad: 3, momento: { periodo: 10, desde: 4.5, hasta: 6.5 } },
    // Abajo, junto al verde: al sur, al verde
    { angulo: 180, velocidad: 4, momento: { periodo: 10, desde: 0.5, hasta: 2.5 } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: a la casilla del aliviadero y, cuando su compuerta se abre (1,2 s de cada 10), al sur por el
  // medio tubo hasta el verde
  rutaAtajo: [
    { angulo: 270, velocidad: 3 },
    { angulo: 180, velocidad: 3, momento: { periodo: 10, desde: 2.6, hasta: 3.6 } },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: 2, z: 5, nivel: N0 },
    { x: 3, z: 4, nivel: N0 },
    { x: 4, z: 3, nivel: N4 },
    { x: 4, z: 1, nivel: N4 },
    { x: 4, z: 0, nivel: N8 },
    { x: 1, z: 0, nivel: N8 },
  ],
};
