// Sonido de rodar (prompt 21): un ruido continuo por bola que rueda, calculado en el cliente con lo que
// se ve (posiciones interpoladas de las instantáneas): no hace falta red.
// - volumen y tono suben con la velocidad;
// - el filtro cambia con el material del suelo (course.materialAt): césped suave, arena áspera, piedra y
//   madera más secas, hielo agudo;
// - solo si va pegada al suelo (sin velocidad vertical) y como mucho las 4 bolas más cercanas.

const MAX_ROLLING = 4;
const MIN_SPEED = 0.25; // m/s: más despacio no se oye

// Filtro de cada superficie (Web Audio BiquadFilter)
const SURFACE_FILTERS = {
  cesped: { type: 'lowpass', freq: 700, q: 0.7, gain: 0.8 },
  alfombra: { type: 'lowpass', freq: 500, q: 0.7, gain: 0.6 },
  arena: { type: 'bandpass', freq: 1900, q: 0.8, gain: 1.1 },
  piedra: { type: 'bandpass', freq: 1300, q: 1.1, gain: 0.9 },
  madera: { type: 'bandpass', freq: 900, q: 1.3, gain: 0.9 },
  hielo: { type: 'highpass', freq: 2600, q: 0.7, gain: 0.7 },
  goma: { type: 'lowpass', freq: 420, q: 0.8, gain: 0.7 },
  nieve: { type: 'lowpass', freq: 380, q: 0.7, gain: 0.6 },
  tubo: { type: 'bandpass', freq: 650, q: 2, gain: 1 },
};
export const rollingFilter = (material) => SURFACE_FILTERS[material] ?? SURFACE_FILTERS.cesped;

export function createRolling({ engine, course }) {
  const balls = new Map(); // id → { last, speed, vy, handle }

  // sample: Map id → { position, oculta, embocada } (de snapshotBuffer); listener: posición de la cámara
  function update(sample, dt, listener, myId) {
    if (dt <= 0) return;
    const candidates = [];
    for (const [id, ball] of sample) {
      let state = balls.get(id);
      if (!state) balls.set(id, (state = { last: ball.position.clone(), speed: 0, vy: 0, handle: null }));
      const dx = ball.position.x - state.last.x;
      const dy = ball.position.y - state.last.y;
      const dz = ball.position.z - state.last.z;
      state.last.copy(ball.position);
      // Suavizado: la velocidad por fotograma salta un poco con la interpolación
      const k = Math.min(1, dt * 12);
      state.speed += (Math.hypot(dx, dz) / dt - state.speed) * k;
      state.vy += (dy / dt - state.vy) * k;
      const rolling = !ball.oculta && !ball.embocada && state.speed > MIN_SPEED && Math.abs(state.vy) < 0.6 && state.speed < 30;
      if (rolling) candidates.push({ id, state, position: ball.position, distance: ball.position.distanceTo(listener) });
    }
    // Las más cercanas (la tuya siempre)
    candidates.sort((a, b) => (a.id === myId ? -1 : b.id === myId ? 1 : a.distance - b.distance));
    const chosen = new Set(candidates.slice(0, MAX_ROLLING).map((c) => c.id));
    for (const [id, state] of balls) {
      if (!sample.has(id) || !chosen.has(id)) {
        state.handle?.stop();
        state.handle = null;
        if (!sample.has(id)) balls.delete(id);
      }
    }
    for (const c of candidates) {
      if (!chosen.has(c.id)) continue;
      c.state.handle ??= engine.loop('rodar');
      const filter = rollingFilter(course.materialAt(c.position.x, c.position.z));
      const speed = c.state.speed;
      c.state.handle.set({
        volume: Math.min(1, (speed / 6) ** 0.8) * filter.gain,
        rate: 0.6 + Math.min(speed, 10) * 0.09,
        position: c.position,
        own: c.id === myId,
        filter,
      });
    }
  }

  function dispose() {
    for (const state of balls.values()) state.handle?.stop();
    balls.clear();
  }

  return { update, dispose };
}
