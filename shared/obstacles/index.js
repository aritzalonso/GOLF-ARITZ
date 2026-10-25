// Registro de tipos de obstáculo. Para añadir uno nuevo: crear su archivo en types/ (con
// params, build y pose, y "actions" si actúa sobre la bola) y añadirlo aquí.

import molino from './types/molino.js';
import barra from './types/barra.js';
import plataforma from './types/plataforma.js';
import pendulo from './types/pendulo.js';
import puerta from './types/puerta.js';
import acelerador from './types/acelerador.js';
import seta from './types/seta.js';
import trampolin from './types/trampolin.js';
import cinta from './types/cinta.js';
import ventilador from './types/ventilador.js';
import teletransporte from './types/teletransporte.js';
import canon from './types/canon.js';

export const OBSTACLE_TYPES = {
  // Parte 1: se mueven y empujan con su cuerpo
  molino,
  barra,
  plataforma,
  pendulo,
  puerta,
  // Parte 2: actúan sobre la bola
  acelerador,
  seta,
  trampolin,
  cinta,
  ventilador,
  teletransporte,
  canon,
};
