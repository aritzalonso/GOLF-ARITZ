// Límite de voces (prompt 21): como mucho `max` sonidos a la vez. Si llega otro y no cabe, se corta el
// que menos importa (prioridad × volumen); si el nuevo importa todavía menos, no suena. Lógica pura,
// sin Web Audio (se prueba en Node).
//
//   const pool = createVoicePool(24)
//   pool.add({ weight, stop() })  → true si suena (y quizá ha cortado a otra), false si no cabe
//   pool.remove(voz)               (cuando termina sola)
//   pool.size / pool.max           (max se puede cambiar: el motor deja sitio a los sonidos continuos)

export const MAX_VOICES = 24;

export function createVoicePool(max = MAX_VOICES) {
  const voices = new Set();
  let limit = max;

  function add(voice) {
    while (voices.size >= limit) {
      let lowest = null;
      for (const v of voices) if (!lowest || v.weight < lowest.weight) lowest = v;
      if (!lowest || lowest.weight > voice.weight) return false; // la nueva es la menos importante
      voices.delete(lowest);
      lowest.stop();
    }
    if (limit <= 0) return false;
    voices.add(voice);
    return true;
  }

  return {
    add,
    remove: (voice) => voices.delete(voice),
    clear() {
      for (const v of voices) v.stop();
      voices.clear();
    },
    get size() {
      return voices.size;
    },
    get max() {
      return limit;
    },
    set max(n) {
      limit = Math.max(0, n);
    },
  };
}
