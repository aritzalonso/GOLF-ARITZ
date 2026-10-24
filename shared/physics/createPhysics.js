// Mundo de física compartido. No depende ni del navegador ni de Node: RAPIER llega como
// parámetro (quien lo usa ya ha hecho RAPIER.init()), así funciona igual en los dos sitios.
//
// Uso:
//   const physics = createPhysics(RAPIER, course);   // course = buildCourse(datosDelHoyo)
//   physics.addBall(id, posicion) / removeBall(id) / placeBall(id, posicion)
//   physics.hit(id, { x, z }, velocidad)             // true si se ha podido golpear
//   const alpha = physics.step(dtReal)               // avanza con paso fijo
//   physics.getState()                               // estado de cada bola
//   physics.drainEvents()                            // [{ type: 'parada' | 'embocada', id }]
//   physics.params / physics.applyParams()           // ajustes en vivo

import { defaultParams } from './params.js';
import { applySurfaceMaterial } from './materials.js';
import { createCourseColliders } from './courseColliders.js';
import { createBall, placeBall, hitBall, beforeStep, afterStep, saveTransform } from './ball.js';

// Si el navegador se queda parado un rato (pestaña en segundo plano), no intentamos
// recuperar todo el tiempo perdido de golpe: como mucho 8 pasos por llamada
const MAX_STEPS_PER_CALL = 8;

export function createPhysics(RAPIER, course) {
  const params = defaultParams();
  const world = new RAPIER.World({ x: 0, y: -params.GRAVITY, z: 0 });
  world.timestep = params.PHYSICS_STEP;

  const courseColliders = createCourseColliders(RAPIER, world, course, params);
  const balls = new Map();
  const events = [];
  const ctx = { RAPIER, world, params, course, courseColliders, events };
  let accumulator = 0;

  function addBall(id, position) {
    removeBall(id);
    balls.set(id, createBall(ctx, id, position));
  }

  function removeBall(id) {
    const ball = balls.get(id);
    if (!ball) return;
    world.removeRigidBody(ball.body); // también quita su colisionador
    balls.delete(id);
  }

  function singleStep() {
    for (const ball of balls.values()) beforeStep(ctx, ball);
    world.step();
    for (const ball of balls.values()) {
      afterStep(ctx, ball);
      saveTransform(ball);
    }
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
      contacts: ball.contacts,
      groundNormal: ball.groundNormal,
      holed: ball.holed,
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
    for (const { collider, tag } of courseColliders.surfaces) {
      applySurfaceMaterial(RAPIER, collider, tag, params);
    }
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
      if (ball) placeBall(ball, position);
    },
    hit(id, direction, speed) {
      const ball = balls.get(id);
      return ball ? hitBall(ctx, ball, direction, speed) : false;
    },
    step,
    getState,
    getBallState,
    drainEvents: () => events.splice(0),
    // Líneas de todos los colisionadores, para dibujarlos al depurar (F3)
    debugLines: () => world.debugRender(),
    dispose: () => world.free(),
  };
}
