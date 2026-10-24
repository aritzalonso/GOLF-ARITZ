// Acciones del jugador. TODO golpe y todo reinicio pasan por aquí.
// Ahora van a las reglas locales; en el prompt 6 se cambiarán por dentro por mensajes al
// servidor, sin tocar a quien las llama.

let target = null;

export function initActions({ rules, playerId }) {
  target = { rules, playerId };
}

// direction: { x, z } horizontal; speed en m/s. Devuelve true si el golpe se ha dado.
export function sendShot(direction, speed) {
  return target ? target.rules.hit(target.playerId, direction, speed) : false;
}

// Tecla R: devuelve la bola al sitio del último golpe. Devuelve true si se ha hecho.
export function resetBall() {
  return target ? target.rules.resetBall(target.playerId) : false;
}
