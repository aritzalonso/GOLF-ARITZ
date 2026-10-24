// Acciones del jugador. TODO golpe pasa por sendShot().
// Ahora golpea la bola en la física local; en el prompt 6 se cambiará por dentro por un
// mensaje al servidor, sin tocar a quien la llama.

let target = null;

export function initActions({ physics, ballId, onShot }) {
  target = { physics, ballId, onShot };
}

// direction: { x, z } horizontal; speed en m/s. Devuelve true si el golpe se ha dado.
export function sendShot(direction, speed) {
  if (!target) return false;
  const ok = target.physics.hit(target.ballId, direction, speed);
  if (ok) target.onShot?.();
  return ok;
}
