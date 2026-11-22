// Motor de sonido (prompt 21) con Web Audio. Lo único del audio que toca el navegador.
//
//   const audio = createAudioEngine()
//   audio.unlock()                        // con el primer clic (los navegadores no dejan sonar antes)
//   audio.setListener(posición, derecha)  // cada fotograma: la cámara
//   audio.play(id, { volume, rate, position, own })   // sonido corto (own = tuyo: volumen pleno)
//   const h = audio.loop(id)              // continuo: h.set({ volume, rate, position, filter }), h.stop()
//   audio.setVolume('general' | 'efectos' | 'musica' | 'interfaz', 0..1) / audio.toggleMute()
//   audio.regenerate(id)                  // tras cambiar sus deslizadores (F1 → Sonido)
//
// - Buses: general → efectos, interfaz y música, cada uno con su volumen.
// - Sonido posicional: lado izquierdo/derecho respecto a la cámara (StereoPanner) y volumen
//   1 / (1 + d / 6); a más de 40 m no suena.
// - Límite de voces: 24 en total (los continuos cuentan; ver voices.js).
// - Se suspende con la pestaña oculta. Sin Web Audio (Node, navegador antiguo) todo funciona en silencio.

import { createVoicePool, MAX_VOICES } from './voices.js';
import { SOUND_IDS, VARIANTS, generateSound, soundInfo, SAMPLE_RATE } from './sounds.js';

const FAR = 40; // m: más lejos no suena
const NEAR = 6; // m: a esta distancia, a la mitad
const MAX_LOOPS = 8;

