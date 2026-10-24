import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createCamera() {
  return new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 200);
}

// Cámara temporal de inspección (se sustituirá en el prompt 4):
// arrastrar con el botón izquierdo gira, con el derecho desplaza, y la rueda acerca/aleja.
export function createInspectionControls(camera, domElement, bounds) {
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const distance = Math.max(size.x, size.z);

  // Empezamos mirando desde el sureste, por encima del recorrido
  camera.position.set(center.x + distance * 0.45, center.y + distance * 0.75, center.z + distance * 0.7);

  const controls = new OrbitControls(camera, domElement);
  controls.target.copy(center);
  controls.enableDamping = true; // el giro se frena suavemente al soltar
  controls.update();
  return controls;
}
