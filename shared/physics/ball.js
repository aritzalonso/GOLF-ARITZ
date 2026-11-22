// Lógica de una bola: creación, rodadura, detección de suelo, rebote, parada, hoyo y golpe.
// "ctx" es el contexto compartido del mundo: { RAPIER, world, params, course, courseColliders, events }.
//
// Modelo de rebote como el de PhysX (Unreal, el motor de Golf It!): en Rapier todo tiene rebote 0
// y, tras cada paso, la bola rebota en cada superficie que toca SOLO si ha chocado contra ella a
// más de BOUNCE_THRESHOLD. Así da varios botes seguidos al caer, pero no tiembla al rodar.
//
// Reposo canónico (prompt 13): una bola parada deja de simularse (cuerpo Fixed, o cinemático
// pegado a su plataforma), apoyada en una posición exacta y sin nada acumulado. Así el mismo golpe
// da SIEMPRE lo mismo, da igual cuánto tiempo lleve quieta (ver restBall).

import { BALL_RADIUS, CUP_DEPTH, DEFAULT_FLOOR_MATERIAL, BOUNCE_SOUND_SPEED, BOUNCE_EVENT_COOLDOWN, BOUNCE_EVENT_MAX } from '../constants.js';
import { applyBallMaterial } from './materials.js';
import { handleWater } from './water.js';
import { runObstacleActions, updateCapture } from './obstacleActions.js';

