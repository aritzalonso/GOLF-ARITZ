// Colisión entre bolas (prompt 20). Sin DOM ni Node, como el resto de la física. Determinista: las
// parejas se recorren siempre en el orden en que se añadieron las bolas.
//
// - Grupos de Rapier (ball.js): las bolas SÓLIDAS chocan entre sí; las FANTASMA no chocan con ninguna
//   bola. Sin colisión (ajuste de la sala), todas son fantasma siempre.
// - Una bola en reposo es un cuerpo fijo (o cinemático sobre una plataforma): otra que le diera
//   rebotaría como contra una pared. Por eso, ANTES de cada paso, si una bola que se mueve va a
//   tocar a otra en reposo, la parada se despierta (y se apunta dónde estaba quieta y quién la movió:
//   las reglas la devuelven ahí, sin penalización, si el empujón la saca del recorrido).
// - Rapier resuelve el choque con rebote 0 (como todo en este juego). Después del paso se le pone el
//   rebote de verdad: con las velocidades de ANTES del paso, choque de masas iguales con rebote
//   BALL_BALL_RESTITUTION y casi sin rozamiento (BALL_BALL_FRICTION). Evento 'choqueBolas'.
// - Una fantasma se vuelve sólida al alejarse GHOST_CLEAR_DISTANCE de su origen y sin solaparse con
//   ninguna bola sólida.
// - Nunca atascadas: dos bolas metidas una en otra, o una encima de otra, se despiertan y la de
//   arriba (o la segunda) recibe un empujón horizontal suave (BALL_UNSTICK_SPEED).

import { BALL_RADIUS } from '../constants.js';
import { wakeBall, makeGhost, makeSolid, makeGhostForever, alignSpinToVelocity } from './ball.js';

const D = 2 * BALL_RADIUS; // distancia entre centros al tocarse
const WAKE_MARGIN = 0.01; // se despierta un poco antes de tocarse
const SOLID_GAP = 0.005; // para volverse sólida, a más de esto de cualquier bola sólida
const OVERLAP = 0.002; // metidas una en otra más de esto: atascadas
const round = (v) => Math.round(v * 1000) / 1000;

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (a) => Math.hypot(a.x, a.y, a.z);

