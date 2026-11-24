// Ajustes de la sala (los elige el anfitrión). El mismo esquema lo usan el servidor (para validar)
// y el cliente (para dibujar el panel de ajustes de la sala).
//
// soon: aún no tiene efecto en el juego (se muestra con la etiqueta "próximamente").

import { COURSES, isCourseAvailable } from './courses/index.js';

export const LOBBY_SETTINGS = {
  maxStrokes: { label: 'Golpes máximos por hoyo', type: 'number', default: 15, min: 5, max: 30, step: 1 },
  holeTime: { label: 'Tiempo por hoyo', type: 'number', default: 180, min: 60, max: 300, step: 15 },
  ballCollision: { label: 'Colisión entre bolas', type: 'boolean', default: true }, // prompt 20
  resetPenalty: { label: 'Penalización al reiniciar bola', type: 'boolean', default: false },
  course: { label: 'Recorrido', type: 'course', default: 'pradera' },
};

export function defaultLobbySettings() {
  return Object.fromEntries(Object.entries(LOBBY_SETTINGS).map(([name, spec]) => [name, spec.default]));
}

// Comprueba un cambio parcial de ajustes. Devuelve { ok: true, settings } con los valores nuevos o
// { ok: false, error } en cuanto uno no es válido (y entonces no se cambia ninguno)
export function validateLobbySettings(changes) {
  if (typeof changes !== 'object' || changes === null) return { ok: false, error: 'Ajustes no válidos' };
  const settings = {};
  for (const [name, value] of Object.entries(changes)) {
    // Object.hasOwn: que 'constructor' o '__proto__' no cuenten como ajustes (vendrían de Object)
    const spec = Object.hasOwn(LOBBY_SETTINGS, name) ? LOBBY_SETTINGS[name] : null;
    if (!spec) return { ok: false, error: `El ajuste "${name}" no existe` };
    if (spec.type === 'number') {
      const valid = Number.isInteger(value) && value >= spec.min && value <= spec.max && (value - spec.min) % spec.step === 0;
      if (!valid) return { ok: false, error: `${spec.label}: tiene que estar entre ${spec.min} y ${spec.max}` };
    } else if (spec.type === 'boolean') {
      if (typeof value !== 'boolean') return { ok: false, error: `${spec.label}: tiene que ser sí o no` };
    } else if (spec.type === 'course') {
      if (typeof value !== 'string' || !Object.hasOwn(COURSES, value)) return { ok: false, error: 'Ese recorrido no existe' };
      if (!isCourseAvailable(COURSES[value])) return { ok: false, error: 'Ese recorrido aún no está disponible' };
    }
    settings[name] = value;
  }
  return { ok: true, settings };
}

// "3:00"
export const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
