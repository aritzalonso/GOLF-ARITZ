import * as THREE from 'three';

// De momento, una cámara fija que mira a un punto desde arriba en diagonal.
export function createCamera(target) {
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 200);
  camera.position.set(target.x + 1.6, target.y + 1.8, target.z + 2.2);
  camera.lookAt(target);
  return camera;
}
