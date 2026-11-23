// Registro de temas visuales. Un hoyo dice su tema con `tema: 'pradera'`.
// Para crear uno: copiar pradera.js con TODAS sus claves, cambiar valores y añadirlo aquí
// (npm run check:themes comprueba que no le falte nada).

import pradera from './pradera.js';
import castillo from './castillo.js';
import mazmorras from './mazmorras.js';
import valle from './valle.js'; // prompt 18a
import cascadas from './cascadas.js'; // prompt 22a
import cueva from './cueva.js'; // prompt 22b
import torneo from './torneo.js'; // prompt 23a

export const THEMES = { pradera, castillo, mazmorras, valle, cascadas, cueva, torneo };

export function getTheme(name) {
  if (!THEMES[name]) console.warn(`Tema "${name}" desconocido: se usa "pradera"`);
  return THEMES[name] ?? pradera;
}
