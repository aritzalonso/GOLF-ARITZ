// Síntesis de sonido por código (prompt 21): funciones PURAS sobre Float32Array, sin Web Audio ni DOM,
// así se pueden probar en Node. Todos los sonidos del juego salen de aquí: no hay archivos de audio.
//
// Ideas básicas (para quien empieza):
// - un sonido es una lista de muestras entre −1 y 1 (SAMPLE_RATE por segundo);
// - "seno amortiguado" = una nota que se apaga sola (madera, metal, cristal: cada material tiene sus
//   frecuencias); "ruido" = muestras al azar (aire, arena, agua);
// - un filtro de paso bajo deja solo lo grave (sonido apagado), uno de paso alto solo lo agudo;
// - la envolvente es el volumen a lo largo del tiempo (ataque rápido y caída).

export const SAMPLE_RATE = 22050; // suficiente para efectos y la mitad de memoria y CPU que 44.100

// Números al azar con semilla (cada variante de un sonido es distinta pero siempre la misma)
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1; // −1..1
  };
}

export const samples = (seconds) => Math.max(1, Math.round(seconds * SAMPLE_RATE));
export const buffer = (seconds) => new Float32Array(samples(seconds));

// Suma en `out` un seno que se apaga: frecuencia `freq` (o función del tiempo), caída en `decay` s
export function addTone(out, { freq, decay = 0.1, gain = 0.5, start = 0, attack = 0.002, vibrato = 0, vibratoRate = 6, shape = 'sine' }) {
  const from = samples(start);
  let phase = 0;
  for (let i = from; i < out.length; i++) {
    const t = (i - from) / SAMPLE_RATE;
    const f = (typeof freq === 'function' ? freq(t) : freq) * (1 + vibrato * Math.sin(2 * Math.PI * vibratoRate * t));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.min(1, t / attack) * Math.exp(-t / decay);
    if (env < 1e-4 && t > attack) break;
    let wave = Math.sin(phase);
    if (shape === 'triangle') wave = (2 / Math.PI) * Math.asin(wave);
    else if (shape === 'soft-square') wave = Math.tanh(3 * wave);
    out[i] += gain * env * wave;
  }
  return out;
}

// Suma ruido con envolvente (ataque y caída) y, si se pide, filtrado
export function addNoise(out, { decay = 0.1, gain = 0.5, start = 0, attack = 0.002, seed = 1, lowpass = null, highpass = null, sustain = 0 }) {
  const rand = seeded(seed);
  const from = samples(start);
  const temp = new Float32Array(out.length - from);
  for (let i = 0; i < temp.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / attack) * (t < sustain ? 1 : Math.exp(-(t - sustain) / decay));
    temp[i] = rand() * env;
  }
  if (lowpass) lowpassInPlace(temp, lowpass);
  if (highpass) highpassInPlace(temp, highpass);
  for (let i = 0; i < temp.length; i++) out[from + i] += gain * temp[i];
  return out;
}

// Filtros de un polo (sencillos y baratos). cutoff en Hz, o función del tiempo (barridos)
export function lowpassInPlace(data, cutoff) {
  let y = 0;
  for (let i = 0; i < data.length; i++) {
    const c = typeof cutoff === 'function' ? cutoff(i / SAMPLE_RATE) : cutoff;
    const a = 1 - Math.exp((-2 * Math.PI * c) / SAMPLE_RATE);
    y += a * (data[i] - y);
    data[i] = y;
  }
  return data;
}
export function highpassInPlace(data, cutoff) {
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const c = typeof cutoff === 'function' ? cutoff(i / SAMPLE_RATE) : cutoff;
    const a = 1 - Math.exp((-2 * Math.PI * c) / SAMPLE_RATE);
    low += a * (data[i] - low);
    data[i] -= low;
  }
  return data;
}

// Deja el pico en `peak` (nunca pasa de 1: sin distorsión) y suaviza el final (sin chasquido)
export function finish(data, peak = 0.9) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? peak / max : 0;
  const fade = Math.min(data.length, samples(0.006));
  for (let i = 0; i < data.length; i++) {
    const tail = i > data.length - fade ? (data.length - i) / fade : 1;
    data[i] = Number.isFinite(data[i]) ? data[i] * k * tail : 0;
  }
  return data;
}

// Bucle sin costura: el final se funde con el principio (ruidos continuos: rodar, molinos…)
export function makeLoop(data, overlap = 0.15) {
  const n = Math.min(samples(overlap), Math.floor(data.length / 3));
  const out = data.slice(0, data.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = out[i] * k + data[data.length - n + i] * (1 - k);
  }
  return out;
}

// Frecuencia de una nota: 0 = La 440; cada paso, un semitono
export const noteFreq = (semitones) => 440 * 2 ** (semitones / 12);
