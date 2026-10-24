// Funciones de bajo nivel para crear geometría del recorrido.
// Solo usan el núcleo de Three.js (nada del navegador), así que funcionan también en Node.
// Los puntos "en planta" se escriben como { x, z }.

import * as THREE from 'three';

export const UP = new THREE.Vector3(0, 1, 0);
export const DOWN = new THREE.Vector3(0, -1, 0);

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _normal = new THREE.Vector3();

// Añade un triángulo a una lista de posiciones.
// "facing" indica hacia dónde debe mirar su cara visible: si el orden de los vértices
// la deja mirando al lado contrario, se le da la vuelta. Así no hay que acertar el orden a mano.
export function pushTriangle(out, a, b, c, facing) {
  _ab.subVectors(b, a);
  _ac.subVectors(c, a);
  _normal.crossVectors(_ab, _ac);
  if (_normal.dot(facing) < 0) [b, c] = [c, b];
  out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

// Cuadrilátero a, b, c, d (en orden, recorriendo su contorno) partido en dos triángulos
export function pushQuad(out, a, b, c, d, facing) {
  pushTriangle(out, a, b, c, facing);
  pushTriangle(out, a, c, d, facing);
}

export function geometryFromPositions(out) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Bloque rectangular en planta (x0..x1, z0..z1) cuyo suelo y techo pueden estar inclinados.
// bottom y top son un número o una función (x, z) => y.
// Sirve para paredes, faldones, postes y las paredes inclinadas de la rampa.
export function block({ x0, x1, z0, z1, bottom, top, withTop = true, withBottom = true }) {
  const heightAt = (h, x, z) => (typeof h === 'function' ? h(x, z) : h);
  const corners = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  const lower = corners.map(([x, z]) => new THREE.Vector3(x, heightAt(bottom, x, z), z));
  const upper = corners.map(([x, z]) => new THREE.Vector3(x, heightAt(top, x, z), z));

  const out = [];
  if (withTop) pushQuad(out, upper[0], upper[1], upper[2], upper[3], UP);
  if (withBottom) pushQuad(out, lower[0], lower[1], lower[2], lower[3], DOWN);

  // Las 4 caras laterales miran hacia fuera, desde el centro del bloque hacia cada lado
  const centerX = (x0 + x1) / 2;
  const centerZ = (z0 + z1) / 2;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const outward = new THREE.Vector3(
      (lower[i].x + lower[j].x) / 2 - centerX,
      0,
      (lower[i].z + lower[j].z) / 2 - centerZ,
    );
    pushQuad(out, lower[i], lower[j], upper[j], upper[i], outward);
  }
  return geometryFromPositions(out);
}

// Polígono horizontal a la altura y, con agujeros opcionales. Se triangula con
// ShapeUtils (el mismo algoritmo que usa Three.js para las figuras planas).
export function polygon(contour, holes = [], y = 0, facing = UP) {
  const toVector2 = (p) => new THREE.Vector2(p.x, p.z);
  const contour2 = contour.map(toVector2);
  const holes2 = holes.map((hole) => hole.map(toVector2));
  // Ojo: triangulateShape puede quitar el último punto si repite el primero,
  // por eso la lista de vértices se arma después, con los arrays ya revisados.
  const faces = THREE.ShapeUtils.triangulateShape(contour2, holes2);
  const vertices = [...contour2, ...holes2.flat()].map((v) => new THREE.Vector3(v.x, y, v.y));

  const out = [];
  for (const [a, b, c] of faces) pushTriangle(out, vertices[a], vertices[b], vertices[c], facing);
  return geometryFromPositions(out);
}

// Puntos de un círculo en planta, centrado en el origen
export function circlePoints(radius, segments) {
  const points = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push({ x: radius * Math.cos(angle), z: radius * Math.sin(angle) });
  }
  return points;
}

