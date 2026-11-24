// Identidad del jugador en este navegador:
// - Preferencias (nombre y color) en localStorage: se recuerdan para la próxima vez.
// - Llave de reconexión en sessionStorage: es de esta PESTAÑA. Así dos pestañas del mismo
//   ordenador son dos jugadores distintos, pero al recargar la página se recupera el jugador.
//   Si el almacenamiento no está disponible (modo privado, bloqueado…), se guarda en memoria.

const PREFS_KEY = 'aritzgolf.preferencias';
const SESSION_KEY = 'aritzgolf.llave';
const JOINED_KEY = 'aritzgolf.dentro'; // si esta pestaña ya había entrado en la sala

let memoryKey = null;
let memoryJoined = false;

export function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    return { nombre: typeof saved?.nombre === 'string' ? saved.nombre : '', color: typeof saved?.color === 'string' ? saved.color : null };
  } catch {
    return { nombre: '', color: null };
  }
}

export function savePreferences({ nombre, color }) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ nombre, color }));
  } catch {
    // sin almacenamiento: no pasa nada, la próxima vez se vuelve a escribir
  }
}

function randomKey() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Llave de esta pestaña (la crea la primera vez)
export function sessionKey() {
  try {
    let key = sessionStorage.getItem(SESSION_KEY);
    if (!key) {
      key = randomKey();
      sessionStorage.setItem(SESSION_KEY, key);
    }
    return key;
  } catch {
    memoryKey ??= randomKey();
    return memoryKey;
  }
}

// Llave nueva (si el servidor dice que la nuestra ya la usa otra pestaña: pasa al duplicarla)
export function renewSessionKey() {
  const key = randomKey();
  try {
    sessionStorage.setItem(SESSION_KEY, key);
  } catch {
    memoryKey = key;
  }
  return key;
}

// ¿Esta pestaña ya había entrado? (al recargar, se vuelve a entrar sola con la misma llave)
export function hasJoined() {
  try {
    return sessionStorage.getItem(JOINED_KEY) === '1';
  } catch {
    return memoryJoined;
  }
}

export function setJoined(joined) {
  memoryJoined = joined;
  try {
    if (joined) sessionStorage.setItem(JOINED_KEY, '1');
    else sessionStorage.removeItem(JOINED_KEY);
  } catch {
    // en memoria basta
  }
}

// --- Prompt 25: lo que lleva puesta la bola (dibujo, gorro y estela) y los premios ganados ---
// Se recuerdan en este navegador (localStorage con try/catch; sin almacenamiento, en memoria)

import { defaultCosmetics, validateCosmetics, cleanUnlocked } from '@shared/cosmetics.js';

const COSMETICS_KEY = 'aritzgolf.cosmeticos';
const AWARDS_KEY = 'aritzgolf.premios';
let memoryCosmetics = null;
let memoryAwards = [];

export function loadCosmetics() {
  try {
    const result = validateCosmetics(JSON.parse(localStorage.getItem(COSMETICS_KEY) ?? 'null') ?? {});
    return result.ok ? result.cosmeticos : defaultCosmetics();
  } catch {
    return memoryCosmetics ?? defaultCosmetics();
  }
}

export function saveCosmetics(cosmeticos) {
  memoryCosmetics = { ...cosmeticos };
  try {
    localStorage.setItem(COSMETICS_KEY, JSON.stringify(cosmeticos));
  } catch {
    // en memoria basta
  }
}

// Premios ganados (ids de AWARD_NAMES)
export function loadAwards() {
  try {
    return cleanUnlocked(JSON.parse(localStorage.getItem(AWARDS_KEY) ?? '[]'));
  } catch {
    return [...memoryAwards];
  }
}

export function saveAwards(list) {
  memoryAwards = [...list];
  try {
    localStorage.setItem(AWARDS_KEY, JSON.stringify(list));
  } catch {
    // en memoria basta
  }
}
