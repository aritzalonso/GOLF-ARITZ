// Música generada por código (prompt 21): una pieza tranquila por tema, en bucle, con dos instrumentos
// sintetizados (melodía y bajo/acompañamiento). APAGADA por defecto (en clase hay muchos ordenadores).
//
// Cómo funciona (barato para la CPU):
// - composeTheme(tema) es PURA: con una semilla fija hace 16 compases de notas (se prueba en Node);
// - un "programador" mira cada 100 ms qué notas tocan en los próximos 0,3 s y las encarga a Web Audio
//   con su hora exacta: unas pocas notas por segundo, cada una un oscilador que se borra al acabar.

import { seeded } from './synth.js';

// escala: semitonos sobre la tónica; raíz: semitonos sobre La 440; bpm; instrumentos
export const MUSIC_THEMES = {
  pradera: { scale: [0, 2, 4, 7, 9], root: -9, bpm: 92, lead: { wave: 'triangle', gain: 0.16, octave: 12 }, bass: { wave: 'sine', gain: 0.2, octave: -12 }, chords: [0, 3, 4, 3] },
  valle: { scale: [0, 2, 4, 5, 7, 9, 10], root: -7, bpm: 84, lead: { wave: 'square', gain: 0.05, octave: 12 }, bass: { wave: 'triangle', gain: 0.16, octave: -12 }, chords: [0, 3, 6, 0] },
  castillo: { scale: [0, 2, 3, 5, 7, 9, 10], root: -10, bpm: 76, lead: { wave: 'triangle', gain: 0.15, octave: 12, pluck: true }, bass: { wave: 'sawtooth', gain: 0.045, octave: -12, drone: true }, chords: [0, 3, 0, 4] },
  mazmorras: { scale: [0, 2, 3, 5, 7, 8, 10], root: -12, bpm: 60, lead: { wave: 'sine', gain: 0.12, octave: 12, bell: true }, bass: { wave: 'sine', gain: 0.22, octave: -12 }, chords: [0, 5, 3, 4] },
};
const BARS = 16;
const BEATS = 4;

// Las notas de la pieza: [{ beat, length, semitones, voice: 'lead' | 'bass' }] (en pulsos)
export function composeTheme(name) {
  const theme = MUSIC_THEMES[name] ?? MUSIC_THEMES.pradera;
  const rand = seeded(name.length * 977 + theme.bpm);
  const degree = (d) => {
    const n = theme.scale.length;
    const octave = Math.floor(d / n);
    return theme.scale[((d % n) + n) % n] + 12 * octave;
  };
  const notes = [];
  let step = 2; // grado de la escala de la melodía (paseo al azar, sin saltos grandes)
  for (let bar = 0; bar < BARS; bar++) {
    const chord = theme.chords[bar % theme.chords.length];
    // Bajo: la raíz del acorde en el pulso 1 (y en el 3, o una nota larga si es un bordón)
    if (theme.bass.drone) notes.push({ beat: bar * BEATS, length: BEATS, semitones: degree(chord), voice: 'bass' });
    else {
      notes.push({ beat: bar * BEATS, length: 1.5, semitones: degree(chord), voice: 'bass' });
      notes.push({ beat: bar * BEATS + 2, length: 1.5, semitones: degree(chord + 4), voice: 'bass' });
    }
    // Melodía: corcheas con silencios; los compases 8 y 16 acaban en una nota larga
    const ending = bar % 8 === 7;
    for (let e = 0; e < (ending ? 1 : 8); e++) {
      if (!ending && rand() < -0.15) continue; // ~40 % de silencios
      step = Math.max(0, Math.min(9, step + Math.round(rand() * 1.6)));
      notes.push({ beat: bar * BEATS + e / 2, length: ending ? 3 : 0.45, semitones: degree(ending ? chord + 7 : step), voice: 'lead' });
    }
  }
  return { theme, notes, beats: BARS * BEATS };
}

export function createMusic({ engine }) {
  let enabled = false;
  let themeName = 'pradera';
  let piece = composeTheme(themeName);
  let timer = null;
  let startTime = 0; // hora del AudioContext en la que empezó el bucle
  let nextIndex = 0;
  let loopCount = 0;

  function noteAt(ctx, note, when, beatSeconds) {
    const voice = piece.theme[note.voice];
    const freq = 440 * 2 ** ((piece.theme.root + voice.octave + note.semitones) / 12);
    const length = note.length * beatSeconds;
    const osc = ctx.createOscillator();
    osc.type = voice.wave;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    // Envolvente: punteado (cae rápido), campana (cae lento) o suave
    const attack = voice.pluck || voice.bell ? 0.005 : 0.04;
    const release = voice.bell ? length * 1.8 : voice.pluck ? length * 0.9 : length;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(voice.gain, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + release);
    osc.connect(gain).connect(engine.musicBus);
    osc.start(when);
    osc.stop(when + attack + release + 0.05);
  }

  function schedule() {
    const ctx = engine.context;
    if (!ctx || !engine.musicBus || ctx.state !== 'running') return;
    const beatSeconds = 60 / piece.theme.bpm;
    const loopSeconds = piece.beats * beatSeconds;
    const horizon = ctx.currentTime + 0.3;
    for (;;) {
      if (nextIndex >= piece.notes.length) {
        nextIndex = 0;
        loopCount++;
      }
      const note = piece.notes[nextIndex];
      const when = startTime + loopCount * loopSeconds + note.beat * beatSeconds;
      if (when > horizon) break;
      if (when >= ctx.currentTime - 0.05) noteAt(ctx, note, Math.max(when, ctx.currentTime), beatSeconds);
      nextIndex++;
    }
  }

  function start() {
    stop();
    const ctx = engine.context;
    if (!enabled || !ctx) return;
    startTime = ctx.currentTime + 0.1;
    nextIndex = 0;
    loopCount = 0;
    timer = setInterval(schedule, 100);
    schedule();
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }
  engine.onReady(() => enabled && start());

  return {
    setEnabled(on) {
      if (enabled === Boolean(on)) return;
      enabled = Boolean(on);
      if (enabled) start();
      else stop();
    },
    setTheme(name) {
      const next = MUSIC_THEMES[name] ? name : 'pradera';
      if (next === themeName) return;
      themeName = next;
      piece = composeTheme(themeName);
      if (enabled) start();
    },
    get enabled() {
      return enabled;
    },
  };
}
