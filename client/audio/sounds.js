// Catálogo de sonidos (prompt 21). Cada sonido tiene:
// - volumen (0–1), tono (multiplica las frecuencias) y duracion (multiplica la longitud): editables en
//   F1 → Sonido y copiables con "Copiar constantes";
// - bus: 'efectos' o 'interfaz' (cada uno con su volumen); prioridad: para el límite de voces;
// - loop: sonidos continuos (rodar, zumbidos) que se repiten sin costura;
// - receta(p): devuelve el Float32Array. p = { tono, duracion, seed }.
// generateSound(id, variante) → Float32Array (pico 0,9, sin NaN). Se generan UNA vez (sounds en caché).

import { buffer, addTone, addNoise, finish, makeLoop, lowpassInPlace, noteFreq, seeded, SAMPLE_RATE } from './synth.js';

// Valores editables (se copian a constants con "Copiar constantes" de F1 → Sonido)
export const SOUND_SETTINGS = {
  golpe: { volumen: 0.8, tono: 1, duracion: 1 },
  paredMadera: { volumen: 0.7, tono: 1, duracion: 1 },
  paredPiedra: { volumen: 0.7, tono: 1, duracion: 1 },
  goma: { volumen: 0.6, tono: 1, duracion: 1 },
  paja: { volumen: 0.6, tono: 1, duracion: 1 },
  sueloCesped: { volumen: 0.6, tono: 1, duracion: 1 },
  sueloArena: { volumen: 0.6, tono: 1, duracion: 1 },
  sueloPiedra: { volumen: 0.6, tono: 1, duracion: 1 },
  sueloHielo: { volumen: 0.5, tono: 1, duracion: 1 },
  bolas: { volumen: 0.7, tono: 1, duracion: 1 },
  copa: { volumen: 0.8, tono: 1, duracion: 1 },
  hoyoEnUno: { volumen: 0.7, tono: 1, duracion: 1 },
  salpicadura: { volumen: 0.7, tono: 1, duracion: 1 },
  rasante: { volumen: 0.6, tono: 1, duracion: 1 },
  fuera: { volumen: 0.5, tono: 1, duracion: 1 },
  reaparecer: { volumen: 0.5, tono: 1, duracion: 1 },
  acelerador: { volumen: 0.6, tono: 1, duracion: 1 },
  boing: { volumen: 0.6, tono: 1, duracion: 1 },
  soplo: { volumen: 0.4, tono: 1, duracion: 1 },
  portal: { volumen: 0.6, tono: 1, duracion: 1 },
  canonCarga: { volumen: 0.7, tono: 1, duracion: 1 },
  canonDisparo: { volumen: 0.8, tono: 1, duracion: 1 },
  catapulta: { volumen: 0.7, tono: 1, duracion: 1 },
  mecanismo: { volumen: 0.45, tono: 1, duracion: 1 },
  golpeSeco: { volumen: 0.5, tono: 1, duracion: 1 },
  silbido: { volumen: 0.35, tono: 1, duracion: 1 },
  rodar: { volumen: 0.5, tono: 1, duracion: 1 },
  zumbido: { volumen: 0.25, tono: 1, duracion: 1 },
  cinta: { volumen: 0.25, tono: 1, duracion: 1 },
  cascada: { volumen: 0.35, tono: 1, duracion: 1 }, // prompt 22a
  clic: { volumen: 0.4, tono: 1, duracion: 1 },
  chat: { volumen: 0.4, tono: 1, duracion: 1 },
  tic: { volumen: 0.35, tono: 1, duracion: 1 },
  ticAgudo: { volumen: 0.5, tono: 1, duracion: 1 },
  inicioHoyo: { volumen: 0.5, tono: 1, duracion: 1 },
  resultados: { volumen: 0.5, tono: 1, duracion: 1 },
  podio: { volumen: 0.6, tono: 1, duracion: 1 },
};

