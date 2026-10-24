import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '@shared/course/buildCourse.js';
import { createPhysics } from '@shared/physics/createPhysics.js';
import hole01 from '@shared/holes/hole01.js';
import { createScene, fitSunToBounds } from './scene.js';
import { createCamera, createInspectionControls } from './camera.js';
import { createCourseView } from './courseView.js';
import { createBallsView } from './ballsView.js';
import { createFlag } from './flag.js';
import { setupWireframeToggle, setupColliderDebug } from './debug.js';
import { createDebugPanel } from './debugPanel.js';
import { createFpsCounter } from './ui/fpsCounter.js';
import { showNotice } from './ui/notice.js';

// Rapier (el motor de física, en WebAssembly) tiene que cargarse antes de usarlo
await RAPIER.init();
console.log(`Rapier listo (versión ${RAPIER.version()})`);

const { renderer, scene, sun } = createScene();

// --- Hoyo de prueba ---

const course = buildCourse(hole01);
scene.add(createCourseView(course));
if (course.hole) scene.add(createFlag(course.hole.position));
fitSunToBounds(sun, course.bounds);

// --- Física (de momento en el cliente; en el prompt 6 pasa al servidor) ---

const BALL_ID = 'local';
const physics = createPhysics(RAPIER, course);
physics.addBall(BALL_ID, course.spawn);
const ballsView = createBallsView(scene);

// --- Cámara y depuración ---

const camera = createCamera();
const controls = createInspectionControls(camera, renderer.domElement, course.bounds);
setupWireframeToggle(scene);
const colliderDebug = setupColliderDebug(scene, physics);
const panel = createDebugPanel({ physics, ballId: BALL_ID, spawn: course.spawn });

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
  const delta = timer.getDelta();
  fps.update(delta);

  const alpha = physics.step(delta);
  for (const event of physics.drainEvents()) {
    if (event.type === 'embocada') showNotice('¡Dentro!');
  }

  const states = physics.getState();
  ballsView.update(states, alpha);
  panel.update(states);
  colliderDebug.update();
  controls.update();
  renderer.render(scene, camera);
});
