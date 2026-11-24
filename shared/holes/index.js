// Registro de hoyos: el servidor dice el id del hoyo y el cliente lo busca aquí para construirlo.
// 'lab' (laboratorio de física), 'lab-castillo' (prompt 15) y 'prueba' (el hole01 antiguo, que usan algunas pruebas) están
// registrados para poder cargarlos en desarrollo, pero no forman parte de ningún recorrido.

import hole01 from './hole01.js';
import hole02 from './hole02.js';
import hole03 from './hole03.js';
import lab from './lab.js';
import prueba from './prueba.js';
import labCastillo from './labCastillo.js'; // prompt 15
import fortaleza1 from './fortaleza1.js'; // La Fortaleza (prompt 16a)
import fortaleza2 from './fortaleza2.js';
import fortaleza3 from './fortaleza3.js';
import fortaleza4 from './fortaleza4.js'; // prompt 16b
import fortaleza5 from './fortaleza5.js';
import fortaleza6 from './fortaleza6.js';
import mazmorras1 from './mazmorras1.js'; // Las Mazmorras (prompt 17a)
import mazmorras2 from './mazmorras2.js';
import mazmorras3 from './mazmorras3.js';
import mazmorras4 from './mazmorras4.js'; // prompt 17b
import mazmorras5 from './mazmorras5.js';
import mazmorras6 from './mazmorras6.js';
import valle1 from './valle1.js'; // Valle de los Molinos (prompt 18a)
import valle2 from './valle2.js';
import valle3 from './valle3.js';
import valle4 from './valle4.js'; // prompt 18b
import valle5 from './valle5.js';
import valle6 from './valle6.js';
import cascadas1 from './cascadas1.js'; // Las Cascadas (prompt 22a)
import cascadas2 from './cascadas2.js';
import cascadas3 from './cascadas3.js';
import cascadas4 from './cascadas4.js'; // prompt 22b
import cascadas5 from './cascadas5.js';
import cascadas6 from './cascadas6.js';
import torneo1 from './torneo1.js'; // El Torneo (prompt 23a)
import torneo2 from './torneo2.js';
import torneo3 from './torneo3.js';
import torneo4 from './torneo4.js'; // prompt 23b
import torneo5 from './torneo5.js';
import torneo6 from './torneo6.js';

export const HOLES = {
  [cascadas1.id]: cascadas1,
  [cascadas2.id]: cascadas2,
  [cascadas3.id]: cascadas3,
  [cascadas4.id]: cascadas4,
  [cascadas5.id]: cascadas5,
  [cascadas6.id]: cascadas6,
  [torneo1.id]: torneo1,
  [torneo2.id]: torneo2,
  [torneo3.id]: torneo3,
  [torneo4.id]: torneo4,
  [torneo5.id]: torneo5,
  [torneo6.id]: torneo6,
  [valle1.id]: valle1,
  [valle2.id]: valle2,
  [valle3.id]: valle3,
  [valle4.id]: valle4,
  [valle5.id]: valle5,
  [valle6.id]: valle6,
  [mazmorras6.id]: mazmorras6,
  [mazmorras5.id]: mazmorras5,
  [mazmorras4.id]: mazmorras4,
  [mazmorras1.id]: mazmorras1,
  [mazmorras2.id]: mazmorras2,
  [mazmorras3.id]: mazmorras3, [hole01.id]: hole01, [hole02.id]: hole02, [hole03.id]: hole03, [lab.id]: lab, [prueba.id]: prueba, [labCastillo.id]: labCastillo, [fortaleza1.id]: fortaleza1, [fortaleza2.id]: fortaleza2, [fortaleza3.id]: fortaleza3, [fortaleza4.id]: fortaleza4, [fortaleza5.id]: fortaleza5, [fortaleza6.id]: fortaleza6 };

// Hoyos PROPIOS (prompt 26a): creados en el editor. Ya validados (shared/holes/validateHole.js). El servidor los registra
// al arrancar y al guardar; el cliente, al recibirlos por la red. Un Map aparte: no pueden pisar a los del juego y
// una clave como '__proto__' no es nada especial.
const CUSTOM = new Map();

export function registerCustomHole(hole) {
  if (!hole || typeof hole.id !== 'string' || !hole.id.startsWith('propio-') || Object.hasOwn(HOLES, hole.id)) return false;
  CUSTOM.set(hole.id, hole);
  return true;
}
export const unregisterCustomHole = (id) => CUSTOM.delete(id);
export const customHoleIds = () => [...CUSTOM.keys()];

export function getHole(id) {
  if (typeof id !== 'string') return null;
  if (Object.hasOwn(HOLES, id)) return HOLES[id]; // nada heredado ('constructor'…)
  return CUSTOM.get(id) ?? null;
}
