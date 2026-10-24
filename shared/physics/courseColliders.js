// Colisionadores del recorrido a partir de las partes de buildCourse().
// Usan exactamente los mismos triángulos que se dibujan: lo que se ve es con lo que se choca.

import { CUP_DEPTH, HOLE_SENSOR_RADIUS, HOLE_SENSOR_HEIGHT } from '../constants.js';
import { PHYSICAL_TAGS, applySurfaceMaterial } from './materials.js';

export function createCourseColliders(RAPIER, world, course, params) {
  const surfaces = []; // [{ collider, tag }]
  const tagByHandle = new Map(); // para saber qué superficie toca la bola

  for (const { tag, geometry } of course.parts) {
    if (!PHYSICAL_TAGS.includes(tag)) continue;

    const vertices = new Float32Array(geometry.attributes.position.array);
    const indices = geometry.index
      ? new Uint32Array(geometry.index.array)
      : Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i); // sin índice: 0, 1, 2…

    // FIX_INTERNAL_EDGES (corrección de bordes internos):
    // - en el suelo, tiene en cuenta los triángulos vecinos para que la bola no dé saltitos al
    //   pasar de un triángulo (o pieza) a otro;
    // - además hace los triángulos "de una cara": ignora los choques por detrás. En la copa
    //   esto es importante: la bola se hunde unos milímetros en el suelo al rodar y, sin él,
    //   chocaba por detrás con el canto superior de la copa al pasar por encima del agujero,
    //   como si fuera un escalón, y salía volando.
    const oneSided = tag === 'suelo' || tag === 'copa';
    const collider = createTrimesh(RAPIER, world, vertices, indices, oneSided, tag);
    applySurfaceMaterial(RAPIER, collider, tag, params);
    surfaces.push({ collider, tag });
    tagByHandle.set(collider.handle, tag);
  }

  // Sensor del hoyo: un cilindro bajito en el fondo de la copa. Es un sensor: no frena la
  // bola, solo nos deja preguntar si la está tocando
  let holeSensor = null;
  if (course.hole) {
    const { x, y, z } = course.hole.position;
    holeSensor = world.createCollider(
      RAPIER.ColliderDesc.cylinder(HOLE_SENSOR_HEIGHT / 2, HOLE_SENSOR_RADIUS)
        .setTranslation(x, y - CUP_DEPTH + HOLE_SENSOR_HEIGHT / 2, z)
        .setSensor(true),
    );
  }

  return { surfaces, tagByHandle, holeSensor };
}

function createTrimesh(RAPIER, world, vertices, indices, fixInternalEdges, tag) {
  if (fixInternalEdges) {
    try {
      return world.createCollider(
        RAPIER.ColliderDesc.trimesh(vertices, indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),
      );
    } catch (error) {
      console.warn(`No se pudo crear "${tag}" con FIX_INTERNAL_EDGES; se crea sin él.`, error);
    }
  }
  return world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
}
