// Cómo se ve cada tema de recorrido en las tarjetas de la sala: color e icono.
// Los ids son los de COURSE_THEMES (shared/courses/index.js). Los temas visuales (pradera, castillo,
// mazmorras) lo dicen en su clave `card` (prompt 15); 'mezcla' no es un tema visual, va aquí.

import { icons } from './icons.js';
import { THEMES } from '../themes/index.js';

const MIXED = { color: '#ffd23f', icon: icons.shield }; // dorado

export function courseLook(theme) {
  if (theme === 'mezcla') return MIXED;
  const card = (THEMES[theme] ?? THEMES.pradera).card;
  return { color: card.color, icon: icons[card.icon] };
}
