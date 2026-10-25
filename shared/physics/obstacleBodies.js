// Cuerpos de Rapier de los obstáculos (course.obstacles).
//
// - Las partes que no se mueven son cuerpos fijos (fixed).
// - Las que se mueven son cuerpos CINEMÁTICOS (kinematicPositionBased): antes de cada paso se les
//   dice dónde tienen que estar al final del paso (setNextKinematicTranslation/Rotation, con
//   pose(t)). Rapier calcula con eso su velocidad, así que empujan a la bola de forma realista en
//   vez de teletransportarse a través de ella.
// - La bola necesita saber la velocidad de lo que pisa (para la rodadura, la parada y el golpe
//   sobre una plataforma): pointVelocity la calcula exacta con pose(t) y pose(t + dt).
// - Algunos colisionadores son zonas (sensores) o llevan una acción (ver obstacleActions.js), y
//   las cintas llevan "conveyor": la velocidad con la que arrastran lo que tienen encima.

import { applySurfaceMaterial } from './materials.js';

export function createObstacleBodies(RAPIER, world, obstacles, params) {
  const bodies = []; // [{ obstacle, name, movil, rigidBody }]
  const colliders = []; // [{ collider, material }] para aplicar los materiales en vivo
  // handle del colisionador → { obstacle, name, movil, tag, material, sensor, action, conveyor }
  const byHandle = new Map();

  for (const obstacle of obstacles) {
    const poses = obstacle.poseAt(0);
    for (const body of obstacle.bodies) {
      const { position, rotation } = poses.get(body.name);
      const desc = (body.movil ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed())
        .setTranslation(position.x, position.y, position.z)
        .setRotation(rotation);
      const rigidBody = world.createRigidBody(desc);
      bodies.push({ obstacle, name: body.name, movil: body.movil, rigidBody });

      for (const shape of body.colliders) {
        const collider = world.createCollider(colliderDesc(RAPIER, shape), rigidBody);
        applySurfaceMaterial(RAPIER, collider, shape.material, params);
        colliders.push({ collider, material: shape.material });
        byHandle.set(collider.handle, {
          obstacle,
          name: body.name,
          movil: body.movil,
          tag: shape.sensor ? null : shape.tag, // una zona no es una superficie
          material: shape.material,
          sensor: Boolean(shape.sensor),
          action: shape.action ?? null,
          // Cinta (siempre fija): velocidad de arrastre hacia su norte local, ya en el mundo
          conveyor: shape.conveyor
            ? {
                velocity: obstacle.directionToWorld(body.name, { x: 0, y: 0, z: -shape.conveyor.speed }, 0),
                drag: shape.conveyor.drag,
              }
            : null,
        });
      }
    }
  }

  // Antes de cada paso: dónde tiene que estar cada parte móvil al final del paso (instante t)
  function setTargets(t) {
    for (const { obstacle, name, movil, rigidBody } of bodies) {
      if (!movil) continue;
      const { position, rotation } = obstacle.poseAt(t).get(name);
      rigidBody.setNextKinematicTranslation(position);
      rigidBody.setNextKinematicRotation(rotation);
    }
  }

  // Velocidad (m/s) del punto "point" (en el mundo, en el instante t) del cuerpo al que pertenece
  // el colisionador "handle", durante el siguiente paso. null si no es de un obstáculo móvil.
  function pointVelocity(handle, point, t, dt) {
    const info = byHandle.get(handle);
    if (!info?.movil) return null;
    const local = info.obstacle.toLocal(info.name, point, t);
    const next = info.obstacle.toWorld(info.name, local, t + dt);
    return { x: (next.x - point.x) / dt, y: (next.y - point.y) / dt, z: (next.z - point.z) / dt };
  }

  // "Ancla" de un punto sobre una parte móvil: para volver a ese mismo punto de la plataforma
  // aunque se haya movido (último sitio de golpe)
  function anchorOf(handle, point, t) {
    const info = byHandle.get(handle);
    if (!info?.movil) return null;
    return { obstacle: info.obstacle.id, body: info.name, local: info.obstacle.toLocal(info.name, point, t) };
  }

  function anchorToWorld(anchor, t) {
    const obstacle = obstacles.find((o) => o.id === anchor.obstacle);
    return obstacle ? obstacle.toWorld(anchor.body, anchor.local, t) : null;
  }

  function applyParams() {
    for (const { collider, material } of colliders) applySurfaceMaterial(RAPIER, collider, material, params);
  }

  // Si el colisionador es una cinta: { velocity, drag }; si no, null
  const conveyorOf = (handle) => byHandle.get(handle)?.conveyor ?? null;

  return { byHandle, setTargets, pointVelocity, anchorOf, anchorToWorld, conveyorOf, applyParams };
}

function colliderDesc(RAPIER, shape) {
  let desc;
  if (shape.shape === 'caja') {
    desc = shape.round > 0 ? RAPIER.ColliderDesc.roundCuboid(...shape.half, shape.round) : RAPIER.ColliderDesc.cuboid(...shape.half);
  } else if (shape.shape === 'cilindro') {
    desc = RAPIER.ColliderDesc.cylinder(shape.halfHeight, shape.radius);
  } else {
    desc = RAPIER.ColliderDesc.ball(shape.radius);
  }
  const [x, y, z] = shape.position;
  const [qx, qy, qz, qw] = shape.rotation;
  return desc
    .setTranslation(x, y, z)
    .setRotation({ x: qx, y: qy, z: qz, w: qw })
    .setSensor(Boolean(shape.sensor));
}
