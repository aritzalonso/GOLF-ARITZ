// Lógica de una bola: creación, rodadura, detección de suelo, parada, hoyo y golpe.
// "ctx" es el contexto compartido del mundo: { RAPIER, world, params, course, courseColliders, events }.

import { BALL_RADIUS, CUP_DEPTH } from '../constants.js';
import { applyBallMaterial } from './materials.js';

const length = (v) => Math.hypot(v.x, v.y, v.z);
const ZERO = { x: 0, y: 0, z: 0 };

// Grupos de colisión de Rapier: un número de 32 bits. Los 16 bits altos dicen a qué grupos
// pertenece un colisionador y los 16 bajos con qué grupos puede chocar. Dos cosas chocan solo
// si cada una está en algún grupo que la otra acepta.
// - El recorrido usa el valor por defecto (pertenece a todos y choca con todos).
// - Las bolas pertenecen al grupo 2 (0x0002) y chocan con todo MENOS con el grupo 2: así no
//   chocan entre ellas (eso llegará en el prompt 10) pero sí con el recorrido.
const BALL_GROUP_BITS = 0x0002;
const BALL_COLLISION_GROUPS = (BALL_GROUP_BITS << 16) | (0xffff & ~BALL_GROUP_BITS);
// El rayo del suelo tampoco debe "ver" otras bolas (al empezar están todas en la salida)
const GROUND_RAY_GROUPS = 0xfffdfffd;

export function createBall(ctx, id, position) {
  const { RAPIER, world, params } = ctx;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setCcdEnabled(true) // detección continua: no atraviesa paredes aunque vaya muy rápida
      .setCanSleep(false) // la parada la controlamos nosotros
      .setLinearDamping(params.LINEAR_DAMPING)
      .setAngularDamping(params.ANGULAR_DAMPING),
  );
  const collider = world.createCollider(
    applyBallMaterial(RAPIER, RAPIER.ColliderDesc.ball(BALL_RADIUS).setDensity(params.BALL_DENSITY)).setCollisionGroups(
      BALL_COLLISION_GROUPS,
    ),
    body,
  );

  const ball = {
    id,
    body,
    collider,
    stopped: true, // nace quieta y lista para golpear
    holed: false,
    onGround: false,
    surface: null,
    groundNormal: { x: 0, y: 1, z: 0 },
    slowTime: 0, // segundos seguidos yendo más lenta que STOP_SPEED
    contacts: [], // etiquetas de las superficies que toca ahora mismo
    velocityBefore: ZERO, // velocidad justo antes del último paso (para medir la fuerza de un choque)
    touchingWall: false, // si en el paso anterior ya tocaba una pared
    previous: null,
    current: null,
  };
  saveTransform(ball);
  ball.previous = ball.current;
  return ball;
}

// Guarda la posición y la rotación actuales (y deja las de antes en "previous")
// para que el cliente pueda interpolar entre los dos últimos pasos
export function saveTransform(ball) {
  ball.previous = ball.current;
  ball.current = { position: ball.body.translation(), rotation: ball.body.rotation() };
}

export function placeBall(ball, position) {
  ball.body.setTranslation(position, true);
  ball.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ball.body.setLinvel(ZERO, true);
  ball.body.setAngvel(ZERO, true);
  ball.body.setGravityScale(1, true);
  Object.assign(ball, { stopped: true, holed: false, slowTime: 0 });
  // Sin interpolar desde el sitio anterior: aparece directamente en el nuevo
  saveTransform(ball);
  ball.previous = ball.current;
}

// direction: { x, z } (no hace falta que esté normalizada). Devuelve true si se ha golpeado.
export function hitBall(ctx, ball, direction, speed) {
  if (!ball.stopped || ball.holed) return false;
  const size = Math.hypot(direction.x, direction.z);
  if (size === 0) return false;

  const s = Math.min(Math.max(speed, 0), ctx.params.MAX_SHOT_SPEED);
  const velocity = { x: (direction.x / size) * s, y: 0, z: (direction.z / size) * s };
  // Giro de rodadura: ω = (arriba × v) / r. Así la bola rueda desde el principio en vez de
  // derrapar hasta que el rozamiento la pone a girar
  const spin = { x: velocity.z / BALL_RADIUS, y: 0, z: -velocity.x / BALL_RADIUS };

  ball.body.setLinvel(velocity, true);
  ball.body.setAngvel(spin, true);
  ball.stopped = false;
  ball.slowTime = 0;
  return true;
}

