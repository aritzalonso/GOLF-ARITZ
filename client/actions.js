// Acciones del jugador. TODO golpe y todo reinicio pasan por aquí y se envían al servidor,
// que es quien decide si son válidos (bola parada, fuerza permitida…).

import { C2S } from '@shared/protocol.js';

let network = null;
let onShotSent = null;

// onShot: se avisa cada vez que se envía un golpe (para no dejar apuntar hasta que el
// servidor lo confirme)
export function initActions({ network: net, onShot }) {
  network = net;
  onShotSent = onShot ?? null;
}

// direction: { x, z } horizontal; speed en m/s
export function sendShot(direction, speed) {
  if (!network) return false;
  network.send(C2S.SHOT, { dir: { x: direction.x, z: direction.z }, velocidad: speed });
  onShotSent?.();
  return true;
}

// Tecla R: devuelve la bola al sitio del último golpe
export function resetBall() {
  network?.send(C2S.RESET);
}

// (Temporal, hasta el prompt 10) Enter en la tarjeta final: volver a jugar el hoyo
export function replayHole() {
  network?.send(C2S.REPLAY_HOLE);
}
