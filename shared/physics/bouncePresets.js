// Presets de rebote (prompt 20b, F1 → Rebote). Sin DOM ni Node.
//
// Solo tocan las paredes del recorrido (WALL_RESTITUTION y WALL_FRICTION, aparte de su material:
// madera y piedra también son suelos) y el umbral de rebote; los suelos se quedan como están (las
// caídas ya se parecen a las de verdad). "Actual" son exactamente los valores de constants.js: el juego arranca
// siempre con él, y las rutas y ventanas de los hoyos están medidas con él.
//
// - Realista: rebote de pared 0,6, poco rozamiento con la pared, umbral bajo (no se "pega" a la pared
//   en los choques rasantes y lentos), uniones limpias y SIN recolocar el giro: efecto billar de
//   verdad (tras rebotar, el giro viejo curva un poco la bola hacia la pared).
// - Golf It: el umbral de Golf It! (0,5 m/s), rebote medio (0,5), uniones limpias y el giro casi
//   recolocado (0,75: la bola sigue casi recta tras el rebote).

import * as constants from '../constants.js';

const KEYS = ['BOUNCE_THRESHOLD', 'WALL_RESTITUTION', 'WALL_FRICTION', 'WALL_SPIN_ALIGN', 'WALL_JOINT_FIX'];

export const BOUNCE_PRESETS = {
  // −1 en WALL_RESTITUTION / WALL_FRICTION = el del material de la pared (madera 0,6 / 0,1; piedra
  // 0,55 / 0,6), como siempre
  // Prompt 20c: el de siempre con las uniones de pared limpias (WALL_JOINT_FIX = 1)
  actual: { nombre: 'Actual (uniones limpias)', values: Object.fromEntries(KEYS.map((key) => [key, constants[key]])) },
  realista: {
    nombre: 'Realista',
    values: { BOUNCE_THRESHOLD: 0.1, WALL_RESTITUTION: 0.6, WALL_FRICTION: 0.05, WALL_SPIN_ALIGN: 0, WALL_JOINT_FIX: 1 },
  },
  golfit: {
    nombre: 'Golf It',
    values: { BOUNCE_THRESHOLD: 0.5, WALL_RESTITUTION: 0.5, WALL_FRICTION: 0.1, WALL_SPIN_ALIGN: 0.75, WALL_JOINT_FIX: 1 },
  },
};

// Pone el preset en params (no llama a applyParams: eso lo hace quien lo usa). false si no existe
export function applyBouncePreset(params, name) {
  const preset = BOUNCE_PRESETS[name];
  if (!preset) return false;
  Object.assign(params, preset.values);
  return true;
}

// ¿Qué preset coincide con estos parámetros? (o null si se han tocado a mano)
export function currentBouncePreset(params) {
  for (const [name, preset] of Object.entries(BOUNCE_PRESETS)) {
    if (Object.entries(preset.values).every(([key, value]) => params[key] === value)) return name;
  }
  return null;
}

// Texto para pegar en constants.js (mismo formato que "Copiar constantes" del panel)
export function bouncePresetConstants(name) {
  const preset = BOUNCE_PRESETS[name];
  if (!preset) return '';
  const lines = [`// Preset de rebote "${preset.nombre}" (prompt 20b)`];
  for (const [key, value] of Object.entries(preset.values)) lines.push(`export const ${key} = ${value};`);
  return lines.join(String.fromCharCode(10));
}
