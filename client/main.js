import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { BALL_RADIUS } from '@shared/constants.js';
import { buildCourse } from '@shared/course/buildCourse.js';
import hole01 from '@shared/holes/hole01.js';
import { createScene, fitSunToBounds } from './scene.js';
import { createCamera, createInspectionControls } from './camera.js';
import { createCourseView } from './courseView.js';
import { createFlag } from './flag.js';
import { setupWireframeToggle } from './debug.js';
import { createFpsCounter } from './ui/fpsCounter.js';

const { renderer, scene, sun } = createScene();

// --- Hoyo de prueba ---

const course = buildCourse(hole01);
scene.add(createCourseView(course));
if (course.hole) scene.add(createFlag(course.hole.position));
fitSunToBounds(sun, course.bounds);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_RADIUS, 32, 16),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
);
if (course.spawn) ball.position.copy(course.spawn);
ball.castShadow = true;
scene.add(ball);

const camera = createCamera();
const controls = createInspectionControls(camera, renderer.domElement, course.bounds);
setupWireframeToggle(scene);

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
  controls.update();
  renderer.render(scene, camera);
});

// --- Comprobación de Rapier (temporal) ---
// La versión "compat" lleva el motor de física (WebAssembly) dentro del propio JS,
// pero hay que esperar a init() antes de usarlo.
await RAPIER.init();
console.log(`Rapier listo (versión ${RAPIER.version()})`);
