// Registro de hoyos: el servidor dice el id del hoyo y el cliente lo busca aquí para construirlo.
// 'lab' (laboratorio de física) está registrado para poder cargarlo en desarrollo, pero no forma
// parte de ningún recorrido.

import hole01 from './hole01.js';
import hole02 from './hole02.js';
import hole03 from './hole03.js';
import lab from './lab.js';

export const HOLES = { [hole01.id]: hole01, [hole02.id]: hole02, [hole03.id]: hole03, [lab.id]: lab };

export function getHole(id) {
  return HOLES[id] ?? null;
}
