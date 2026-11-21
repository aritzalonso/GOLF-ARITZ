// Preferencias del jugador (prompt 19), guardadas en este navegador (localStorage) para la próxima vez.
// Todo con try/catch: sin almacenamiento (modo privado…) se usan los valores por defecto en memoria.
// La calidad gráfica se guarda aparte (quality.js), como antes.

const STORAGE_KEY = 'golf.opciones';

export const DEFAULT_PREFERENCES = {
  modoGolpe: 'clasico', // 'clasico' (el palo sigue al ratón) | 'alternativo' (tirar y soltar)
  sensCamara: 1, // multiplicador de la sensibilidad de la cámara (0,25–3)
  sensPalo: 1, // multiplicador de la sensibilidad del palo en el modo clásico (0,25–3)
  invertirY: false, // invertir el eje vertical de la cámara
  mostrarFuerza: true, // enseñar un momento la fuerza dada tras cada golpe ("62 %")
  ayudaClasicoVista: false, // ya se ha enseñado el aviso del golpe clásico
};

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// Comprueba lo leído (puede ser de una versión anterior o estar mal) y rellena lo que falte
function sanitize(raw) {
  const p = { ...DEFAULT_PREFERENCES };
  if (!raw || typeof raw !== 'object') return p;
  if (raw.modoGolpe === 'clasico' || raw.modoGolpe === 'alternativo') p.modoGolpe = raw.modoGolpe;
  if (Number.isFinite(raw.sensCamara)) p.sensCamara = clamp(raw.sensCamara, 0.25, 3);
  if (Number.isFinite(raw.sensPalo)) p.sensPalo = clamp(raw.sensPalo, 0.25, 3);
  for (const key of ['invertirY', 'mostrarFuerza', 'ayudaClasicoVista']) if (typeof raw[key] === 'boolean') p[key] = raw[key];
  return p;
}

function load() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

// El objeto que lee todo el cliente (se cambia en su sitio, así nadie se queda con una copia vieja)
export const preferences = load();

export function savePreferences(changes = {}) {
  Object.assign(preferences, sanitize({ ...preferences, ...changes }));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // No pasa nada si no se puede guardar: vale para esta sesión
  }
}