export function createAudioEngine({ AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext } = {}) {
  let ctx = null;
  let buses = null;
  let muted = false;
  const volumes = { general: 1, efectos: 1, musica: 0.6, interfaz: 1 };
  const listener = { position: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 } };
  const pool = createVoicePool(MAX_VOICES);
  const loops = new Set();
  const cache = new Map(); // id → [AudioBuffer, …] (una por variante)
  const pending = [...SOUND_IDS]; // sonidos que aún no se han generado
  const listeners = new Set(); // quien quiere enterarse de que el audio ya va (la música)
  let variantCounter = 0;

  // Genera poco a poco, un sonido por rato libre: así no se congela la pantalla al empezar
  function generateLater() {
    if (!ctx || pending.length === 0) return;
    const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 16));
    idle(() => {
      const id = pending.shift();
      if (id && !cache.has(id)) buffersOf(id);
      generateLater();
    });
  }

  function buffersOf(id) {
    let list = cache.get(id);
    if (list) return list;
    list = [];
    for (let v = 0; v < VARIANTS; v++) {
      const data = generateSound(id, v);
      const b = ctx.createBuffer(1, data.length, SAMPLE_RATE);
      b.copyToChannel(data, 0);
      list.push(b);
      if (soundInfo(id).loop) break; // un continuo no necesita variantes
    }
    cache.set(id, list);
    return list;
  }

  function applyVolumes() {
    if (!buses) return;
    const now = ctx.currentTime;
    buses.general.gain.setTargetAtTime(muted ? 0 : volumes.general, now, 0.02);
    buses.efectos.gain.setTargetAtTime(volumes.efectos, now, 0.02);
    buses.interfaz.gain.setTargetAtTime(volumes.interfaz, now, 0.02);
    buses.musica.gain.setTargetAtTime(volumes.musica, now, 0.05);
  }

  function unlock() {
    if (!AudioContextClass) return false;
    if (!ctx) {
      try {
        ctx = new AudioContextClass();
      } catch {
        AudioContextClass = null;
        return false;
      }
      const general = ctx.createGain();
      general.connect(ctx.destination);
      buses = { general };
      for (const name of ['efectos', 'interfaz', 'musica']) {
        buses[name] = ctx.createGain();
        buses[name].connect(general);
      }
      applyVolumes();
      generateLater();
      // Pestaña oculta: se suspende (no gasta y no suena de fondo)
      globalThis.document?.addEventListener('visibilitychange', () => {
        if (document.hidden) ctx.suspend();
        else ctx.resume();
      });
      for (const fn of listeners) fn();
    }
    if (ctx.state === 'suspended' && !globalThis.document?.hidden) ctx.resume();
    return true;
  }

  // Volumen y lado de un sonido en `position` (null = sin posición: volumen pleno, en el centro)
  function spatial(position) {
    if (!position) return { gain: 1, pan: 0 };
    const dx = position.x - listener.position.x;
    const dy = position.y - listener.position.y;
    const dz = position.z - listener.position.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > FAR) return { gain: 0, pan: 0 };
    const side = d > 0.01 ? (dx * listener.right.x + dy * listener.right.y + dz * listener.right.z) / d : 0;
    const fade = d > FAR * 0.75 ? (FAR - d) / (FAR * 0.25) : 1; // se apaga suave al llegar al límite
    return { gain: fade / (1 + d / NEAR), pan: Math.max(-0.85, Math.min(0.85, side * 0.85)) };
  }

  function play(id, { volume = 1, rate = 1, position = null, own = false } = {}) {
    if (!ctx || ctx.state !== 'running' || muted) return false;
    const info = soundInfo(id);
    const place = own ? { gain: 1, pan: 0 } : spatial(position);
    const gainValue = info.volumen * volume * place.gain;
    if (gainValue < 0.01) return false;
    pool.max = MAX_VOICES - loops.size;
    const list = buffersOf(id);
    const source = ctx.createBufferSource();
    source.buffer = list[variantCounter++ % list.length];
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    const panner = ctx.createStereoPanner?.();
    source.connect(gain);
    if (panner) {
      panner.pan.value = place.pan;
      gain.connect(panner).connect(buses[info.bus]);
    } else gain.connect(buses[info.bus]);
    const voice = {
      weight: info.priority * gainValue,
      stop: () => {
        try {
          source.stop();
        } catch {
          // ya había terminado
        }
      },
    };
    if (!pool.add(voice)) return false;
    source.onended = () => pool.remove(voice);
    source.start();
    return true;
  }

  // Sonido continuo: empieza callado; quien lo usa le va poniendo volumen, tono, posición y filtro
  function loop(id) {
    const silent = { set() {}, stop() {}, active: false };
    if (!ctx || loops.size >= MAX_LOOPS) return silent;
    const info = soundInfo(id);
    const source = ctx.createBufferSource();
    source.buffer = buffersOf(id)[0];
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 20000;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner?.();
    source.connect(filter).connect(gain);
    if (panner) gain.connect(panner).connect(buses[info.bus]);
    else gain.connect(buses[info.bus]);
    source.start();
    const handle = {
      active: true,
      set({ volume = 0, rate = 1, position = null, own = false, filter: f = null }) {
        const now = ctx.currentTime;
        const place = own ? { gain: 1, pan: 0 } : spatial(position);
        gain.gain.setTargetAtTime(muted ? 0 : info.volumen * volume * place.gain, now, 0.05);
        source.playbackRate.setTargetAtTime(rate, now, 0.05);
        if (panner) panner.pan.setTargetAtTime(place.pan, now, 0.05);
        if (f) {
          if (filter.type !== f.type) filter.type = f.type;
          filter.frequency.setTargetAtTime(f.freq, now, 0.05);
          filter.Q.value = f.q ?? 0.7;
        }
      },
      stop() {
        if (!handle.active) return;
        handle.active = false;
        loops.delete(handle);
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        setTimeout(() => {
          try {
            source.stop();
          } catch {
            // ya parado
          }
          source.disconnect();
        }, 250);
      },
    };
    loops.add(handle);
    return handle;
  }

  return {
    unlock,
    play,
    loop,
    get available() {
      return Boolean(AudioContextClass);
    },
    get running() {
      return Boolean(ctx && ctx.state === 'running');
    },
    get context() {
      return ctx;
    },
    get musicBus() {
      return buses?.musica ?? null;
    },
    onReady(fn) {
      listeners.add(fn);
      if (ctx) fn();
    },
    setListener(position, right) {
      listener.position = position;
      listener.right = right;
    },
    setVolume(bus, value) {
      volumes[bus] = Math.max(0, Math.min(1, value));
      applyVolumes();
    },
    toggleMute() {
      muted = !muted;
      applyVolumes();
      return muted;
    },
    get muted() {
      return muted;
    },
    regenerate(id) {
      cache.delete(id);
    },
    get voices() {
      return pool.size + loops.size;
    },
  };
}
