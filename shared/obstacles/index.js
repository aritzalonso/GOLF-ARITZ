// Registro de tipos de obstáculo. Para añadir uno nuevo: crear su archivo en types/ (con
// params, build y pose, como los demás) y añadirlo aquí.

import molino from './types/molino.js';
import barra from './types/barra.js';
import plataforma from './types/plataforma.js';
import pendulo from './types/pendulo.js';
import puerta from './types/puerta.js';

export const OBSTACLE_TYPES = { molino, barra, plataforma, pendulo, puerta };
