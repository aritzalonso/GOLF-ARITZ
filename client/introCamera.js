// Vuelo de cámara de la presentación del hoyo. Empieza por encima de la bandera, mirando al hoyo,
// y "retrocede" por el camino principal (los puntos de introPoints: el campo camara del hoyo, o
// la línea recta hasta la salida) mirando siempre hacia atrás, al trozo que acaba de recorrer:
// así se ve el camino de la bandera hacia la salida. Termina detrás de la salida, mirando hacia
// el hoyo por el camino (más o menos donde se pone luego la cámara normal).
// u va de 0 (principio) a 1 (final); el movimiento acelera y frena suavemente.

import * as THREE from 'three';
import { introPoints } from '@shared/holes/intro.js';

const ease = (u) => u * u * (3 - 2 * u);
const START_HEIGHT = 4.5; // altura sobre el camino al empezar (m)
const END_HEIGHT = 1.3; // al acabar: la de la cámara normal
const BEHIND = 2.6; // al acabar, cuánto queda por detrás de la salida
const LOOK_BACK = 0.12; // mira a un punto del camino algo más atrás (fracción del recorrido)

const curves = new WeakMap(); // un camino por recorrido
const position = new THREE.Vector3();
const look = new THREE.Vector3();
const tangent = new THREE.Vector3();

function pathOf(course, holeData) {
  if (curves.has(course)) return curves.get(course);
  // Puntos a la altura del suelo; el primero, la bandera, y el último, la bola en la salida
  const points = introPoints(holeData).map((p) => new THREE.Vector3(p.x, p.y, p.z));
  if (course.hole) points[0] = course.hole.position.clone();
  points[points.length - 1] = course.spawn.clone();
  const curve = points.length >= 2 ? new THREE.CatmullRomCurve3(points, false, 'centripetal') : null;
  curves.set(course, curve);
  return curve;
}

export function applyIntroCamera(camera, course, holeData, u) {
  const curve = pathOf(course, holeData);
  if (!curve) return;
  const k = ease(THREE.MathUtils.clamp(u, 0, 1));
  curve.getPointAt(k, position);
  // Hacia dónde va el vuelo (hacia la salida), en horizontal
  curve.getTangentAt(Math.min(k, 0.999), tangent);
  tangent.y = 0;
  if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, 1);
  tangent.normalize();
  // Algo por detrás del punto del camino (en el sentido del vuelo) y por encima
  position.addScaledVector(tangent, BEHIND * (0.4 + 0.6 * k)); // nunca justo encima: siempre se ve algo de frente
  position.y += THREE.MathUtils.lerp(START_HEIGHT, END_HEIGHT, k) + Math.sin(Math.PI * k) * 1.5;
  // Mira hacia atrás por el camino; al empezar, a la bandera
  curve.getPointAt(Math.max(0, k - LOOK_BACK), look);
  camera.position.copy(position);
  camera.lookAt(look);
}