// Nombre que se ve en el panel F1 y bus de cada sonido
const INFO = {
  golpe: ['Golpe del putter', 'efectos', 3],
  paredMadera: ['Pared de madera', 'efectos', 2],
  paredPiedra: ['Pared de piedra', 'efectos', 2],
  goma: ['Goma', 'efectos', 2],
  paja: ['Paja / nieve', 'efectos', 2],
  sueloCesped: ['Bote en césped', 'efectos', 1],
  sueloArena: ['Bote en arena', 'efectos', 1],
  sueloPiedra: ['Bote en piedra o madera', 'efectos', 1],
  sueloHielo: ['Bote en hielo', 'efectos', 1],
  bolas: ['Bola contra bola', 'efectos', 2],
  copa: ['Bola en la copa (plink)', 'efectos', 4],
  hoyoEnUno: ['Hoyo en uno (fanfarria)', 'efectos', 5],
  salpicadura: ['Salpicadura (al agua)', 'efectos', 3],
  rasante: ['Rebote rasante en el agua', 'efectos', 2],
  fuera: ['Fuera de límites', 'efectos', 3],
  reaparecer: ['Reaparecer', 'efectos', 2],
  acelerador: ['Acelerador', 'efectos', 2],
  boing: ['Seta / trampolín', 'efectos', 2],
  soplo: ['Ventilador', 'efectos', 1],
  portal: ['Portal', 'efectos', 2],
  canonCarga: ['Cañón: atrapa la bola', 'efectos', 2],
  canonDisparo: ['Cañón: disparo', 'efectos', 3],
  catapulta: ['Catapulta: disparo', 'efectos', 3],
  mecanismo: ['Mecanismo que arranca (puente, rastrillo…)', 'efectos', 1],
  golpeSeco: ['Mecanismo que se para', 'efectos', 1],
  silbido: ['Ariete / péndulo que pasa', 'efectos', 1],
  rodar: ['Rodar (continuo)', 'efectos', 1],
  zumbido: ['Molino / noria (continuo)', 'efectos', 0],
  cinta: ['Cinta (continuo)', 'efectos', 0],
  cascada: ['Cascada (continuo)', 'efectos', 0],
  clic: ['Interfaz: clic', 'interfaz', 3],
  chat: ['Interfaz: mensaje de chat', 'interfaz', 3],
  tic: ['Cuenta atrás (30 s)', 'interfaz', 3],
  ticAgudo: ['Cuenta atrás (5 s)', 'interfaz', 4],
  inicioHoyo: ['Empieza el hoyo', 'interfaz', 4],
  resultados: ['Resultados del hoyo', 'interfaz', 4],
  podio: ['Podio', 'interfaz', 5],
};

const LOOPS = new Set(['rodar', 'zumbido', 'cinta', 'cascada']);