// Se llama justo antes de cada paso de Rapier
export function beforeStep(ctx, ball) {
  if (ball.holed) return;
  const { params } = ctx;
  const body = ball.body;

  if (ball.stopped) {
    // Parada: anulamos la pequeña deriva que provoca la gravedad en cada paso
    body.setLinvel(ZERO, false);
    body.setAngvel(ZERO, false);
    return;
  }

  if (ball.onGround) applyRollingResistance(ball, params.ROLLING_RESISTANCE * params.PHYSICS_STEP);

  // Límite de seguridad de velocidad
  const velocity = body.linvel();
  const speed = length(velocity);
  if (speed > params.MAX_BALL_SPEED) {
    const k = params.MAX_BALL_SPEED / speed;
    body.setLinvel({ x: velocity.x * k, y: velocity.y * k, z: velocity.z * k }, true);
  }
  ball.velocityBefore = body.linvel();
}

// Rodadura: Rapier no tiene resistencia a la rodadura, así que restamos "brake" (m/s) a la
// velocidad en el plano del suelo, sin pasarnos de 0 (nunca la hace ir hacia atrás).
// El giro se reduce en la misma proporción: si solo frenáramos el avance, el rozamiento con el
// suelo convertiría parte del giro otra vez en avance y frenaría menos de lo ajustado.
function applyRollingResistance(ball, brake) {
  const body = ball.body;
  const v = body.linvel();
  const n = ball.groundNormal;
  const vn = v.x * n.x + v.y * n.y + v.z * n.z;
  const along = { x: v.x - vn * n.x, y: v.y - vn * n.y, z: v.z - vn * n.z }; // parte en el plano
  const speed = length(along);
  if (speed === 0) return;

  const keep = Math.max(0, speed - brake) / speed; // qué fracción de esa velocidad queda
  const lost = 1 - keep;
  body.setLinvel({ x: v.x - along.x * lost, y: v.y - along.y * lost, z: v.z - along.z * lost }, true);
  const w = body.angvel();
  body.setAngvel({ x: w.x * keep, y: w.y * keep, z: w.z * keep }, true);
}

// Se llama justo después de cada paso de Rapier
export function afterStep(ctx, ball) {
  const { world, params, courseColliders, events } = ctx;
  if (ball.holed) return;

  detectGround(ctx, ball);
  const { tags, wallNormal } = scanContacts(ctx, ball);
  ball.contacts = [...tags];

  // Choque con pared: los fuertes pierden energía extra (solo al empezar a tocarla)
  if (wallNormal && !ball.touchingWall) absorbHardWallHit(ball, wallNormal, params);
  ball.touchingWall = Boolean(wallNormal);

  // En el suelo, la bola casi no puede despegarse (sin botes en paredes, uniones o rampas)
  if (ball.onGround) limitGroundBounce(ball, params.MAX_GROUND_BOUNCE_UP);
  if (ball.onGround && wallNormal) alignSpinToVelocity(ball);
  if (tags.has('copa')) limitLipHop(ball, params.CUP_LIP_MAX_UP_SPEED);

  // ¿Ha llegado al sensor del fondo de la copa?
  const sensor = courseColliders.holeSensor;
  if (sensor && world.intersectionPair(sensor, ball.collider)) {
    settleInCup(ctx, ball);
    events.push({ type: 'embocada', id: ball.id });
    return;
  }

  const speed = length(ball.body.linvel());
  if (ball.stopped) {
    // Algo la ha movido (otra bola, un obstáculo, una pendiente fuerte…)
    if (speed > params.STOP_SPEED) {
      ball.stopped = false;
      ball.slowTime = 0;
    }
    return;
  }

  if (ball.onGround && speed < params.STOP_SPEED) {
    ball.slowTime += params.PHYSICS_STEP;
    if (ball.slowTime >= params.STOP_TIME) {
      ball.body.setLinvel(ZERO, true);
      ball.body.setAngvel(ZERO, true);
      ball.stopped = true;
      events.push({ type: 'parada', id: ball.id });
    }
  } else {
    ball.slowTime = 0;
  }
}

// Rayo hacia abajo desde el centro de la bola: ¿está tocando el suelo? ¿qué superficie?
function detectGround(ctx, ball) {
  const { RAPIER, world, params, courseColliders } = ctx;
  const origin = ball.body.translation();
  const ray = new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 });
  const hit = world.castRayAndGetNormal(
    ray,
    BALL_RADIUS + params.GROUND_RAY_MARGIN,
    true,
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    GROUND_RAY_GROUPS, // ni con otras bolas
    undefined,
    ball.body, // que el rayo no choque con la propia bola
  );

  ball.onGround = Boolean(hit);
  if (hit) {
    ball.groundNormal = { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z };
    ball.surface = courseColliders.tagByHandle.get(hit.collider.handle) ?? 'otro';
  } else {
    ball.groundNormal = { x: 0, y: 1, z: 0 };
    ball.surface = null;
  }
}