// Copa: pared cilíndrica con las caras mirando hacia dentro, y un fondo mirando hacia arriba.
// Su borde superior (y = 0) usa los mismos puntos que el agujero del suelo, así encajan.
export function cup(radius, depth, segments) {
  const ring = circlePoints(radius, segments);
  const out = [];
  const bottomCenter = new THREE.Vector3(0, -depth, 0);
  for (let i = 0; i < segments; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % segments];
    const topP = new THREE.Vector3(p.x, 0, p.z);
    const topQ = new THREE.Vector3(q.x, 0, q.z);
    const lowP = new THREE.Vector3(p.x, -depth, p.z);
    const lowQ = new THREE.Vector3(q.x, -depth, q.z);
    const inward = new THREE.Vector3(-(p.x + q.x), 0, -(p.z + q.z));
    pushQuad(out, topP, topQ, lowQ, lowP, inward);
    pushTriangle(out, bottomCenter, lowP, lowQ, UP);
  }
  return geometryFromPositions(out);
}

// Extruye hacia arriba una figura plana (puntos { x, z }) entre las alturas bottom y top,
// usando ExtrudeGeometry de Three.js. Se pueden quitar las tapas de arriba o de abajo
// cuando quedan tapadas por otra pieza.
export function extrudeXZ(points, bottom, top, { withTop = true, withBottom = true } = {}) {
  // Shape trabaja en el plano XY. Guardamos -z en la "y" para que, al tumbar la figura
  // con rotateX(-90°), cada punto quede en su (x, z) original.
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2); // la dirección de extrusión (Z) pasa a ser vertical (Y)
  geometry.translate(0, bottom, 0);

  const allAt = (y, ...vertices) => vertices.every((v) => Math.abs(v.y - y) < 1e-6);
  return removeTriangles(
    geometry,
    (a, b, c) => (!withTop && allAt(top, a, b, c)) || (!withBottom && allAt(bottom, a, b, c)),
  );
}

// --- Piezas redondeadas para el remate de las paredes (solo visuales) ---

const CAP_SEGMENTS = 10; // lados de los cilindros del remate

// Cilindro cerrado que va del punto a al punto b (puntos { x, y, z })
export function cylinderBetween(a, b, radius) {
  const start = new THREE.Vector3(a.x, a.y, a.z);
  const direction = new THREE.Vector3(b.x, b.y, b.z).sub(start);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), CAP_SEGMENTS, 1);
  // El cilindro nace vertical (eje Y) y centrado: lo giramos hacia b y lo llevamos al medio
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()));
  geometry.translate(start.x + direction.x / 2, start.y + direction.y / 2, start.z + direction.z / 2);
  return geometry;
}

// Tubo que sigue una línea de puntos { x, y, z } (para el remate de las paredes curvas)
export function tubeAlong(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
  return new THREE.TubeGeometry(curve, points.length, radius, CAP_SEGMENTS, false);
}

// Esfera pequeña low-poly (para las juntas del remate)
export function sphereAt(center, radius) {
  return new THREE.IcosahedronGeometry(radius, 1).translate(center.x, center.y, center.z);
}

// Devuelve una copia sin los triángulos para los que shouldRemove(a, b, c) dice true
export function removeTriangles(geometry, shouldRemove) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = source.attributes.position;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();

  const kept = [];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    if (!shouldRemove(a, b, c)) kept.push(i);
  }

  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const size = attribute.itemSize;
    const array = new Float32Array(kept.length * 3 * size);
    kept.forEach((first, k) => {
      array.set(attribute.array.subarray(first * size, (first + 3) * size), k * 3 * size);
    });
    result.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  return result;
}

// mergeGeometries exige que todas las geometrías tengan los mismos atributos y el mismo
// tipo (con o sin índice). Esto las deja todas iguales: sin índice, con posición y,
// si se pide, normales.
export function cleanForMerge(geometry, keepNormals = true) {
  const clean = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(clean.attributes)) {
    if (name === 'position' || (keepNormals && name === 'normal')) continue;
    clean.deleteAttribute(name);
  }
  if (keepNormals && !clean.attributes.normal) clean.computeVertexNormals();
  clean.clearGroups();
  return clean;
}
