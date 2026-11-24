// Premios ganados (prompt 25): lista guardada en este navegador (identity.js, con try/catch). No hace falta que sea
// a prueba de trampas. unlock() dice si el premio es NUEVO (para el aviso "¡Nuevo premio desbloqueado!").

import { loadAwards, saveAwards } from './identity.js';
import { AWARD_NAMES } from '@shared/cosmetics.js';

let owned = null;
const list = () => (owned ??= loadAwards());

export const awards = () => [...list()];
export const hasAward = (id) => list().includes(id);

// Desbloquea un premio; true si no lo tenía
export function unlockAward(id) {
  if (!Object.hasOwn(AWARD_NAMES, id) || hasAward(id)) return false;
  list().push(id);
  saveAwards(list());
  return true;
}
