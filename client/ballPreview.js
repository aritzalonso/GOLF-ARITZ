// Vista previa 3D de la bola (pantalla de entrada y de personalización): una bola de golf girando con el color, el
// dibujo y el gorro elegidos. Tiene su propio renderizador pequeño, separado del del juego, y solo dibuja mientras
// se ve. Prompt 25: dibujo y gorro (el gorro no gira con la bola: se queda recto y se bambolea al cambiarlo).

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { createGolfBallMesh } from './ballsView.js';
import { applyBallLook } from './cosmetics/ballSkins.js';
import { createHatMesh } from './cosmetics/hats.js';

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
  // Un poco más lejos que antes y mirando algo más arriba, para que quepa el gorro
  camera.position.set(0, BALL_RADIUS * 1.1, BALL_RADIUS * 6.2);
  camera.lookAt(0, BALL_RADIUS * 0.45, 0);
  const ball = createGolfBallMesh();
  scene.add(ball);

  const look = { color: 0xffffff, dibujo: 'lisa', gorro: 'ninguno' };
  let hat = null; // grupo que se inclina: { pivot, mesh }
  let wobble = 0; // respingo del gorro al cambiarlo
  let wobbleVel = 0;

  function refreshHat() {
    if (hat) {
      scene.remove(hat);
      hat.children[0].material.dispose();
      hat = null;
    }
    const mesh = createHatMesh(look.gorro);
    if (!mesh) return;
    hat = new THREE.Group();
    hat.add(mesh);
    scene.add(hat);
    wobbleVel = 6; // un respingo al ponérselo
  }

  let running = false;
  let last = 0;
  function frame(time) {
    if (!running) return;
    const dt = Math.min((time - last) / 1000, 0.1);
    last = time;
    ball.rotation.y += dt * 1.1;
    ball.rotation.x = Math.sin(time / 1400) * 0.35;
    if (hat) {
      wobbleVel += (-90 * wobble - 8 * wobbleVel) * dt;
      wobble += wobbleVel * dt;
      // Mira a la derecha-adelante y se mece suave, sin rodar con la bola
      hat.rotation.set(wobble * 0.5 + Math.sin(time / 900) * 0.03, 0.5 + Math.sin(time / 1700) * 0.25, wobble);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  return {
    element: renderer.domElement,
    setColor(hex) {
      look.color = hex;
      applyBallLook(ball, look);
    },
    // { color?, dibujo?, gorro? }: lo que lleva puesta la bola
    setLook(next) {
      const hatChanged = next.gorro !== undefined && next.gorro !== look.gorro;
      Object.assign(look, Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)));
      applyBallLook(ball, look);
      if (hatChanged || (!hat && look.gorro !== 'ninguno')) refreshHat();
    },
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
