// Mundo de física compartido. No depende ni del navegador ni de Node: RAPIER llega como
// parámetro (quien lo usa ya ha hecho RAPIER.init()), así funciona igual en los dos sitios.
//
// Uso:
//   const physics = createPhysics(RAPIER, course);   // course = buildCourse(datosDelHoyo)
//   physics.addBall(id, posicion) / removeBall(id) / placeBall(id, posicion)
//   physics.hit(id, { x, z }, velocidad)             // true si se ha podido golpear
//   physics.dropBall(id, posicion)                   // la deja en el aire y cae (laboratorio)
//   physics.getShotStats(id)                         // medidas del último golpe o caída
//   const alpha = physics.step(dtReal)               // avanza con paso fijo
//   physics.getState()                               // estado de cada bola
//   physics.drainEvents()                            // [{ type: 'parada' | 'embocada', id }]
//   physics.params / physics.applyParams()           // ajustes en vivo
//   physics.stepCount                                // pasos dados desde que se creó el mundo
//   physics.time                                     // tiempo del hoyo: stepCount × PHYSICS_STEP
//   physics.anchorOf(id) / anchorToWorld(ancla)      // punto de un obstáculo móvil bajo la bola
//
// Cada bola tiene un contador de "teletransportes" (teleports) que sube cada vez que se coloca de
// golpe (al crearla, al reaparecer, al reiniciar). Sobrevive a quitar y volver a poner la bola,
// y sirve al cliente para saber cuándo NO debe interpolar (la bola salta).

import { defaultParams } from './params.js';
import { applySurfaceMaterial } from './materials.js';
import { createCourseColliders } from './courseColliders.js';
import { createBall, placeBall, hitBall, beforeStep, afterStep, saveTransform, detectGround, restBall, wakeBall } from './ball.js';
import { createObstacleBodies } from './obstacleBodies.js';
import { createShotStats } from './shotStats.js';
import { createQueries } from './queries.js';
import { createBallCollisions } from './ballCollisions.js';

// Si el navegador se queda parado un rato (pestaña en segundo plano), no intentamos
// recuperar todo el tiempo perdido de golpe: como mucho 8 pasos por llamada
const MAX_STEPS_PER_CALL = 8;

