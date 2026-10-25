// Consultas de solo lectura sobre el mundo de la física, para las pruebas y la depuración
// (npm run test:holes): qué hay debajo de un punto, con qué choca una bola si avanza en línea
// recta y qué colisionadores se meten en un volumen. No cambian nada.
// Cada resultado dice la etiqueta física (suelo, pared, copa, terreno…) y si es un obstáculo.

import { GROUND_RAY_GROUPS } from './ball.js';

export function createQueries(ctx) {
  const { RAPIER, world, courseColliders, obstacles } = ctx;
  const describe = (collider) => ({
    tag: courseColliders.tagByHandle.get(collider.handle) ?? 'otro',
    obstacle: obstacles.byHandle.has(collider.handle),
  });
  const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

  return {
    // Lo primero que encuentra un rayo desde origin en la dirección dir: { tag, obstacle, distance }
    ray(origin, dir, maxDistance = 100) {
      const hit = world.castRay(
        new RAPIER.Ray(origin, dir),
        maxDistance,
        true,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        GROUND_RAY_GROUPS, // sin bolas
      );
      return hit ? { ...describe(hit.collider), distance: hit.timeOfImpact } : null;
    },

    // Una bola de este radio que avanza en línea recta: lo primero con lo que choca
    castBall(origin, dir, maxDistance, radius) {
      const hit = world.castShape(
        origin,
        IDENTITY,
        dir,
        new RAPIER.Ball(radius),
        0,
        maxDistance,
        true,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        GROUND_RAY_GROUPS,
      );
      return hit ? { ...describe(hit.collider), distance: hit.time_of_impact ?? hit.timeOfImpact } : null;
    },

    // Colisionadores que se meten en un cilindro vertical (centro, radio, media altura)
    inCylinder(center, radius, halfHeight) {
      const found = [];
      world.intersectionsWithShape(
        center,
        IDENTITY,
        new RAPIER.Cylinder(halfHeight, radius),
        (collider) => {
          found.push(describe(collider));
          return true; // seguir buscando
        },
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        GROUND_RAY_GROUPS,
      );
      return found;
    },
  };
}
