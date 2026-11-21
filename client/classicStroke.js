// Golpe CLÁSICO (prompt 19), la lógica sin dibujo ni navegador (se prueba en Node:
// scripts/testClassicStroke.js).
//
// El ratón mueve la cabeza del palo a lo largo de la línea de tiro: hacia ti (movementY > 0) la aleja
// de la bola, hasta CLASSIC_MAX_BACK; hacia delante la acerca. Cuando la cabeza CRUZA la bola
// moviéndose hacia delante, golpea: la fuerza es la VELOCIDAD DEL PALO en ese momento.
//
// INDEPENDIENTE DE LOS FPS: todo se calcula con los eventos del ratón en bruto (movementY y su
// event.timeStamp), en cuanto llegan, y nunca con los fotogramas. La velocidad del palo se mide en
// una ventana corta (CLASSIC_WINDOW_MS) hacia atrás desde el instante exacto del cruce (interpolado
// dentro del evento que cruza), así que el mismo gesto da la misma fuerza a 30 o a 144 FPS.
// Ojo: Chrome junta los eventos de ratón de un fotograma en uno solo; input.js recupera los de verdad
// con getCoalescedEvents() (cada uno con su timeStamp) y los pasa aquí uno a uno.
//
//   const stroke = createClassicStroke({ params, getMaxSpeed, getSensitivity })
//   stroke.begin(t)          clic izquierdo: el palo empieza en reposo, REST m detrás de la bola
//   stroke.move(dy, t)       un evento de ratón (píxeles, milisegundos)
//   stroke.cancel()          soltar antes del contacto, clic derecho…
//   stroke.back              metros que la cara del palo está detrás de la bola (para dibujarla)
//   stroke.result            null, o { speed, clubSpeed, percent, time } en cuanto ha golpeado

export const REST = 0.02; // hueco inicial entre la cara del palo y la bola (m)
const KEEP_MS = 400; // muestras que se guardan (de sobra para la ventana)

export function createClassicStroke({ params, getMaxSpeed, getSensitivity = () => 1 }) {
  let active = false;
  let back = 0;
  let result = null;
  let samples = []; // [{ t, back }] de los eventos (y del cruce)

  // Posición de la cabeza en el instante t, interpolando entre las muestras guardadas
  function backAt(t) {
    if (t <= samples[0].t) return samples[0].back;
    for (let i = samples.length - 1; i > 0; i--) {
      const a = samples[i - 1];
      const b = samples[i];
      if (t >= a.t) return b.t === a.t ? b.back : a.back + ((b.back - a.back) * (t - a.t)) / (b.t - a.t);
    }
    return samples[0].back;
  }

  function begin(t) {
    active = true;
    back = REST;
    result = null;
    samples = [{ t, back }];
  }

  function cancel() {
    active = false;
    samples = [];
  }

  function move(dy, t) {
    if (!active || result) return;
    const previous = back;
    const previousTime = samples[samples.length - 1].t;
    const delta = dy * params.CLASSIC_METERS_PER_PIXEL * getSensitivity();
    const next = Math.min(previous + delta, params.CLASSIC_MAX_BACK);
    if (previous > 0 && next <= 0) {
      // Cruza la bola en este evento: el instante exacto del cruce, por proporción
      const crossTime = previousTime + ((t - previousTime) * previous) / (previous - next);
      samples.push({ t: crossTime, back: 0 });
      const span = Math.min(params.CLASSIC_WINDOW_MS, crossTime - samples[0].t);
      const clubSpeed = span > 0 ? (backAt(crossTime - span) - 0) / (span / 1000) : 0; // m/s, hacia delante
      const maxSpeed = getMaxSpeed();
      const speed = Math.min(maxSpeed, clubSpeed * params.CLASSIC_SPEED_FACTOR);
      back = 0;
      if (speed >= params.CLASSIC_MIN_SPEED) {
        result = { speed, clubSpeed, percent: Math.round((100 * speed) / maxSpeed), time: crossTime };
        active = false;
      }
      return;
    }
    // Sin cruzar: la cabeza no pasa de la bola (después de un toque flojo se queda pegada a ella)
    back = Math.max(next, 0);
    samples.push({ t, back });
    while (samples.length > 2 && samples[1].t < t - KEEP_MS) samples.shift();
  }

  return {
    begin,
    move,
    cancel,
    get active() {
      return active;
    },
    get back() {
      return back;
    },
    get result() {
      return result;
    },
  };
}
