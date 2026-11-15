// Cómo se ve cada tema de recorrido en las tarjetas de la sala: color e icono.
// Los ids son los de COURSE_THEMES (shared/courses/index.js).

import { icons } from './icons.js';

export const COURSE_LOOKS = {
  pradera: { color: '#5ee27a', icon: icons.leaf }, // verde
  castillo: { color: '#9fb4cc', icon: icons.castle }, // gris azulado
  mazmorras: { color: '#a97be0', icon: icons.torch }, // morado oscuro
  mezcla: { color: '#ffd23f', icon: icons.shield }, // dorado
};

export const courseLook = (theme) => COURSE_LOOKS[theme] ?? COURSE_LOOKS.pradera;
