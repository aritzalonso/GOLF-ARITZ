// Acciones de los obstáculos sobre la bola (acelerador, seta, trampolín, ventilador, portal, cañón…).
//
// Un colisionador de obstáculo puede llevar "action": el nombre de una función de su tipo
// (shared/obstacles/types/*.js → actions). Tras cada paso, para cada bola:
// - zonas (sensores): se mira con qué zonas se solapa la bola AHORA y se ejecuta su acción;
// - choques: si Rapier ha resuelto un choque con un colisionador con acción, se ejecuta con la
//   normal del choque.
// La acción recibe { params, obstacle, t, dt, contact, ball }, donde "ball" es un mando con lo
// que se puede hacer con la bola (ver ballApi).

import { BALL_RADIUS } from '../constants.js';
import { OBSTACLE_TYPES } from '../obstacles/index.js';
import { wakeBall, makeGhost, GROUND_RAY_GROUPS } from './ball.js';

// Las consultas no ven otras bolas: GROUND_RAY_GROUPS (ver ball.js; se lee al usarse, por la importación circular)
const round = (v) => Math.round(v * 1000) / 1000;

export function runObstacleActions(ctx, ball, contacts) {
  const { RAPIER, world, obstacles } = ctx;
  const t = ctx.time + ctx.params.PHYSICS_STEP; // la bola está ya al final del paso

  // Zonas que toca ahora (ordenadas para que el resultado no dependa del orden de la consulta)
  ctx.ballShape ??= new RAPIER.Ball(BALL_RADIUS);
  const zones = [];
  world.intersectionsWithShape(
    ball.body.translation(),
    { x: 0, y: 0, z: 0, w: 1 },
    ctx.ballShape,
    (collider) => {
      const info = obstacles.byHandle.get(collider.handle);
      if (info?.sensor && info.action) zones.push({ handle: collider.handle, info });
      return true;
    },
    undefined, // aquí SÍ interesan los sensores
    GROUND_RAY_GROUPS,
    undefined,
    ball.body,
  );
  zones.sort((a, b) => a.handle - b.handle);
  for (const { info } of zones) {
    run(ctx, ball, info, t, null);
    if (ball.captured || ball.teleported) return; // la bola ya no está aquí
  }

  // Choques con colisionadores que tienen acción (la seta)
  for (const contact of contacts) {
    const info = obstacles.byHandle.get(contact.handle);
    if (info?.action && !info.sensor && contact.pushed) run(ctx, ball, info, t, contact);
  }
}

function run(ctx, ball, info, t, contact) {
  const type = OBSTACLE_TYPES[info.obstacle.tipo];
  const action = type.actions?.[info.action];
  if (!action) throw new Error(`El tipo "${info.obstacle.tipo}" no tiene la acción "${info.action}"`);
  action({ params: info.obstacle.params, obstacle: info.obstacle, t, dt: ctx.params.PHYSICS_STEP, contact, ball: ballApi(ctx, ball, info.obstacle, t) });
}

// Mando de la bola para las acciones
function ballApi(ctx, ball, obstacle, t) {
  const body = ball.body;
  return {
    id: ball.id,
    position: () => body.translation(),
    velocity: () => body.linvel(),
    velocityBefore: () => ball.velocityBefore, // la de justo antes de este paso (antes de chocar)
    stopped: ball.stopped,
    rolling: ctx.params.SURFACES[ball.material].rolling, // frenado del suelo que pisa
    // resetSpin: quitarle también el giro (para lanzamientos que tienen que salir siempre iguales)
    setVelocity(v, resetSpin = false) {
      wakeBall(ctx, ball);
      body.setLinvel(v, true);
      if (resetSpin) body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    },
    unstop() {
      wakeBall(ctx, ball);
    },
    // true si la acción "key" puede actuar ya sobre esta bola; entonces apunta la espera
    cooldown(key, seconds) {
      const until = ball.cooldowns.get(key) ?? -Infinity;
      if (t < until) return false;
      ball.cooldowns.set(key, t + seconds);
      return true;
    },
    // Mover la bola de golpe a otro sitio (el cliente no la interpola: sube su contador)
    teleport(position, velocity) {
      wakeBall(ctx, ball);
      body.setTranslation(position, true);
      body.setLinvel(velocity, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      ball.stopped = false;
      ball.slowTime = 0;
      ball.teleported = true; // en este paso ya no se le aplica nada más
      makeGhost(ball, position); // prompt 20: sale del portal sin chocar con otras bolas
      ctx.countTeleport(ball.id);
    },
    // Atraparla (cañón): queda oculta y quieta en holdAt hasta releaseAt; entonces sale desde
    // firePosition con fireVelocity
    capture({ holdAt, releaseAt, firePosition, fireVelocity }) {
      wakeBall(ctx, ball);
      ball.captured = { releaseAt, firePosition, fireVelocity, obstacle };
      body.setTranslation(holdAt, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.setGravityScale(0, true);
      ball.collider.setEnabled(false);
      ball.stopped = false;
      ball.slowTime = 0;
      ctx.countTeleport(ball.id);
    },
    // Busca otro obstáculo por su "nombre" (portales)
    findObstacle: (name) => ctx.course.obstacles.find((o) => o.params.nombre === name) ?? null,
    emit(accion) {
      const p = body.translation();
      ctx.emitObstacleEvent({ tipo: obstacle.tipo, obstaculo: obstacle.id, id: ball.id, accion, position: { x: round(p.x), y: round(p.y), z: round(p.z) } });
    },
  };
}

// Cañón: si la bola está atrapada y ya es la hora, sale disparada. Devuelve true si sigue dentro.
export function updateCapture(ctx, ball) {
  const captured = ball.captured;
  if (!captured) return false;
  if (ctx.time + ctx.params.PHYSICS_STEP < captured.releaseAt) return true;
  const body = ball.body;
  body.setTranslation(captured.firePosition, true);
  body.setLinvel(captured.fireVelocity, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  body.setGravityScale(1, true);
  ball.collider.setEnabled(true);
  ball.captured = null;
  makeGhost(ball, captured.firePosition); // prompt 20: sale del cañón sin chocar con otras bolas
  ctx.countTeleport(ball.id);
  const p = captured.firePosition;
  ctx.emitObstacleEvent({ tipo: captured.obstacle.tipo, obstaculo: captured.obstacle.id, id: ball.id, accion: 'disparo', position: { x: round(p.x), y: round(p.y), z: round(p.z) } });
  return false;
}
