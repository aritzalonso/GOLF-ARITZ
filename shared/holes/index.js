// Registro de hoyos: el servidor dice el id del hoyo y el cliente lo busca aquí para construirlo.

import hole01 from './hole01.js';

export const HOLES = { [hole01.id]: hole01 };

export function getHole(id) {
  return HOLES[id] ?? null;
}