// Recetas: p.tono multiplica las frecuencias, p.duracion las duraciones
const RECIPES = {
  golpe: (p) => {
    const d = 0.18 * p.duracion;
    const o = buffer(d);
    addNoise(o, { decay: 0.006, gain: 0.6, seed: p.seed, highpass: 2500 }); // el "clic" del contacto
    addTone(o, { freq: 1850 * p.tono, decay: 0.04 * p.duracion, gain: 0.5 }); // la cara del palo
    addTone(o, { freq: 2950 * p.tono, decay: 0.025 * p.duracion, gain: 0.3 });
    addTone(o, { freq: 190 * p.tono, decay: 0.05 * p.duracion, gain: 0.5 }); // el "tac" grave de la bola
    return o;
  },
  paredMadera: (p) => {
    const o = buffer(0.2 * p.duracion);
    addNoise(o, { decay: 0.008, gain: 0.4, seed: p.seed, lowpass: 3000 });
    addTone(o, { freq: 420 * p.tono, decay: 0.06 * p.duracion, gain: 0.7 });
    addTone(o, { freq: 1080 * p.tono, decay: 0.03 * p.duracion, gain: 0.35 });
    return o;
  },
  paredPiedra: (p) => {
    const o = buffer(0.14 * p.duracion);
    addNoise(o, { decay: 0.012, gain: 0.6, seed: p.seed, highpass: 1800 });
    addTone(o, { freq: 1450 * p.tono, decay: 0.025 * p.duracion, gain: 0.5 });
    addTone(o, { freq: 2350 * p.tono, decay: 0.018 * p.duracion, gain: 0.35 });
    addTone(o, { freq: 3800 * p.tono, decay: 0.012 * p.duracion, gain: 0.25 });
    return o;
  },
  goma: (p) => {
    const o = buffer(0.3 * p.duracion);
    addTone(o, { freq: (t) => (260 - 150 * Math.min(1, t / (0.25 * p.duracion))) * p.tono, decay: 0.1 * p.duracion, gain: 0.8, vibrato: 0.03, vibratoRate: 18 });
    return o;
  },
  paja: (p) => {
    const o = buffer(0.16 * p.duracion);
    addNoise(o, { decay: 0.04 * p.duracion, attack: 0.01, gain: 0.8, seed: p.seed, lowpass: 900 * p.tono });
    return o;
  },
  sueloCesped: (p) => {
    const o = buffer(0.14 * p.duracion);
    addNoise(o, { decay: 0.03 * p.duracion, gain: 0.7, seed: p.seed, lowpass: 700 * p.tono });
    addTone(o, { freq: 95 * p.tono, decay: 0.04 * p.duracion, gain: 0.6 });
    return o;
  },
  sueloArena: (p) => {
    const o = buffer(0.2 * p.duracion);
    addNoise(o, { decay: 0.06 * p.duracion, attack: 0.004, gain: 0.8, seed: p.seed, lowpass: 2200 * p.tono, highpass: 350 });
    // Granitos: chasquidos sueltos
    const rand = seeded(p.seed + 7);
    for (let k = 0; k < 10; k++) addNoise(o, { start: Math.abs(rand()) * 0.12 * p.duracion, decay: 0.002, gain: 0.25, seed: p.seed + k, highpass: 3000 });
    return o;
  },
  sueloPiedra: (p) => {
    const o = buffer(0.12 * p.duracion);
    addNoise(o, { decay: 0.008, gain: 0.5, seed: p.seed, highpass: 1200 });
    addTone(o, { freq: 820 * p.tono, decay: 0.03 * p.duracion, gain: 0.5 });
    addTone(o, { freq: 160 * p.tono, decay: 0.03 * p.duracion, gain: 0.5 });
    return o;
  },
  sueloHielo: (p) => {
    const o = buffer(0.12 * p.duracion);
    addTone(o, { freq: 3100 * p.tono, decay: 0.03 * p.duracion, gain: 0.5 });
    addTone(o, { freq: 4600 * p.tono, decay: 0.02 * p.duracion, gain: 0.35 });
    addNoise(o, { decay: 0.004, gain: 0.3, seed: p.seed, highpass: 4000 });
    return o;
  },
  bolas: (p) => {
    const o = buffer(0.08 * p.duracion);
    addTone(o, { freq: 2600 * p.tono, decay: 0.012 * p.duracion, gain: 0.6 });
    addTone(o, { freq: 3900 * p.tono, decay: 0.008 * p.duracion, gain: 0.4 });
    addNoise(o, { decay: 0.003, gain: 0.4, seed: p.seed, highpass: 3000 });
    return o;
  },
  copa: (p) => {
    // Cae en la copa: dos toques de plástico hueco y un "plink" que resuena
    const o = buffer(0.55 * p.duracion);
    addTone(o, { freq: 950 * p.tono, decay: 0.12 * p.duracion, gain: 0.6, start: 0 });
    addTone(o, { freq: 1430 * p.tono, decay: 0.08 * p.duracion, gain: 0.35, start: 0 });
    addTone(o, { freq: 1010 * p.tono, decay: 0.1 * p.duracion, gain: 0.4, start: 0.09 * p.duracion });
    addTone(o, { freq: 620 * p.tono, decay: 0.15 * p.duracion, gain: 0.35, start: 0.16 * p.duracion });
    return o;
  },
  hoyoEnUno: (p) => {
    // Fanfarria corta: Do Mi Sol Do' y un acorde final
    const o = buffer(1.5 * p.duracion);
    const notes = [3, 7, 10, 15];
    notes.forEach((n, i) => addTone(o, { freq: noteFreq(n) * p.tono, decay: 0.18 * p.duracion, gain: 0.45, start: i * 0.11 * p.duracion, shape: 'soft-square', attack: 0.01 }));
    for (const n of [3, 7, 10, 15]) addTone(o, { freq: noteFreq(n) * p.tono, decay: 0.45 * p.duracion, gain: 0.3, start: 0.48 * p.duracion, shape: 'triangle', attack: 0.02, vibrato: 0.004 });
    lowpassInPlace(o, 4000);
    return o;
  },
  salpicadura: (p) => {
    const o = buffer(0.5 * p.duracion);
    addNoise(o, { decay: 0.15 * p.duracion, attack: 0.005, gain: 0.8, seed: p.seed, lowpass: (t) => Math.max(500, 4000 - t * 9000) * p.tono });
    const rand = seeded(p.seed + 3);
    for (let k = 0; k < 8; k++) {
      addTone(o, { freq: (900 + 900 * Math.abs(rand())) * p.tono, decay: 0.015, gain: 0.2, start: (0.05 + Math.abs(rand()) * 0.3) * p.duracion });
    }
    return o;
  },
  rasante: (p) => {
    const o = buffer(0.14 * p.duracion);
    addNoise(o, { decay: 0.03 * p.duracion, gain: 0.6, seed: p.seed, highpass: 1500, lowpass: 6000 });
    addTone(o, { freq: (t) => (1200 + 3000 * t) * p.tono, decay: 0.03 * p.duracion, gain: 0.3 });
    return o;
  },
  fuera: (p) => {
    const o = buffer(0.45 * p.duracion);
    addTone(o, { freq: (t) => (620 - 700 * t) * p.tono, decay: 0.2 * p.duracion, gain: 0.6, shape: 'triangle', attack: 0.01 });
    return o;
  },
  reaparecer: (p) => {
    const o = buffer(0.12 * p.duracion);
    addTone(o, { freq: (t) => (320 + 7000 * t) * p.tono, decay: 0.035 * p.duracion, gain: 0.7, attack: 0.004 });
    return o;
  },
  acelerador: (p) => {
    const o = buffer(0.3 * p.duracion);
    addNoise(o, { decay: 0.12 * p.duracion, attack: 0.03, gain: 0.7, seed: p.seed, lowpass: (t) => (800 + 9000 * t) * p.tono });
    addTone(o, { freq: (t) => (300 + 1800 * t) * p.tono, decay: 0.1 * p.duracion, gain: 0.25, attack: 0.02 });
    return o;
  },
  boing: (p) => {
    const o = buffer(0.4 * p.duracion);
    addTone(o, { freq: (t) => (180 + 260 * Math.min(1, t * 12)) * p.tono, decay: 0.14 * p.duracion, gain: 0.8, vibrato: 0.05, vibratoRate: 14 });
    return o;
  },
  soplo: (p) => {
    const o = buffer(0.7 * p.duracion);
    addNoise(o, { decay: 0.25 * p.duracion, attack: 0.2 * p.duracion, gain: 0.8, seed: p.seed, lowpass: 900 * p.tono });
    return o;
  },
  portal: (p) => {
    const o = buffer(0.6 * p.duracion);
    for (const [k, g] of [[1, 0.5], [1.5, 0.3], [2.01, 0.25]]) {
      addTone(o, { freq: (t) => (380 + 1600 * t) * k * p.tono, decay: 0.2 * p.duracion, gain: g, attack: 0.03, vibrato: 0.02, vibratoRate: 11 });
    }
    return o;
  },
  canonCarga: (p) => {
    const o = buffer(0.22 * p.duracion);
    addTone(o, { freq: 140 * p.tono, decay: 0.07 * p.duracion, gain: 0.8 });
    addTone(o, { freq: 380 * p.tono, decay: 0.03 * p.duracion, gain: 0.3 });
    addNoise(o, { decay: 0.01, gain: 0.3, seed: p.seed, lowpass: 2000 });
    return o;
  },
  canonDisparo: (p) => {
    const o = buffer(0.7 * p.duracion);
    addNoise(o, { decay: 0.18 * p.duracion, attack: 0.003, gain: 1, seed: p.seed, lowpass: (t) => Math.max(200, 2500 - t * 5000) * p.tono });
    addTone(o, { freq: (t) => (90 - 40 * t) * p.tono, decay: 0.2 * p.duracion, gain: 0.8 });
    return o;
  },
  catapulta: (p) => {
    const o = buffer(0.5 * p.duracion);
    addTone(o, { freq: 230 * p.tono, decay: 0.05 * p.duracion, gain: 0.7 }); // el brazo golpea el tope
    addTone(o, { freq: 610 * p.tono, decay: 0.025 * p.duracion, gain: 0.3 });
    addNoise(o, { start: 0.02, decay: 0.12 * p.duracion, attack: 0.05, gain: 0.5, seed: p.seed, lowpass: 1600 * p.tono }); // "fiuu"
    return o;
  },
  mecanismo: (p) => {
    // Cadena o engranaje: muchos clics de madera y metal seguidos
    const o = buffer(0.55 * p.duracion);
    const rand = seeded(p.seed);
    for (let k = 0; k < 14; k++) {
      const start = k * 0.035 * p.duracion + Math.abs(rand()) * 0.01;
      addTone(o, { freq: (700 + 300 * rand()) * p.tono, decay: 0.012, gain: 0.4, start });
      addNoise(o, { start, decay: 0.006, gain: 0.25, seed: p.seed + k, highpass: 1500 });
    }
    return o;
  },
  golpeSeco: (p) => {
    const o = buffer(0.25 * p.duracion);
    addTone(o, { freq: 110 * p.tono, decay: 0.07 * p.duracion, gain: 0.8 });
    addNoise(o, { decay: 0.02, gain: 0.4, seed: p.seed, lowpass: 900 });
    return o;
  },
  silbido: (p) => {
    const o = buffer(0.45 * p.duracion);
    addNoise(o, { decay: 0.12 * p.duracion, attack: 0.15 * p.duracion, gain: 0.8, seed: p.seed, lowpass: 1400 * p.tono, highpass: 250 });
    return o;
  },
  // Continuos: ruido base (el filtro de cada superficie lo pone rolling.js)
  rodar: (p) => {
    const o = buffer(1.2);
    addNoise(o, { sustain: 1.2, decay: 1, attack: 0.001, gain: 0.8, seed: p.seed, lowpass: 1500 * p.tono });
    return makeLoop(o);
  },
  zumbido: (p) => {
    const o = buffer(2.2);
    addNoise(o, { sustain: 2.2, decay: 1, attack: 0.001, gain: 0.6, seed: p.seed, lowpass: 350 * p.tono });
    // Un "uuuu" lento que sube y baja (el aspa que pasa)
    for (let i = 0; i < o.length; i++) o[i] *= 0.6 + 0.4 * Math.sin((2 * Math.PI * i) / o.length);
    return makeLoop(o);
  },
  cinta: (p) => {
    const o = buffer(1.6);
    addNoise(o, { sustain: 1.6, decay: 1, attack: 0.001, gain: 0.6, seed: p.seed, lowpass: 500 * p.tono });
    for (let k = 0; k < 8; k++) addTone(o, { freq: 320 * p.tono, decay: 0.01, gain: 0.25, start: k * 0.2 }); // las juntas de la cinta
    return makeLoop(o);
  },
  // Prompt 22a: cascada (agua que cae): ruido ancho y suave con un "rumor" lento
  cascada: (p) => {
    const o = buffer(2.4);
    addNoise(o, { sustain: 2.4, decay: 1, attack: 0.001, gain: 0.7, seed: p.seed, lowpass: 2600 * p.tono, highpass: 180 });
    for (let i = 0; i < o.length; i++) o[i] *= 0.8 + 0.2 * Math.sin((4 * Math.PI * i) / o.length);
    return makeLoop(o);
  },
  // Interfaz
  clic: (p) => {
    const o = buffer(0.05 * p.duracion);
    addTone(o, { freq: 1500 * p.tono, decay: 0.008 * p.duracion, gain: 0.7 });
    return o;
  },
  chat: (p) => {
    const o = buffer(0.3 * p.duracion);
    addTone(o, { freq: noteFreq(7) * p.tono, decay: 0.06 * p.duracion, gain: 0.5, shape: 'triangle' });
    addTone(o, { freq: noteFreq(12) * p.tono, decay: 0.08 * p.duracion, gain: 0.5, start: 0.08 * p.duracion, shape: 'triangle' });
    return o;
  },
  tic: (p) => {
    const o = buffer(0.06 * p.duracion);
    addTone(o, { freq: 1000 * p.tono, decay: 0.012 * p.duracion, gain: 0.6 });
    return o;
  },
  ticAgudo: (p) => {
    const o = buffer(0.1 * p.duracion);
    addTone(o, { freq: 1900 * p.tono, decay: 0.02 * p.duracion, gain: 0.7, shape: 'triangle' });
    return o;
  },
  inicioHoyo: (p) => {
    const o = buffer(0.7 * p.duracion);
    [0, 4, 7].forEach((n, i) => addTone(o, { freq: noteFreq(n) * p.tono, decay: 0.14 * p.duracion, gain: 0.5, start: i * 0.12 * p.duracion, shape: 'triangle', attack: 0.01 }));
    return o;
  },
  resultados: (p) => {
    const o = buffer(1 * p.duracion);
    for (const n of [0, 4, 7]) addTone(o, { freq: noteFreq(n - 12) * p.tono, decay: 0.3 * p.duracion, gain: 0.3, shape: 'triangle', attack: 0.02 });
    for (const n of [5, 9, 12]) addTone(o, { freq: noteFreq(n - 12) * p.tono, decay: 0.35 * p.duracion, gain: 0.3, start: 0.3 * p.duracion, shape: 'triangle', attack: 0.02 });
    return o;
  },
  podio: (p) => {
    const o = buffer(2 * p.duracion);
    [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => addTone(o, { freq: noteFreq(n) * p.tono, decay: 0.15 * p.duracion, gain: 0.4, start: i * 0.13 * p.duracion, shape: 'soft-square', attack: 0.01 }));
    for (const n of [0, 4, 7, 12]) addTone(o, { freq: noteFreq(n) * p.tono, decay: 0.6 * p.duracion, gain: 0.25, start: 0.95 * p.duracion, shape: 'triangle', attack: 0.03 });
    lowpassInPlace(o, 3500);
    return o;
  },
};

export const SOUND_IDS = Object.keys(SOUND_SETTINGS);
export const VARIANTS = 3; // variantes de tono de cada sonido (que no suene siempre idéntico)

export function soundInfo(id) {
  const [label, bus, priority] = INFO[id];
  return { id, label, bus, priority, loop: LOOPS.has(id), ...SOUND_SETTINGS[id] };
}

// variant 0..VARIANTS-1: tono ±4 % y otra semilla de ruido
export function generateSound(id, variant = 0) {
  const s = SOUND_SETTINGS[id];
  const recipe = RECIPES[id];
  if (!s || !recipe) throw new Error(`No existe el sonido "${id}"`);
  const detune = LOOPS.has(id) ? 1 : [1, 0.96, 1.04][variant % 3];
  const data = recipe({ tono: s.tono * detune, duracion: s.duracion, seed: 1 + variant * 7919 + id.length * 131 });
  return finish(data, 0.9);
}

export { SAMPLE_RATE };
