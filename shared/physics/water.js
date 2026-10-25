// Agua (pieza 'agua'): qué pasa cuando la bola la toca.
//
// - Si va rápida (velocidad horizontal ≥ SKIM_SPEED) y llega rasante (cae con un ángulo de como
//   mucho SKIM_MAX_ANGLE), rebota como una piedra: pierde SKIM_LOSS de su velocidad horizontal y
//   sale hacia arriba. Como mucho SKIM_MAX rebotes seguidos.
// - Si no, se hunde: la física avisa a las reglas (evento 'hundida') y estas la sacan de límites
//   con el motivo 'agua' ("¡Al agua!").
// En los dos casos hay salpicadura: un evento 'obstaculo' con tipo 'agua'.

const length2 = (x, z) => Math.hypot(x, z);

// contacts: los contactos que Rapier ha resuelto en este paso (ver solverContacts en ball.js).
// Devuelve true si la bola se ha hundido (y ya no hay que hacer nada más con ella).
export function handleWater(ctx, ball, contacts) {
  const { params } = ctx;
  const water = contacts.find((c) => c.tag === 'agua' && c.pushed);
  // Al tocar cualquier otra cosa de verdad, vuelve a poder rebotar SKIM_MAX veces
  if (contacts.some((c) => c.tag !== 'agua' && c.pushed)) ball.skims = 0;
  if (!water) return false;

  const v = ball.velocityBefore; // la de antes del choque
  const horizontal = length2(v.x, v.z);
  const falling = Math.max(0, -v.y);
  const angle = (Math.atan2(falling, horizontal) * 180) / Math.PI;
  const position = ball.body.translation();

  if (horizontal >= params.SKIM_SPEED && angle <= params.SKIM_MAX_ANGLE && ball.skims < params.SKIM_MAX) {
    const keep = 1 - params.SKIM_LOSS;
    const up = Math.max(0.6 * falling, params.SKIM_MIN_UP);
    ball.body.setLinvel({ x: v.x * keep, y: up, z: v.z * keep }, true);
    ball.skims++;
    ctx.emitObstacleEvent({ tipo: 'agua', obstaculo: null, id: ball.id, accion: 'rebote', position });
    return false;
  }

  // Se hunde: se queda quieta aquí hasta que las reglas la quiten
  ball.sunk = true;
  ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ball.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  ball.body.setGravityScale(0, true);
  ctx.events.push({ type: 'hundida', id: ball.id });
  ctx.emitObstacleEvent({ tipo: 'agua', obstaculo: null, id: ball.id, accion: 'hundida', position });
  return true;
}
