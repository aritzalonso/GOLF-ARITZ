// Registro de temas visuales. El campo "tema" de cada hoyo dice cuál usar.

import pradera from './pradera.js';

const THEMES = { pradera };

export function getTheme(name) {
  if (!THEMES[name]) console.warn(`Tema "${name}" desconocido: se usa "pradera"`);
  return THEMES[name] ?? pradera;
}
