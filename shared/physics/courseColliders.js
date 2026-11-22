// Colisionadores del recorrido a partir de las partes de buildCourse().
// Usan exactamente los mismos triángulos que se dibujan: lo que se ve es con lo que se choca.

import { CUP_DEPTH, HOLE_SENSOR_RADIUS, HOLE_SENSOR_HEIGHT } from '../constants.js';
import { PHYSICAL_TAGS, partMaterial, applySurfaceMaterial } from './materials.js';
import { weldWallMesh } from './wallWeld.js';

export function createCourseColliders(RAPIER, world, course, params) {
  const surfaces = []; // [{ collider, tag, material }]
  const tagByHandle = new Map(); // para saber qué superficie toca la bola
  const materialByHandle = new Map(); // y de qué material es (null en el suelo: course.materialAt)
  // Normales de cara de cada triángulo de las mallas "de una cara" (suelo, copa, tubo): ball.js
  // las usa para distinguir un contacto con la cara de un triángulo de uno con su arista
  const faceNormalsByHandle = new Map();
  const wallHandles = new Set(); // prompt 20b: paredes del recorrido (WALL_RESTITUTION / WALL_FRICTION)

  // Paredes (prompt 20b): con WALL_JOINT_FIX se sueldan (wallWeld.js) y llevan FIX_INTERNAL_EDGES y
  // normales de cara, como el suelo. Se pueden rehacer en vivo (rebuildWalls)
  let wallsFixed = Boolean(params.WALL_JOINT_FIX);

  function addPart(tag, rawMaterial, geometry) {
    const material = partMaterial(tag, rawMaterial);

    let vertices = new Float32Array(geometry.attributes.position.array);
    let indices = geometry.index
      ? new Uint32Array(geometry.index.array)
      : Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i); // sin índice: 0, 1, 2…
    const weld = tag === 'pared' && wallsFixed;
    if (weld) ({ vertices, indices } = weldWallMesh(vertices, indices));

    // FIX_INTERNAL_EDGES (corrección de bordes internos). Arregla dos fallos de verdad de Rapier:
    // - "aristas fantasma": en el suelo, sin él, la bola choca con el canto del triángulo (o pieza)
    //   vecino al pasar de uno a otro, aunque estén a la misma altura, y da tirones y saltitos.
    //   Funciona solo dentro de una misma malla: por eso el suelo es una sola malla soldada;
    // - hace los triángulos "de una cara": ignora los choques por detrás. En la copa esto es
    //   importante: la bola se hunde unos milímetros en el suelo al rodar y, sin él, chocaba por
    //   detrás con el canto superior de la copa al pasar por encima del agujero, como si fuera un
    //   escalón, y salía volando.
    // El tubo, igual: es una malla soldada y la bola va SIEMPRE por dentro (caras hacia dentro)
    const oneSided = tag === 'suelo' || tag === 'copa' || tag === 'tubo' || weld;
    const collider = createTrimesh(RAPIER, world, vertices, indices, oneSided, tag);
    if (oneSided) faceNormalsByHandle.set(collider.handle, faceNormals(vertices, indices));
    applySurfaceMaterial(RAPIER, collider, material, params, tag === 'pared');
    if (tag === 'pared') wallHandles.add(collider.handle);
    surfaces.push({ collider, tag, material, part: { tag, rawMaterial, geometry } });
    tagByHandle.set(collider.handle, tag);
    materialByHandle.set(collider.handle, material);
  }

  for (const { tag, material: rawMaterial, geometry } of course.parts) {
    if (PHYSICAL_TAGS.includes(tag)) addPart(tag, rawMaterial, geometry);
  }

  // Rehace solo los colisionadores de pared si cambia WALL_JOINT_FIX. Devuelve true si los ha rehecho
  function rebuildWalls() {
    const fixed = Boolean(params.WALL_JOINT_FIX);
    if (fixed === wallsFixed) return false;
    wallsFixed = fixed;
    const walls = surfaces.filter((s) => s.tag === 'pared');
    for (const wall of walls) {
      const handle = wall.collider.handle;
      world.removeCollider(wall.collider, false);
      tagByHandle.delete(handle);
      materialByHandle.delete(handle);
      faceNormalsByHandle.delete(handle);
      wallHandles.delete(handle);
      surfaces.splice(surfaces.indexOf(wall), 1);
    }
    for (const { part } of walls) addPart(part.tag, part.rawMaterial, part.geometry);
    return true;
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

  return { surfaces, tagByHandle, materialByHandle, faceNormalsByHandle, wallHandles, holeSensor, rebuildWalls };
}

// Normal (unitaria) de cada triángulo, según el orden de sus vértices: [x, y, z, x, y, z…]
function faceNormals(vertices, indices) {
  const normals = new Float32Array(indices.length);
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = [indices[k] * 3, indices[k + 1] * 3, indices[k + 2] * 3];
    const ux = vertices[b] - vertices[a], uy = vertices[b + 1] - vertices[a + 1], uz = vertices[b + 2] - vertices[a + 2];
    const vx = vertices[c] - vertices[a], vy = vertices[c + 1] - vertices[a + 1], vz = vertices[c + 2] - vertices[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    normals[k] = nx / length;
    normals[k + 1] = ny / length;
    normals[k + 2] = nz / length;
  }
  return normals;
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
