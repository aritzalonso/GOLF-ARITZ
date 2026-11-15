// Niveles de calidad gráfica. La elegida se guarda en el navegador (localStorage) para la
// próxima vez. Casi todo se puede cambiar en vivo; el antialias solo al recargar la página.
// textureSize: lado (px) de las texturas del suelo, paredes y roca (se redibujan al cambiarlo).

import { settings } from './settings.js';

export const QUALITY_PRESETS = {
  baja: { shadowMapSize: 1024, shadowRadius: 1, maxPixelRatio: 1, antialias: false, vegetation: 0.35, clouds: 4, textureSize: 256 },
  media: { shadowMapSize: 2048, shadowRadius: 3, maxPixelRatio: 1.5, antialias: true, vegetation: 0.7, clouds: 9, textureSize: 512 },
  alta: { shadowMapSize: 4096, shadowRadius: 3, maxPixelRatio: 2, antialias: true, vegetation: 1, clouds: 14, textureSize: 1024 },
};

const STORAGE_KEY = 'golf.calidad';

// Calidad guardada (si la hay y es válida) o la de settings.js
export function loadQuality() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved in QUALITY_PRESETS) settings.QUALITY = saved;
  } catch {
    // Sin acceso a localStorage (modo privado, etc.): se usa la de settings.js
  }
  if (!(settings.QUALITY in QUALITY_PRESETS)) settings.QUALITY = 'media';
  return QUALITY_PRESETS[settings.QUALITY];
}

export function saveQuality(name) {
  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // No pasa nada si no se puede guardar
  }
}
