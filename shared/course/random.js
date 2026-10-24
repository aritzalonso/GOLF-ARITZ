// Números "aleatorios" deterministas: con la misma semilla salen siempre los mismos, en el
// cliente y en el servidor. Así el terreno y la decoración de un hoyo son siempre iguales.
// (No se usa Math.random, que da algo distinto cada vez.)

// Convierte un texto (por ejemplo el id del hoyo) en una semilla numérica (hash FNV-1a)
export function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Generador de números entre 0 y 1 a partir de una semilla (algoritmo mulberry32)
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ruido de valor 2D: una función (x, z) → 0..1 que cambia suavemente.
// En cada punto entero de una cuadrícula hay un valor "aleatorio" fijo y entre medias se
// interpola con una curva suave.
export function createNoise2D(seed) {
  const valueAt = (ix, iz) => {
    let h = seed ^ Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t) => t * t * (3 - 2 * t);

  return function noise(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const sx = smooth(x - ix);
    const sz = smooth(z - iz);
    const top = valueAt(ix, iz) + (valueAt(ix + 1, iz) - valueAt(ix, iz)) * sx;
    const bottom = valueAt(ix, iz + 1) + (valueAt(ix + 1, iz + 1) - valueAt(ix, iz + 1)) * sx;
    return top + (bottom - top) * sz;
  };
}

// Suma de varias capas de ruido (cada una el doble de fina y la mitad de fuerte): da formas más
// naturales. Resultado entre 0 y 1.
export function fractalNoise(noise, x, z, octaves = 3) {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * frequency, z * frequency) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}
