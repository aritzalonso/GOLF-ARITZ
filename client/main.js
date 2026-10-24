import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { BALL_RADIUS } from '@shared/constants.js';
import { createScene } from './scene.js';
import { createCamera } from './camera.js';
import { createFpsCounter } from './ui/fpsCounter.js';

const { renderer, scene } = createScene();

// --- Escena de prueba (temporal): un suelo de 6x6 y una bola encima ---

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(6, 6),
  new THREE.MeshStandardMaterial({ color: 0x4caf50 }),
);
// PlaneGeometry nace vertical; lo tumbamos para que quede en el plano XZ (Y hacia arriba)
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_RADIUS, 32, 16),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
);
// El centro de la bola está a un radio de altura, así queda apoyada en el suelo
ball.position.set(0, BALL_RADIUS, 0);
ball.castShadow = true;
scene.add(ball);

const camera = createCamera(ball.position);

// --- Adaptarse al tamaño de la ventana ---

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Bucle principal ---

const fps = createFpsCounter();
const timer = new THREE.Timer();

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  fps.update(timer.getDelta());
  renderer.render(scene, camera);
});

// --- Comprobación de Rapier (temporal) ---
// La versión "compat" lleva el motor de física (WebAssembly) dentro del propio JS,
// pero hay que esperar a init() antes de usarlo.
await RAPIER.init();
console.log(`Rapier listo (versión ${RAPIER.version()})`);
