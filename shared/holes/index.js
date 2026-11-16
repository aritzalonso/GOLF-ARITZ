// Registro de hoyos: el servidor dice el id del hoyo y el cliente lo busca aquí para construirlo.
// 'lab' (laboratorio de física), 'lab-castillo' (prompt 15) y 'prueba' (el hole01 antiguo, que usan algunas pruebas) están
// registrados para poder cargarlos en desarrollo, pero no forman parte de ningún recorrido.

import hole01 from './hole01.js';
import hole02 from './hole02.js';
import hole03 from './hole03.js';
import lab from './lab.js';
import prueba from './prueba.js';
import labCastillo from './labCastillo.js'; // prompt 15

export const HOLES = { [hole01.id]: hole01, [hole02.id]: hole02, [hole03.id]: hole03, [lab.id]: lab, [prueba.id]: prueba, [labCastillo.id]: labCastillo };

export function getHole(id) {
  return HOLES[id] ?? null;
}
