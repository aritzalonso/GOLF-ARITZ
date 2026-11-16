// Fundido de los "techos" (prompt 15): el arco y el tejado del túnel. La cámara no choca con ellos
// (si chocara, se quedaría encerrada debajo, pegada a la bola), así que a veces quedan entre la
// cámara y la bola. Entonces se vuelven semitransparentes poco a poco, y al salir vuelven a ser
// opacos. Funciona con cualquier cámara: mira el segmento de la cámara al punto que mira.

import * as THREE from 'three';

const FADED = 0.22; // opacidad cuando tapan la bola
const SPEED = 6; // rapidez del fundido (por segundo)

// roofs: mallas a fundir (courseView: group.userData.roofs). Cada una tiene su propio material
export function createRoofFade(roofs) {
  const raycaster = new THREE.Raycaster();
  const direction = new THREE.Vector3();
  for (const mesh of roofs) mesh.userData.opacity = 1;

  return {
    // target: punto al que mira la cámara (la bola), o null
    update(dt, camera, target) {
      if (roofs.length === 0) return;
      let hits = new Set();
      if (target) {
        direction.subVectors(target, camera.position);
        const distance = direction.length();
        if (distance > 1e-3) {
          raycaster.set(camera.position, direction.divideScalar(distance));
          raycaster.far = distance;
          hits = new Set(raycaster.intersectObjects(roofs, false).map((hit) => hit.object));
        }
      }
      const k = 1 - Math.exp(-SPEED * dt);
      for (const mesh of roofs) {
        const goal = hits.has(mesh) ? FADED : 1;
        const opacity = mesh.userData.opacity + (goal - mesh.userData.opacity) * k;
        mesh.userData.opacity = Math.abs(opacity - goal) < 0.01 ? goal : opacity;
        const material = mesh.material;
        const transparent = mesh.userData.opacity < 0.99;
        if (material.transparent !== transparent) {
          material.transparent = transparent;
          material.depthWrite = !transparent; // transparente, no tapa la bola en el búfer de profundidad
          material.needsUpdate = true;
        }
        material.opacity = mesh.userData.opacity;
      }
    },
  };
}
