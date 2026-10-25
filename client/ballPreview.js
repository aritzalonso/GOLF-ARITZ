// Vista previa 3D de la bola (pantalla de entrada): una bola de golf girando con el color elegido.
// Tiene su propio renderizador pequeño, separado del del juego, y solo dibuja mientras se ve.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { createGolfBallMesh } from './ballsView.js';

export function createBallPreview(size = 150) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(size, size);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = 'ball-preview';

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xdcefff, 0x5d7f3f, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.6);
  sun.position.set(2, 3, 2.5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  camera.position.set(0, BALL_RADIUS * 0.6, BALL_RADIUS * 4.6);
  camera.lookAt(0, 0, 0);
  const ball = createGolfBallMesh();
  scene.add(ball);

  let running = false;
  let last = 0;
  function frame(time) {
    if (!running) return;
    const dt = Math.min((time - last) / 1000, 0.1);
    last = time;
    ball.rotation.y += dt * 1.1;
    ball.rotation.x = Math.sin(time / 1400) * 0.35;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  return {
    element: renderer.domElement,
    setColor: (hex) => ball.material.color.setHex(hex),
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    },
    stop() {
      running = false;
    },
  };
}