const length = (v) => Math.hypot(v.x, v.y, v.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const ZERO = { x: 0, y: 0, z: 0 };

// Grupos de colisión de Rapier: un número de 32 bits. Los 16 bits altos dicen a qué grupos
// pertenece un colisionador y los 16 bajos con qué grupos puede chocar. Dos cosas chocan solo
// si cada una está en algún grupo que la otra acepta.
// - El recorrido usa el valor por defecto (pertenece a todos y choca con todos).
// - Prompt 20 (colisión entre bolas): una bola SÓLIDA pertenece al grupo 2 (0x0002) y choca con todo,
//   también con las otras sólidas. Una bola FANTASMA pertenece al grupo 3 (0x0004) y choca con el
//   recorrido y los obstáculos, pero con ninguna bola (ni sólida ni fantasma). Sin colisión entre
//   bolas (ajuste de la sala), todas son fantasma siempre: como antes del prompt 20.
const SOLID_BITS = 0x0002;
const GHOST_BITS = 0x0004;
const SOLID_GROUPS = (SOLID_BITS << 16) | 0xffff;
const GHOST_GROUPS = (GHOST_BITS << 16) | (0xffff & ~(SOLID_BITS | GHOST_BITS));
// El rayo del suelo y las consultas no "ven" ninguna bola (al empezar están todas en la salida)
export const GROUND_RAY_GROUPS = 0xfff9fff9;

// Prompt 20: bola fantasma desde `origin` (aparece, reaparece, sale de un cañón o de un portal) hasta
// que se aleje GHOST_CLEAR_DISTANCE y no se solape con ninguna bola (ballCollisions.js la vuelve sólida)
export function makeGhost(ball, origin) {
  ball.ghost = { origin: { x: origin.x, y: origin.y, z: origin.z } };
  ball.collider.setCollisionGroups(GHOST_GROUPS);
}
// Para siempre (embocada) o mientras no haya colisión entre bolas
export function makeGhostForever(ball) {
  ball.ghost = { origin: null };
  ball.collider.setCollisionGroups(GHOST_GROUPS);
}
export function makeSolid(ball) {
  ball.ghost = null;
  ball.collider.setCollisionGroups(SOLID_GROUPS);
}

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
  const friction = params.SURFACES[DEFAULT_FLOOR_MATERIAL].friction;
  const collider = world.createCollider(
    applyBallMaterial(RAPIER, RAPIER.ColliderDesc.ball(BALL_RADIUS).setDensity(params.BALL_DENSITY), friction).setCollisionGroups(
      GHOST_GROUPS, // nace fantasma (ver makeGhost)
    ),
    body,
  );

  const ball = {
    id,
    body,
    collider,
    stopped: true, // nace quieta y lista para golpear (createPhysics la deja en reposo)
    resting: false, // en reposo canónico (cuerpo Fixed o cinemático): ver restBall
    anchor: null, // en reposo sobre una plataforma móvil: su punto en la plataforma
    holed: false,
    onGround: false,
    surface: null, // tag de lo que tiene debajo ('suelo', 'pared', 'copa', 'terreno'…) o null
    material: DEFAULT_FLOOR_MATERIAL, // material de lo que pisa (en el aire, el último que pisó)
    friction, // rozamiento que tiene ahora su colisionador
    groundNormal: { x: 0, y: 1, z: 0 },
    groundHandle: null, // colisionador que pisa (null en el aire)
    groundPoint: null, // punto del suelo justo debajo de la bola
    // Velocidad de lo que pisa (una plataforma que se mueve, por ejemplo); 0 si está quieto.
    // La rodadura y la parada se miden RESPECTO A ESTA SUPERFICIE
    surfaceVelocity: ZERO,
    slowTime: 0, // segundos seguidos yendo más lenta que STOP_SPEED (respecto a lo que pisa)
    onConveyor: false, // encima de una cinta: nunca cuenta como parada (la cinta la arrastra)
    conveyorDrag: 0, // con qué fuerza (m/s²) la lleva la cinta a su velocidad
    cooldowns: new Map(), // esperas de los obstáculos con esta bola (clave → hasta qué tiempo)
    captured: null, // atrapada en un cañón: { releaseAt, firePosition, fireVelocity, obstacle }
    teleported: false, // la ha movido un portal en este paso
    sunk: false, // se ha hundido en el agua (las reglas la quitarán)
    skims: 0, // rebotes seguidos sobre el agua
    contacts: [], // etiquetas de las superficies que toca ahora mismo
    velocityBefore: ZERO, // velocidad justo antes del último paso (para medir la fuerza de un choque)
    // Prompt 20: fantasma ({ origin } o { origin: null } para siempre) o null si es sólida; y, si otra
    // bola la ha sacado de su reposo, dónde estaba quieta (para volver ahí sin penalización) y quién fue
    ghost: { origin: { x: position.x, y: position.y, z: position.z } },
    knockedFrom: null,
    knockedBy: null,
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

export function placeBall(ctx, ball, position) {
  wakeBall(ctx, ball);
  ball.body.setTranslation(position, true);
  ball.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ball.body.setLinvel(ZERO, true);
  ball.body.setAngvel(ZERO, true);
  ball.body.setGravityScale(1, true);
  ball.collider.setEnabled(true); // por si estaba dentro de un cañón
  Object.assign(ball, { stopped: true, holed: false, slowTime: 0, captured: null, sunk: false, skims: 0, knockedFrom: null, knockedBy: null });
  makeGhost(ball, position); // prompt 20: al aparecer no choca con otras bolas hasta alejarse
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
  // Sobre una plataforma que se mueve, el golpe se suma a la velocidad de la plataforma
  const base = ball.surfaceVelocity;

  wakeBall(ctx, ball); // vuelve a simularse, con los contactos recién calculados
  ball.knockedFrom = null; // prompt 20: el golpe de su dueño borra el "sitio antes del empujón"
  ball.knockedBy = null;
  ball.body.setLinvel({ x: base.x + velocity.x, y: base.y + velocity.y, z: base.z + velocity.z }, true);
  ball.body.setAngvel(spin, true);
  ball.stopped = false;
  ball.slowTime = 0;
  return true;
}

// Se llama justo antes de cada paso de Rapier
export function beforeStep(ctx, ball) {
  if (ball.holed || ball.sunk) return;
  const { params } = ctx;
  const body = ball.body;

  if (ball.captured) {
    // Dentro de un cañón: quieta y escondida hasta que la dispare
    body.setLinvel(ZERO, false);
    body.setAngvel(ZERO, false);
    return;
  }

  if (ball.resting) {
    // En reposo no se simula. Sobre una plataforma, va pegada a su punto de la plataforma
    if (ball.anchor) {
      const next = ctx.obstacles.anchorToWorld(ball.anchor, ctx.time + params.PHYSICS_STEP);
      if (next) body.setNextKinematicTranslation(next);
    }
    return;
  }

  // Rozamiento del material que pisa (el suelo no tiene uno propio: ver materials.js)
  const surface = params.SURFACES[ball.material];
  if (ball.friction !== surface.friction) {
    ball.friction = surface.friction;
    ball.collider.setFriction(surface.friction);
  }

  // Sobre una cinta, la rodadura la lleva a la velocidad de la cinta con su propio "arrastre"
  const brake = ball.onConveyor ? ball.conveyorDrag : surface.rolling;
  if (ball.onGround) applyRollingResistance(ball, brake * params.PHYSICS_STEP);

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
// La velocidad que se frena es la RELATIVA a lo que pisa: sobre una plataforma que se mueve, la
// bola acaba yendo con la plataforma, no quieta en el aire.
// El giro se reduce en la misma proporción: si solo frenáramos el avance, el rozamiento con el
// suelo convertiría parte del giro otra vez en avance y frenaría menos de lo ajustado.
function applyRollingResistance(ball, brake) {
  const body = ball.body;
  const s = ball.surfaceVelocity;
  const absolute = body.linvel();
  const v = { x: absolute.x - s.x, y: absolute.y - s.y, z: absolute.z - s.z };
  const n = ball.groundNormal;
  const vn = dot(v, n);
  const along = { x: v.x - vn * n.x, y: v.y - vn * n.y, z: v.z - vn * n.z }; // parte en el plano
  const speed = length(along);
  if (speed === 0) return;

  const keep = Math.max(0, speed - brake) / speed; // qué fracción de esa velocidad queda
  const lost = 1 - keep;
  body.setLinvel({ x: absolute.x - along.x * lost, y: absolute.y - along.y * lost, z: absolute.z - along.z * lost }, true);
  const w = body.angvel();
  body.setAngvel({ x: w.x * keep, y: w.y * keep, z: w.z * keep }, true);
}

// Se llama justo después de cada paso de Rapier
export function afterStep(ctx, ball) {
  const { world, params, courseColliders, events } = ctx;
  if (ball.holed || ball.sunk) return;
  ball.teleported = false;
  if (ball.resting) {
    afterRest(ctx, ball);
    return;
  }
  if (updateCapture(ctx, ball)) {
    ball.contacts = []; // dentro del cañón no toca nada
    return;
  }

  preventTunneling(ctx, ball);
  detectGround(ctx, ball, ctx.time + params.PHYSICS_STEP); // posición al final del paso
  const contacts = solverContacts(ctx, ball);
  for (const contact of contacts) bounce(ctx, ball, contact, params);
  limitLipHop(ctx, ball);
  if (handleWater(ctx, ball, contacts)) {
    ball.contacts = ['agua'];
    return; // se ha hundido
  }
  runObstacleActions(ctx, ball, contacts);
  if (ball.captured) {
    ball.contacts = [];
    return;
  }
  ball.contacts = touchingTags(ctx, ball);
  if (ball.onGround && ball.contacts.includes('pared')) alignSpinToVelocity(ball, params.WALL_SPIN_ALIGN);

  // ¿Ha llegado al sensor del fondo de la copa?
  const sensor = courseColliders.holeSensor;
  if (sensor && world.intersectionPair(sensor, ball.collider)) {
    holeOut(ctx, ball);
    return;
  }

  // Velocidad RESPECTO A LO QUE PISA: sobre una plataforma que se mueve, una bola que va con
  // ella está "parada" (y se puede golpear desde ahí)
  const v = ball.body.linvel();
  const s = ball.surfaceVelocity;
  const speed = Math.hypot(v.x - s.x, v.y - s.y, v.z - s.z);
  if (ball.onConveyor) {
    // AL CONTRARIO que en una plataforma: aunque vaya a la velocidad de la cinta, no está parada.
    // La cinta la arrastra hasta sacarla
    ball.stopped = false;
    ball.slowTime = 0;
    return;
  }
  const onLip = isOnCupLip(ctx, ball);

  // En el borde del agujero el rayo de suelo cae por el agujero (no hay suelo bajo el centro):
  // también cuenta como "pisando algo" para poder pararse… y embocar
  if ((ball.onGround || onLip) && speed < params.STOP_SPEED) {
    ball.slowTime += params.PHYSICS_STEP;
    if (ball.slowTime >= params.STOP_TIME && onLip) {
      holeOut(ctx, ball);
    } else if (ball.slowTime >= params.STOP_TIME) {
      restBall(ctx, ball, ctx.time + params.PHYSICS_STEP);
      events.push({ type: 'parada', id: ball.id });
    }
  } else {
    ball.slowTime = 0;
  }
}

// --- Reposo canónico (prompt 13) ---
//
// Una bola "parada" que siguiera siendo un cuerpo dinámico no estaría del todo quieta: cada paso
// la gravedad la hunde un pelo en el suelo y Rapier la empuja de vuelta, y Rapier guarda de un
// paso a otro las fuerzas de esos contactos ("arranque en caliente"). Por eso el mismo golpe no
// daba exactamente lo mismo a los 0,1 s que a los 10 s de pararse. Ahora, al pararse:
// - se coloca EXACTAMENTE apoyada en lo que pisa: centro = punto del suelo + normal × radio;
// - velocidad y giro a 0, y se reinicia lo acumulado (contadores, esperas de los obstáculos);
// - deja de simularse: cuerpo Fixed. Rapier no calcula contactos entre dos cuerpos fijos, así que
//   también se borran las fuerzas guardadas. Al golpear vuelve a ser dinámica, y siempre parte
//   del mismo estado;
// - sobre una plataforma móvil, cuerpo cinemático pegado a su punto de la plataforma.
// t: tiempo del hoyo al que corresponde la posición actual de la bola
export function restBall(ctx, ball, t) {
  const { RAPIER, obstacles } = ctx;
  const body = ball.body;
  if (ball.onConveyor) {
    wakeBall(ctx, ball); // sobre una cinta nunca está parada: la cinta la arrastra
    return;
  }
  if (ball.onGround && ball.groundPoint) {
    const c = body.translation();
    const n = ball.groundNormal;
    const p = ball.groundPoint;
    const d = (c.x - p.x) * n.x + (c.y - p.y) * n.y + (c.z - p.z) * n.z; // distancia al plano del suelo
    const k = BALL_RADIUS - d;
    body.setTranslation({ x: c.x + n.x * k, y: c.y + n.y * k, z: c.z + n.z * k }, false);
  }
  body.setLinvel(ZERO, false);
  body.setAngvel(ZERO, false);
  ball.anchor = ball.onGround ? obstacles.anchorOf(ball.groundHandle, body.translation(), t) : null;
  body.setBodyType(ball.anchor ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Fixed, false);
  if (!ball.anchor) ball.surfaceVelocity = ZERO;
  Object.assign(ball, { stopped: true, resting: true, slowTime: 0, skims: 0, velocityBefore: ZERO, knockedFrom: null, knockedBy: null });
  ball.cooldowns.clear();
}

// Vuelve a simularse (golpe, un obstáculo que la empuja o actúa sobre ella, colocarla…)
export function wakeBall(ctx, ball) {
  if (ball.resting) {
    ball.body.setBodyType(ctx.RAPIER.RigidBodyType.Dynamic, true);
    ball.resting = false;
    ball.anchor = null;
  }
  ball.stopped = false;
  ball.slowTime = 0;
}

// Tras cada paso, con la bola en reposo: lo único que la puede despertar
const WAKE_MARGIN = 0.005; // un obstáculo a menos de esto la despierta
const TILT_WAKE_COS = Math.cos((6 * Math.PI) / 180); // anclada sobre un suelo que se inclina más de 6°: se suelta
function afterRest(ctx, ball) {
  const { RAPIER, world, params, obstacles } = ctx;
  const t = ctx.time + params.PHYSICS_STEP;
  if (ball.anchor) {
    // Va con su plataforma: lo que pisa y lo que toca cambian
    detectGround(ctx, ball, t);
    ball.contacts = touchingTags(ctx, ball);
    // Prompt 15: si lo que pisa se inclina (un puente levadizo que sube, una trampilla que se abre),
    // la bola se suelta y rueda. Si no, se quedaría pegada al tablero mientras gira
    if (ball.onGround && ball.groundNormal.y < TILT_WAKE_COS) {
      wakeBall(ctx, ball);
      return;
    }
  }
  if (isOnCupLip(ctx, ball)) {
    holeOut(ctx, ball); // red de seguridad (ver isOnCupLip)
    return;
  }
  // ¿La toca una parte móvil de un obstáculo (que no sea su plataforma)? Entonces la empuja
  ctx.wakeShape ??= new RAPIER.Ball(BALL_RADIUS + WAKE_MARGIN);
  let touched = false;
  world.intersectionsWithShape(
    ball.body.translation(),
    { x: 0, y: 0, z: 0, w: 1 },
    ctx.wakeShape,
    (collider) => {
      const info = obstacles.byHandle.get(collider.handle);
      if (!info?.movil || info.sensor) return true;
      if (ball.anchor && info.obstacle.id === ball.anchor.obstacle && info.name === ball.anchor.body) return true;
      touched = true;
      return false; // con uno basta
    },
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    GROUND_RAY_GROUPS,
    undefined,
    ball.body,
  );
  if (touched) {
    wakeBall(ctx, ball);
    return;
  }
  // Zonas de los obstáculos (un ventilador puede ponerla en marcha: lo hace con wakeBall)
  runObstacleActions(ctx, ball, []);
}

// Material de una superficie en un punto: las paredes y la copa tienen el suyo; el suelo, el de
// la casilla (course.materialAt)
function materialOf(ctx, handle, point) {
  return ctx.courseColliders.materialByHandle.get(handle) ?? ctx.course.materialAt(point.x, point.z);
}

// Rayo hacia abajo desde el centro de la bola: ¿está tocando el suelo? ¿qué superficie?
// t: tiempo del hoyo al que corresponde la posición actual de la bola (para saber a qué
// velocidad se mueve lo que pisa durante el siguiente paso)
export function detectGround(ctx, ball, t) {
  const { RAPIER, world, params, courseColliders, obstacles } = ctx;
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
    const handle = hit.collider.handle;
    ball.groundNormal = { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z };
    ball.surface = courseColliders.tagByHandle.get(handle) ?? 'otro';
    ball.material = materialOf(ctx, handle, origin);
    ball.groundHandle = handle;
    ball.groundPoint = { x: origin.x, y: origin.y - hit.timeOfImpact, z: origin.z };
    const conveyor = obstacles.conveyorOf(handle);
    ball.onConveyor = Boolean(conveyor);
    ball.conveyorDrag = conveyor?.drag ?? 0;
    ball.surfaceVelocity = conveyor?.velocity ?? obstacles.pointVelocity(handle, ball.groundPoint, t, params.PHYSICS_STEP) ?? ZERO;
  } else {
    ball.onConveyor = false;
    ball.groundNormal = { x: 0, y: 1, z: 0 };
    ball.surface = null; // en el aire se queda con el último material que pisó
    ball.groundHandle = null;
    ball.groundPoint = null;
    ball.surfaceVelocity = ZERO;
  }
}

// Protección "antiatravesar": la bola tiene CCD, que evita que atraviese algo por ir muy rápida.
// Pero un obstáculo que se mueve puede EMPUJARLA contra una pared o el suelo (aplastarla), y
// entonces Rapier puede acabar sacándola por el otro lado. Si en este paso el centro de la bola
// ha cruzado la cara de una pared (o la del suelo yendo hacia abajo), la devolvemos al lado
// bueno, pegada a esa cara, y le quitamos la velocidad que la metía dentro.
function preventTunneling(ctx, ball) {
  const { RAPIER, world, courseColliders } = ctx;
  ctx.staticHandles ??= new Set(
    courseColliders.surfaces.filter((s) => s.tag === 'pared' || s.tag === 'suelo').map((s) => s.collider.handle),
  );
  const from = ball.current.position; // donde estaba antes del paso
  const to = ball.body.translation();
  const move = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const distance = length(move);
  if (distance < 1e-6) return;
  const dir = { x: move.x / distance, y: move.y / distance, z: move.z / distance };

  const hit = world.castRayAndGetNormal(
    new RAPIER.Ray(from, dir),
    distance,
    true,
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    GROUND_RAY_GROUPS,
    undefined,
    ball.body,
    (collider) => ctx.staticHandles.has(collider.handle), // solo el recorrido fijo
  );
  if (!hit || dot(hit.normal, dir) >= 0) return; // nada, o una cara vista por detrás
  const tag = courseColliders.tagByHandle.get(hit.collider.handle);
  if (tag === 'suelo' && dir.y >= 0) return; // atravesar el suelo hacia arriba es inofensivo

  const n = hit.normal;
  const toi = hit.timeOfImpact;
  ball.body.setTranslation(
    {
      x: from.x + dir.x * toi + n.x * BALL_RADIUS,
      y: from.y + dir.y * toi + n.y * BALL_RADIUS,
      z: from.z + dir.z * toi + n.z * BALL_RADIUS,
    },
    true,
  );
  const v = ball.body.linvel();
  const into = dot(v, n);
  if (into < 0) ball.body.setLinvel({ x: v.x - n.x * into, y: v.y - n.y * into, z: v.z - n.z * into }, true);
}

// Etiquetas de lo que la bola toca AHORA MISMO (con un margen de TOUCH_MARGIN), según su posición
// tras el paso. No se usan los contactos de Rapier para esto: Rapier los calcula al principio del
// paso y los guarda un tiempo por adelantado ("contactos predictivos"), así que tras un bote
// siguen apareciendo aunque la bola ya esté unos centímetros por encima del suelo.
const TOUCH_MARGIN = 0.003;
function touchingTags(ctx, ball) {
  const { RAPIER, world, courseColliders } = ctx;
  ctx.touchShape ??= new RAPIER.Ball(BALL_RADIUS + TOUCH_MARGIN);
  const tags = new Set();
  world.intersectionsWithShape(
    ball.body.translation(),
    { x: 0, y: 0, z: 0, w: 1 },
    ctx.touchShape,
    (collider) => {
      const tag = courseColliders.tagByHandle.get(collider.handle);
      if (tag) tags.add(tag);
      return true; // seguir buscando
    },
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    GROUND_RAY_GROUPS,
    undefined,
    ball.body,
  );
  return [...tags];
}

// Contactos de Rapier en este paso: [{ handle, tag, material, normal, pushed }]. La normal apunta
// desde la superficie hacia la bola. Hay un contacto por cada triángulo.
// pushed: Rapier ha frenado de verdad la bola contra esa superficie en este paso (si no, es un
// contacto "predictivo" de algo que aún no toca o que ya ha dejado de tocar)
// Aristas internas: en las mallas soldadas (suelo, copa, tubo), Rapier da también contactos con
// los triángulos VECINOS al que pisa la bola, con la normal inclinada hacia su arista. Rapier ya
// los corrige para su cálculo (FIX_INTERNAL_EDGES), pero manifold.normal() los da sin corregir, y
// el rebote de aquí los tomaba por choques y lanzaba la bola hacia arriba y de lado (se veía al
// cruzar triángulos estrechos, prompt 12). Por eso, si la bola toca la CARA de un triángulo de
// una malla, los contactos de arista de esa misma malla se descartan. En un borde de verdad (el
// labio de una rampa) no hay contacto de cara, así que ese contacto sí se queda.
const FACE_CONTACT = 0.995; // coseno: la normal del contacto es la de la cara del triángulo
function solverContacts(ctx, ball) {
  const { world, courseColliders } = ctx;
  const center = ball.body.translation();
  const velocity = ball.body.linvel(); // antes de aplicar ningún rebote
  const contacts = [];
  const meshesWithFaceContact = new Set();
  world.contactPairsWith(ball.collider, (other) => {
    const tag = courseColliders.tagByHandle.get(other.handle);
    if (!tag) return;
    world.contactPair(ball.collider, other, (manifold, flipped) => {
      if (manifold.numContacts() === 0) return;
      // manifold.normal() va del primer colisionador del par al segundo: si la bola es el primero
      // (flipped = false) apunta hacia la superficie, y hay que darle la vuelta
      const n = manifold.normal();
      const sign = flipped ? 1 : -1;
      const normal = { x: n.x * sign, y: n.y * sign, z: n.z * sign };
      const point = { x: center.x - normal.x * BALL_RADIUS, z: center.z - normal.z * BALL_RADIUS };
      const pushed = dot(velocity, normal) - dot(ball.velocityBefore, normal) >= MIN_SOLVER_PUSH;
      // ¿Contacto con la cara del triángulo (o con su arista)? Solo en las mallas soldadas
      const faces = courseColliders.faceNormalsByHandle.get(other.handle);
      let face = null;
      if (faces) {
        const k = (flipped ? manifold.subshape1() : manifold.subshape2()) * 3;
        face = normal.x * faces[k] + normal.y * faces[k + 1] + normal.z * faces[k + 2] >= FACE_CONTACT;
        if (face) meshesWithFaceContact.add(other.handle);
      }
      contacts.push({ handle: other.handle, tag, material: materialOf(ctx, other.handle, point), normal, pushed, face });
    });
  });
  return contacts.filter((c) => c.face !== false || !meshesWithFaceContact.has(c.handle));
}

// Rebote al estilo PhysX contra una superficie:
// - velocidad de choque = lo que la bola iba "contra" la superficie justo antes del paso;
// - si pasa de BOUNCE_THRESHOLD, sale despedida con rebote × esa velocidad (rebote del material);
// - si no, nada: Rapier (con rebote 0) ya ha frenado el choque y la bola sigue apoyada.
// Solo cuenta si Rapier ha frenado de verdad la bola contra esa superficie en este paso (si no,
// es un contacto "predictivo" de una superficie que aún no toca, o que ya ha dejado de tocar).
// Si dos triángulos con la misma normal tocan a la vez, el segundo ya no cambia nada.
const MIN_SOLVER_PUSH = 0.1; // m/s: menos que esto es solo la gravedad de un paso
function bounce(ctx, ball, { material, normal, handle, tag }, params) {
  const before = dot(ball.velocityBefore, normal);
  const impact = -before;
  if (impact <= params.BOUNCE_THRESHOLD) return;
  const v = ball.body.linvel();
  const current = dot(v, normal);
  if (current - before < MIN_SOLVER_PUSH) return; // Rapier no la ha frenado contra esto
  // Paredes del recorrido: WALL_RESTITUTION (prompt 20b) si no es −1; si no, el rebote del material
  const wall = params.WALL_RESTITUTION >= 0 && ctx.courseColliders.wallHandles.has(handle);
  const restitution = wall ? params.WALL_RESTITUTION : params.SURFACES[material].restitution;
  const target = restitution * impact; // velocidad de salida
  if (current >= target) return;
  const push = target - current;
  ball.body.setLinvel({ x: v.x + normal.x * push, y: v.y + normal.y * push, z: v.z + normal.z * push }, true);
  bounceEvent(ctx, ball, impact, material, tag === 'pared' || normal.y < 0.7 ? 'pared' : 'suelo');
}

// Prompt 21: aviso 'rebote' para el sonido y los efectos del cliente. Solo AVISA: lee la bola pero no
// cambia nada de la simulación (ball.sound no lo usa la física). Limitado por bola: un enfriamiento y un
// "cubo de fichas" de BOUNCE_EVENT_MAX por segundo
function bounceEvent(ctx, ball, impact, material, tipo) {
  if (impact < BOUNCE_SOUND_SPEED) return;
  const t = ctx.time + ctx.params.PHYSICS_STEP;
  const sound = (ball.sound ??= { last: -Infinity, refill: t, tokens: BOUNCE_EVENT_MAX });
  sound.tokens = Math.min(BOUNCE_EVENT_MAX, sound.tokens + (t - sound.refill) * BOUNCE_EVENT_MAX);
  sound.refill = t;
  if (t - sound.last < BOUNCE_EVENT_COOLDOWN || sound.tokens < 1) return;
  sound.tokens -= 1;
  sound.last = t;
  const p = ball.body.translation();
  const mm = (x) => Math.round(x * 1000) / 1000;
  ctx.events.push({
    type: 'rebote',
    id: ball.id,
    position: { x: mm(p.x), y: mm(p.y), z: mm(p.z) },
    velocidad: Math.round(impact * 100) / 100,
    superficie: material,
    tipo,
    t: Math.round(t * 10000) / 10000,
  });
}

// Ajuste arcade para los rebotes: al chocar con una pared la velocidad cambia de sentido,
// pero el giro no. En la realidad, ese giro "al revés" frena mucho la bola contra el suelo
// (como en el billar). Para que rebote con alegría, tras tocar una pared ponemos el giro de
// rodadura que corresponde a la nueva velocidad: ω = (normal del suelo × v) / r.
// amount (prompt 20b, WALL_SPIN_ALIGN): 1 = ese giro entero (lo de siempre); 0 = no se toca (física
// pura); en medio, una mezcla ω_viejo + amount × (ω_rodar − ω_viejo)
export function alignSpinToVelocity(ball, amount = 1) {
  if (amount <= 0) return;
  const v = ball.body.linvel();
  const n = ball.groundNormal;
  const roll = {
    x: (n.y * v.z - n.z * v.y) / BALL_RADIUS,
    y: (n.z * v.x - n.x * v.z) / BALL_RADIUS,
    z: (n.x * v.y - n.y * v.x) / BALL_RADIUS,
  };
  if (amount >= 1) {
    ball.body.setAngvel(roll, true);
    return;
  }
  const w = ball.body.angvel();
  ball.body.setAngvel({ x: w.x + amount * (roll.x - w.x), y: w.y + amount * (roll.y - w.y), z: w.z + amount * (roll.z - w.z) }, true);
}

// Ajuste arcade para el borde del agujero (ver CUP_LIP_MAX_UP_SPEED en constants.js): mientras la
// bola pasa a ras de suelo por encima del agujero, su velocidad hacia arriba no puede pasar del
// límite. Así el canto del otro lado no la lanza por los aires; pasa de largo con un saltito.
function limitLipHop(ctx, ball) {
  const hole = ctx.course.hole;
  if (!hole) return;
  const p = ball.body.translation();
  const overHole = Math.hypot(p.x - hole.position.x, p.z - hole.position.z) < hole.radius + BALL_RADIUS;
  const nearFloor = p.y < hole.position.y + BALL_RADIUS * 1.5;
  const v = ball.body.linvel();
  const max = ctx.params.CUP_LIP_MAX_UP_SPEED;
  if (overHole && nearFloor && v.y > max) ball.body.setLinvel({ x: v.x, y: max, z: v.z }, true);
}

// Red de seguridad: ¿está la bola en el borde del agujero, con el centro dentro de su radio y a la
// altura del césped (sin haber caído)? Si se queda parada así, se da por embocada: en el juego
// nunca debe quedarse una bola "colgando" del borde sin entrar
function isOnCupLip(ctx, ball) {
  const hole = ctx.course.hole;
  if (!hole) return false;
  const p = ball.body.translation();
  const inside = Math.hypot(p.x - hole.position.x, p.z - hole.position.z) < hole.radius;
  const atRim = p.y > hole.position.y - CUP_DEPTH + BALL_RADIUS && p.y < hole.position.y + BALL_RADIUS + 0.05;
  return inside && atRim;
}

function holeOut(ctx, ball) {
  settleInCup(ctx, ball);
  ctx.events.push({ type: 'embocada', id: ball.id });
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
  ball.material = 'copa';
}