// Una sola pasada por todo lo que la bola toca ahora mismo. Devuelve:
// - tags: etiquetas de las superficies que toca ('suelo', 'pared', 'copa', 'terreno'…)
// - wallNormal: normal del contacto con una pared, o null. Su sentido no importa: solo se usa
//   para medir la velocidad "de frente" contra la pared.
function scanContacts(ctx, ball) {
  const { world, courseColliders } = ctx;
  const tags = new Set();
  let wallNormal = null;
  world.contactPairsWith(ball.collider, (other) => {
    const tag = courseColliders.tagByHandle.get(other.handle);
    if (!tag) return;
    world.contactPair(ball.collider, other, (manifold) => {
      if (manifold.numContacts() === 0) return;
      tags.add(tag);
      if (tag === 'pared' && !wallNormal) {
        const n = manifold.normal();
        wallNormal = { x: n.x, y: n.y, z: n.z };
      }
    });
  });
  return { tags, wallNormal };
}

// Choques fuertes: además del rebote normal (WALL_RESTITUTION), si la bola llega a la pared
// más rápido que WALL_HARD_HIT_SPEED pierde un poco más de velocidad, proporcional al exceso
function absorbHardWallHit(ball, normal, params) {
  const horizontal = Math.hypot(normal.x, normal.z);
  if (horizontal === 0) return;
  const v = ball.velocityBefore;
  // Velocidad "de frente" contra la pared, sin contar la que lleva paralela a ella
  const impact = Math.abs(v.x * normal.x + v.z * normal.z) / horizontal;
  if (impact <= params.WALL_HARD_HIT_SPEED) return;

  const loss = Math.min(params.WALL_HARD_HIT_MAX_LOSS, (impact - params.WALL_HARD_HIT_SPEED) * params.WALL_HARD_HIT_LOSS);
  const keep = 1 - loss;
  const linear = ball.body.linvel();
  const angular = ball.body.angvel();
  ball.body.setLinvel({ x: linear.x * keep, y: linear.y * keep, z: linear.z * keep }, true);
  ball.body.setAngvel({ x: angular.x * keep, y: angular.y * keep, z: angular.z * keep }, true);
}

// Con la bola en el suelo, limita la velocidad con la que se separa de él (la componente en la
// dirección de la normal del suelo). Subir una rampa no se ve afectado: esa velocidad va
// paralela al suelo. Sí corta los botes de los choques y el "despegue" al pasar el borde de una
// rampa, para que la bola siga pegada al recorrido.
function limitGroundBounce(ball, maxUpSpeed) {
  const v = ball.body.linvel();
  const n = ball.groundNormal;
  const away = v.x * n.x + v.y * n.y + v.z * n.z;
  if (away <= maxUpSpeed) return;
  const excess = away - maxUpSpeed;
  ball.body.setLinvel({ x: v.x - n.x * excess, y: v.y - n.y * excess, z: v.z - n.z * excess }, true);
}

// Ajuste arcade para los rebotes: al chocar con una pared la velocidad cambia de sentido,
// pero el giro no. En la realidad, ese giro "al revés" frena mucho la bola contra el suelo
// (como en el billar). Para que rebote con alegría, tras tocar una pared ponemos el giro de
// rodadura que corresponde a la nueva velocidad: ω = (normal del suelo × v) / r.
function alignSpinToVelocity(ball) {
  const v = ball.body.linvel();
  const n = ball.groundNormal;
  ball.body.setAngvel(
    {
      x: (n.y * v.z - n.z * v.y) / BALL_RADIUS,
      y: (n.z * v.x - n.x * v.z) / BALL_RADIUS,
      z: (n.x * v.y - n.y * v.x) / BALL_RADIUS,
    },
    true,
  );
}

// Ajuste arcade para el borde de la copa: si una bola rápida cruza el agujero, choca con el
// borde del otro lado, que la desvía hacia arriba como una rampa. Limitamos esa subida para
// que pase de largo con un saltito en vez de salir volando.
function limitLipHop(ball, maxUpSpeed) {
  const v = ball.body.linvel();
  if (v.y > maxUpSpeed) ball.body.setLinvel({ x: v.x, y: maxUpSpeed, z: v.z }, true);
}

// Al embocar, la bola se queda quieta, centrada en el fondo de la copa
function settleInCup(ctx, ball) {
  const hole = ctx.course.hole.position;
  ball.body.setTranslation({ x: hole.x, y: hole.y - CUP_DEPTH + BALL_RADIUS, z: hole.z }, true);
  ball.body.setLinvel(ZERO, true);
  ball.body.setAngvel(ZERO, true);
  ball.body.setGravityScale(0, true);
  ball.holed = true;
  ball.stopped = true;
  ball.surface = 'copa';
}