export function createBallCollisions(ctx, balls) {
  const { params, events, world } = ctx;
  ctx.ballCollision = false;

  // Bolas que cuentan: en juego (ni embocadas, ni hundidas, ni dentro de un cañón)
  const inPlay = (ball) => !ball.holed && !ball.sunk && !ball.captured;
  const solidBalls = () => [...balls.values()].filter((b) => inPlay(b) && !b.ghost);

  // Activa o desactiva la colisión (al empezar el hoyo). Sin colisión, todas fantasma para siempre;
  // con colisión, las que estén en juego empiezan fantasma desde donde están (se aclaran solas)
  function setEnabled(on) {
    ctx.ballCollision = Boolean(on);
    for (const ball of balls.values()) {
      if (!ctx.ballCollision || ball.holed) makeGhostForever(ball);
      else makeGhost(ball, ball.body.translation());
    }
  }

  // La bola `ball` (parada) se despierta porque `by` la va a tocar
  function knock(ball, by) {
    if (!ball.resting && !ball.stopped) return;
    if (!ball.knockedFrom) {
      ball.knockedFrom = ball.anchor ? { position: ball.body.translation(), anchor: { ...ball.anchor } } : { position: ball.body.translation(), anchor: null };
      ball.knockedBy = by.id;
      events.push({ type: 'empujada', id: ball.id, por: by.id, desde: ball.knockedFrom });
    }
    wakeBall(ctx, ball);
  }

  // Antes del paso: despertar a las paradas que va a tocar una bola en movimiento
  function beforeStep() {
    if (!ctx.ballCollision) return;
    const list = solidBalls();
    const dt = params.PHYSICS_STEP;
    for (const mover of list) {
      if (mover.resting || mover.stopped) continue;
      const p = mover.body.translation();
      const v = mover.body.linvel();
      const reach = D + length(v) * dt + WAKE_MARGIN;
      for (const other of list) {
        if (other === mover || !(other.resting || other.stopped)) continue;
        if (length(sub(other.body.translation(), p)) < reach) knock(other, mover);
      }
    }
  }

  // Después del paso de Rapier (antes de la lógica de cada bola): rebote bola-bola
  function resolveContacts() {
    if (!ctx.ballCollision) return;
    const list = solidBalls();
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const pa = a.body.translation();
        const pb = b.body.translation();
        const delta = sub(pb, pa);
        const dist = length(delta);
        if (dist > D + 0.003 || dist === 0) continue;
        let touching = false;
        world.contactPair(a.collider, b.collider, (manifold) => {
          if (manifold.numContacts() > 0) touching = true;
        });
        if (!touching) continue;
        const n = { x: delta.x / dist, y: delta.y / dist, z: delta.z / dist }; // de a hacia b
        const va = a.velocityBefore;
        const vb = b.velocityBefore;
        const ua = dot(va, n);
        const ub = dot(vb, n);
        const approach = ua - ub; // > 0: se acercaban
        if (approach < params.BOUNCE_THRESHOLD) continue;
        const e = params.BALL_BALL_RESTITUTION;
        const mean = (ua + ub) / 2;
        const ua2 = mean - (e * (ua - ub)) / 2;
        const ub2 = mean + (e * (ua - ub)) / 2;
        // Tangencial: la de antes del choque, perdiendo BALL_BALL_FRICTION de la diferencia
        const ta = sub(va, { x: n.x * ua, y: n.y * ua, z: n.z * ua });
        const tb = sub(vb, { x: n.x * ub, y: n.y * ub, z: n.z * ub });
        const f = params.BALL_BALL_FRICTION / 2;
        const rel = sub(ta, tb);
        const ta2 = { x: ta.x - rel.x * f, y: ta.y - rel.y * f, z: ta.z - rel.z * f };
        const tb2 = { x: tb.x + rel.x * f, y: tb.y + rel.y * f, z: tb.z + rel.z * f };
        a.body.setLinvel({ x: ta2.x + n.x * ua2, y: ta2.y + n.y * ua2, z: ta2.z + n.z * ua2 }, true);
        b.body.setLinvel({ x: tb2.x + n.x * ub2, y: tb2.y + n.y * ub2, z: tb2.z + n.z * ub2 }, true);
        // En el suelo, que rueden desde ya en su nueva dirección (si no, el giro viejo las frena)
        if (a.onGround) alignSpinToVelocity(a);
        if (b.onGround) alignSpinToVelocity(b);
        const point = { x: round(pa.x + n.x * BALL_RADIUS), y: round(pa.y + n.y * BALL_RADIUS), z: round(pa.z + n.z * BALL_RADIUS) };
        events.push({ type: 'choqueBolas', ids: [a.id, b.id], position: point, fuerza: round(approach) });
      }
    }
  }

  // Después de la lógica de cada bola: fantasmas que se aclaran y bolas atascadas
  function afterStep() {
    for (const ball of balls.values()) {
      if (ball.holed && ball.ghost?.origin !== null) makeGhostForever(ball); // embocada: nunca más
    }
    if (!ctx.ballCollision) return;
    const solids = solidBalls();
    // Fantasmas que ya se pueden volver sólidas
    for (const ball of balls.values()) {
      if (!inPlay(ball) || !ball.ghost || !ball.ghost.origin) continue;
      const p = ball.body.translation();
      if (length(sub(p, ball.ghost.origin)) < params.GHOST_CLEAR_DISTANCE) continue;
      if (solids.some((other) => length(sub(other.body.translation(), p)) < D + SOLID_GAP)) continue;
      makeSolid(ball);
      solids.push(ball);
    }
    // Atascadas: metidas una en otra, o una apoyada encima de otra
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) {
        const a = solids[i];
        const b = solids[j];
        const pa = a.body.translation();
        const pb = b.body.translation();
        const delta = sub(pb, pa);
        const dist = length(delta);
        const horizontal = Math.hypot(delta.x, delta.z);
        const overlapping = dist < D - OVERLAP;
        const stacked = dist < D + 0.01 && Math.abs(delta.y) > BALL_RADIUS && horizontal < D * 0.9;
        if (!overlapping && !stacked) continue;
        // La de arriba (o la segunda) es la que se aparta
        const [mover, other] = stacked && delta.y < 0 ? [a, b] : [b, a];
        const away = sub(mover.body.translation(), other.body.translation());
        let hx = away.x;
        let hz = away.z;
        const h = Math.hypot(hx, hz);
        if (h < 1e-4) {
          hx = 1; // alineadas: siempre hacia el este (determinista)
          hz = 0;
        } else {
          hx /= h;
          hz /= h;
        }
        wakeBall(ctx, a);
        wakeBall(ctx, b);
        const v = mover.body.linvel();
        const push = params.BALL_UNSTICK_SPEED;
        if (Math.hypot(v.x, v.z) < push) mover.body.setLinvel({ x: hx * push, y: v.y, z: hz * push }, true);
      }
    }
  }

  return { setEnabled, beforeStep, resolveContacts, afterStep };
}
