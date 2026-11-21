// Instantánea del hoyo: dónde está cada bola en este momento. Se envía a todos unas
// SNAPSHOT_RATE veces por segundo; los clientes interpolan entre instantáneas.
//
// { t: hora del servidor (ms), tick: pasos de física dados, ht: tiempo del hoyo (s, el de los
//   obstáculos: physics.time),
//   bolas: [{ id, p: [x, y, z], q: [x, y, z, w], parada, embocada, oculta, fantasma, tp }] }
// - p está redondeada a milímetros y q a 4 decimales: los mensajes ocupan menos.
// - oculta: la bola está reapareciendo (no existe en la física); p es el sitio donde volverá.
// - fantasma (prompt 20): con colisión entre bolas, esta aún no choca con las demás (se dibuja
//   semitransparente).
// - tp: contador de "teletransportes". Si cambia, el cliente no interpola: la bola salta.

const mm = (v) => Math.round(v * 1000) / 1000;
const q4 = (v) => Math.round(v * 10000) / 10000;

export function buildSnapshot(physics, rules, now) {
  const bolas = [];
  for (const player of rules.getPlayers()) {
    const ball = physics.getBallState(player.id);
    if (ball) {
      const { position: p, rotation: q } = ball;
      bolas.push({
        id: player.id,
        p: [mm(p.x), mm(p.y), mm(p.z)],
        q: [q4(q.x), q4(q.y), q4(q.z), q4(q.w)],
        parada: ball.stopped,
        embocada: ball.holed,
        oculta: ball.hidden, // dentro de un cañón
        fantasma: ball.ghost,
        tp: ball.teleports,
      });
    } else {
      const p = player.lastShotPosition;
      bolas.push({
        id: player.id,
        p: [mm(p.x), mm(p.y), mm(p.z)],
        q: [0, 0, 0, 1],
        parada: false,
        embocada: false,
        oculta: true,
        fantasma: false,
        tp: null,
      });
    }
  }
  return { t: Math.round(now * 10) / 10, tick: physics.stepCount, ht: Math.round(physics.time * 10000) / 10000, bolas };
}
