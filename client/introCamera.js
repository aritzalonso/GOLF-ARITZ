// Vuelo de cámara de la presentación del hoyo: empieza por encima de la bandera, mirando al hoyo,
// y termina detrás de la salida, mirando hacia el hoyo (más o menos donde se pone luego la cámara
// normal). u va de 0 (principio) a 1 (final); el movimiento acelera y frena suavemente.

import * as THREE from 'three';

const ease = (u) => u * u * (3 - 2 * u);
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const lookFrom = new THREE.Vector3();
const lookTo = new THREE.Vector3();
const look = new THREE.Vector3();

export function applyIntroCamera(camera, course, u) {
  const hole = course.hole?.position ?? course.spawn;
  const spawn = course.spawn;
  // Dirección de la salida al hoyo (en horizontal)
  const dir = new THREE.Vector3(hole.x - spawn.x, 0, hole.z - spawn.z);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
  dir.normalize();

  // Principio: algo por detrás y por encima de la bandera, desde el lado de la salida
  from.set(hole.x - dir.x * 3, hole.y + 3.2, hole.z - dir.z * 3);
  lookFrom.set(hole.x, hole.y, hole.z);
  // Final: detrás de la salida, a la altura de la cámara normal
  to.set(spawn.x - dir.x * 2.6, spawn.y + 1.3, spawn.z - dir.z * 2.6);
  lookTo.set(spawn.x + dir.x * 2, spawn.y, spawn.z + dir.z * 2);

  const k = ease(THREE.MathUtils.clamp(u, 0, 1));
  camera.position.lerpVectors(from, to, k);
  // A mitad del vuelo se sube un poco, para ver el hoyo entero
  camera.position.y += Math.sin(Math.PI * k) * 3.5;
  look.lerpVectors(lookFrom, lookTo, k);
  camera.lookAt(look);
}