export function createPhysics(RAPIER, course) {
  const params = defaultParams();
  const world = new RAPIER.World({ x: 0, y: -params.GRAVITY, z: 0 });
  world.timestep = params.PHYSICS_STEP;

  const courseColliders = createCourseColliders(RAPIER, world, course, params);
  // Obstáculos: sus colisionadores se apuntan en los mismos mapas que los del recorrido (tag y
  // material), así la bola rebota, rueda y se para sobre ellos igual que sobre el resto
  const obstacles = createObstacleBodies(RAPIER, world, course.obstacles ?? [], params);
  for (const [handle, info] of obstacles.byHandle) {
    if (info.sensor) continue; // las zonas no son superficies
    courseColliders.tagByHandle.set(handle, info.tag);
    courseColliders.materialByHandle.set(handle, info.material);
  }
  // Un paso sin bolas para que Rapier prepare sus consultas (rayos, solapamientos): sin él, hasta
  // el primer paso de verdad el rayo de suelo no ve nada, y una bola colocada al empezar no sabría
  // qué pisa (por ejemplo, una cinta). No mueve nada: no hay cuerpos dinámicos
  obstacles.setTargets(0);
  world.step();

  const balls = new Map();
  const events = [];
  // time: tiempo del hoyo al empezar el paso que se está calculando
  const ctx = { RAPIER, world, params, course, courseColliders, obstacles, events, time: 0 };
  // Evento de un obstáculo que actúa sobre una bola (o de una salpicadura): llega a los clientes
  ctx.emitObstacleEvent = (event) =>
    events.push({ type: 'obstaculo', ...event, t: Math.round((ctx.time + params.PHYSICS_STEP) * 10000) / 10000 });
  const teleports = new Map(); // id → veces que la bola se ha colocado de golpe
  const shotStats = new Map(); // id → medidor del último golpe o caída
  let accumulator = 0;
  let stepCount = 0;

  const countTeleport = (id) => teleports.set(id, (teleports.get(id) ?? 0) + 1);
  ctx.countTeleport = countTeleport; // también lo usan los portales y el cañón

  const holeTime = () => stepCount * params.PHYSICS_STEP;
  // Colisión entre bolas (prompt 20): desactivada hasta que la sala diga lo contrario
  const ballCollisions = createBallCollisions(ctx, balls);

  function addBall(id, position) {
    removeBall(id);
    const ball = createBall(ctx, id, position);
    balls.set(id, ball);
    detectGround(ctx, ball, holeTime()); // ya sabe qué pisa (por ejemplo una plataforma que se mueve)
    restBall(ctx, ball, holeTime()); // nace en reposo canónico
    countTeleport(id);
  }

  function removeBall(id) {
    const ball = balls.get(id);
    if (!ball) return;
    world.removeRigidBody(ball.body); // también quita su colisionador
    balls.delete(id);
    shotStats.get(id)?.finish('fuera'); // si estaba midiendo un golpe, acaba aquí
  }

  function singleStep() {
    ctx.time = holeTime();
    obstacles.setTargets(ctx.time + params.PHYSICS_STEP); // dónde estarán al final del paso
    ballCollisions.beforeStep(); // despierta a las paradas que va a tocar otra bola
    for (const ball of balls.values()) beforeStep(ctx, ball);
    world.step();
    ballCollisions.resolveContacts(); // rebote bola-bola
    for (const ball of balls.values()) {
      afterStep(ctx, ball);
      saveTransform(ball);
      const stats = shotStats.get(ball.id);
      if (stats) {
        stats.update(ball.current.position, ball.contacts.length > 0, params.PHYSICS_STEP);
        if (ball.holed) stats.finish('embocada');
        else if (ball.stopped) stats.finish('parada');
      }
    }
    ballCollisions.afterStep(); // fantasmas que se aclaran, bolas atascadas
    stepCount++;
  }

  // Acumulador de tiempo: el tiempo real de cada fotograma se va sumando y se gastan
  // tantos pasos fijos como quepan. Devuelve alpha (0..1): cuánto del siguiente paso ha
  // pasado ya, para que el cliente interpole entre el paso anterior y el actual.
  function step(dtReal) {
    const stepSize = params.PHYSICS_STEP;
    accumulator += dtReal;
    let steps = 0;
    while (accumulator >= stepSize && steps < MAX_STEPS_PER_CALL) {
      singleStep();
      accumulator -= stepSize;
      steps++;
    }
    if (accumulator >= stepSize) accumulator %= stepSize; // tiempo que no recuperamos
    return accumulator / stepSize;
  }

  function describeBall(ball) {
    const velocity = ball.body.linvel();
    return {
      id: ball.id,
      position: ball.current.position,
      rotation: ball.current.rotation,
      previousPosition: ball.previous.position,
      previousRotation: ball.previous.rotation,
      velocity,
      speed: Math.hypot(velocity.x, velocity.y, velocity.z),
      stopped: ball.stopped,
      onGround: ball.onGround,
      surface: ball.surface,
      material: ball.material,
      contacts: ball.contacts,
      groundNormal: ball.groundNormal,
      holed: ball.holed,
      hidden: Boolean(ball.captured), // dentro de un cañón: no se dibuja
      // Prompt 20: fantasma (no choca con otras bolas). Sin colisión en la sala, ninguna se marca
      ghost: ctx.ballCollision && Boolean(ball.ghost),
      onConveyor: ball.onConveyor,
      teleports: teleports.get(ball.id) ?? 0,
    };
  }

  function getState() {
    return [...balls.values()].map(describeBall);
  }

  // Estado de una sola bola, o null si no existe
  function getBallState(id) {
    const ball = balls.get(id);
    return ball ? describeBall(ball) : null;
  }

  // Aplica al mundo los parámetros cambiados en params, sin recargar nada
  function applyParams() {
    world.gravity = { x: 0, y: -params.GRAVITY, z: 0 };
    world.timestep = params.PHYSICS_STEP;
    // Prompt 20b: uniones de pared limpias (WALL_JOINT_FIX) → se rehacen los colisionadores de pared
    if (courseColliders.rebuildWalls()) ctx.staticHandles = undefined; // preventTunneling los vuelve a buscar
    for (const { collider, material, tag } of courseColliders.surfaces) {
      applySurfaceMaterial(RAPIER, collider, material, params, tag === 'pared');
    }
    obstacles.applyParams();
    for (const ball of balls.values()) {
      ball.body.setLinearDamping(params.LINEAR_DAMPING);
      ball.body.setAngularDamping(params.ANGULAR_DAMPING);
      ball.collider.setDensity(params.BALL_DENSITY);
    }
  }

  return {
    params,
    applyParams,
    addBall,
    removeBall,
    placeBall(id, position) {
      const ball = balls.get(id);
      if (!ball) return;
      placeBall(ctx, ball, position);
      detectGround(ctx, ball, holeTime());
      restBall(ctx, ball, holeTime());
      countTeleport(id);
    },
    hit(id, direction, speed) {
      const ball = balls.get(id);
      if (!ball || !hitBall(ctx, ball, direction, speed)) return false;
      shotStats.set(id, createShotStats(ball.body.translation()));
      return true;
    },
    // Coloca la bola en el aire y la deja caer (con placeBall se quedaría "parada" allí)
    dropBall(id, position) {
      const ball = balls.get(id);
      if (!ball || ball.holed) return false;
      placeBall(ctx, ball, position);
      detectGround(ctx, ball, holeTime());
      wakeBall(ctx, ball);
      countTeleport(id);
      shotStats.set(id, createShotStats(position));
      return true;
    },
    // Prompt 20: colisión entre bolas (ajuste de la sala)
    setBallCollision: (on) => ballCollisions.setEnabled(on),
    get ballCollision() {
      return ctx.ballCollision;
    },
    getShotStats: (id) => shotStats.get(id)?.result() ?? null,
    step,
    get stepCount() {
      return stepCount;
    },
    get time() {
      return holeTime();
    },
    // Si la bola está sobre un obstáculo móvil, el punto de ese obstáculo donde está (o null)
    anchorOf(id) {
      const ball = balls.get(id);
      if (!ball?.onGround || ball.groundHandle === null) return null;
      return obstacles.anchorOf(ball.groundHandle, ball.body.translation(), holeTime());
    },
    // Dónde está ahora en el mundo un punto anclado a un obstáculo
    anchorToWorld: (anchor) => obstacles.anchorToWorld(anchor, holeTime()),
    getState,
    getBallState,
    drainEvents: () => events.splice(0),
    // Líneas de todos los colisionadores, para dibujarlos al depurar (F3)
    debugLines: () => world.debugRender(),
    // Consultas de solo lectura (rayos, formas) para las pruebas: ver queries.js
    query: createQueries(ctx),
    dispose: () => world.free(),
  };
}
