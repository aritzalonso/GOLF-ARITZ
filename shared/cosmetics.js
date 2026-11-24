// Catálogo de cosméticos de la bola (prompt 25): dibujos, gorros y estelas. Es SOLO visual: no toca la física ni
// las reglas. Lo usan el servidor (valida los ids) y el cliente (pantalla de personalización y dibujo).
//
// Cada cosmético: { id, nombre, bloqueado?: { premio, texto } }. Los que llevan `bloqueado` son premios: se ganan
// jugando (ver awards.js). Lo que cada jugador lleva puesto: { dibujo, gorro, estela }.

export const CATEGORIES = ['dibujo', 'gorro', 'estela'];

export const COSMETICS = {
  dibujo: [
    { id: 'lisa', nombre: 'Lisa' },
    { id: 'rayas', nombre: 'Rayas' },
    { id: 'lunares', nombre: 'Lunares' },
    { id: 'estrellas', nombre: 'Estrellas' },
    { id: 'cuadros', nombre: 'Cuadros' },
    { id: 'espiral', nombre: 'Espiral' },
    { id: 'carita', nombre: 'Carita' },
    { id: 'mitades', nombre: 'Medio y medio' },
  ],
  gorro: [
    { id: 'ninguno', nombre: 'Ninguno' },
    { id: 'gorra', nombre: 'Gorra' },
    { id: 'copa', nombre: 'Sombrero de copa' },
    { id: 'vaquero', nombre: 'Sombrero de vaquero' },
    { id: 'mago', nombre: 'Gorro de mago' },
    { id: 'caballero', nombre: 'Casco de caballero' },
    { id: 'vikingo', nombre: 'Casco vikingo' },
    { id: 'pirata', nombre: 'Sombrero pirata' },
    { id: 'chef', nombre: 'Gorro de chef' },
    { id: 'lana', nombre: 'Gorro de lana' },
    { id: 'fiesta', nombre: 'Cucurucho de fiesta' },
    { id: 'helice', nombre: 'Hélice' },
    { id: 'flor', nombre: 'Flor' },
    { id: 'orejas', nombre: 'Diadema de orejas' },
    // Premios
    { id: 'corona', nombre: 'Corona dorada', bloqueado: { premio: 'corona', texto: 'Gana una partida' } },
    { id: 'aureola', nombre: 'Aureola', bloqueado: { premio: 'aureola', texto: 'Haz un hoyo en uno' } },
    { id: 'bufon', nombre: 'Gorro de bufón', bloqueado: { premio: 'bufon', texto: 'Queda el último en una partida' } },
    { id: 'medalla', nombre: 'Medalla del atajo', bloqueado: { premio: 'medalla', texto: 'Emboca usando un atajo' } },
  ],
  estela: [
    { id: 'normal', nombre: 'Normal' },
    { id: 'ninguna', nombre: 'Ninguna' },
    { id: 'arcoiris', nombre: 'Arcoíris' },
    { id: 'estrellas', nombre: 'Estrellas' },
    { id: 'fuego', nombre: 'Fuego' },
    { id: 'burbujas', nombre: 'Burbujas' },
    { id: 'hojas', nombre: 'Hojas' },
    { id: 'chispas', nombre: 'Chispas' },
    // Premio
    { id: 'dorada', nombre: 'Estela dorada', bloqueado: { premio: 'estelaDorada', texto: 'Termina un recorrido por debajo del par' } },
  ],
};

export const DEFAULT_COSMETICS = Object.freeze({ dibujo: 'lisa', gorro: 'ninguno', estela: 'normal' });
export const defaultCosmetics = () => ({ ...DEFAULT_COSMETICS });

// Premios que existen (los ids de `bloqueado.premio`)
export const AWARD_NAMES = {
  corona: 'Corona dorada',
  aureola: 'Aureola',
  estelaDorada: 'Estela dorada',
  bufon: 'Gorro de bufón',
  medalla: 'Medalla del atajo',
};

// El cosmético, o null si no existe en esa categoría. Object.hasOwn: 'constructor' o '__proto__' no cuentan
export function findCosmetic(category, id) {
  if (typeof category !== 'string' || !Object.hasOwn(COSMETICS, category) || typeof id !== 'string') return null;
  return COSMETICS[category].find((c) => c.id === id) ?? null;
}

// Premio que hace falta para llevarlo puesto (o null si es libre o no existe)
export const awardNeeded = (category, id) => findCosmetic(category, id)?.bloqueado?.premio ?? null;

// ¿Es un objeto { dibujo, gorro, estela } con ids que existen? Devuelve { ok, error?, cosmeticos? } (copia limpia).
// Lo que falta se rellena con el valor por defecto
export function validateCosmetics(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ok: false, error: 'Cosméticos no válidos' };
  const result = {};
  for (const category of CATEGORIES) {
    const id = Object.hasOwn(data, category) ? data[category] : DEFAULT_COSMETICS[category];
    if (!findCosmetic(category, id)) return { ok: false, error: `Ese ${category} no existe` };
    result[category] = id;
  }
  return { ok: true, cosmeticos: result };
}

// Los ids de premio que dice tener el cliente: solo los textos que existen (lo demás se ignora)
export const cleanUnlocked = (list) => (Array.isArray(list) ? list.filter((a) => typeof a === 'string' && Object.hasOwn(AWARD_NAMES, a)) : []);

// Primer premio que hace falta y no está en la lista de desbloqueados (o null si están todos)
export function missingAward(cosmeticos, unlocked) {
  const owned = new Set(cleanUnlocked(unlocked));
  for (const category of CATEGORIES) {
    const award = awardNeeded(category, cosmeticos[category]);
    if (award && !owned.has(award)) return award;
  }
  return null;
}

// Cosméticos al azar, solo entre lo desbloqueado. random: () => [0, 1)
export function randomCosmetics(unlocked = [], random = Math.random) {
  const owned = new Set(cleanUnlocked(unlocked));
  const result = {};
  for (const category of CATEGORIES) {
    const free = COSMETICS[category].filter((c) => !c.bloqueado || owned.has(c.bloqueado.premio));
    result[category] = free[Math.floor(random() * free.length)].id;
  }
  return result;
}
