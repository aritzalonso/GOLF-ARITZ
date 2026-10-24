import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '@shared/course/buildCourse.js';
import { createPhysics } from '@shared/physics/createPhysics.js';
import hole01 from '@shared/holes/hole01.js';
import { createScene, fitSunToBounds } from './scene.js';
import { createCamera, createFollowCamera, createDebugCamera } from './camera.js';
import { createInput } from './input.js';
import { createCourseView } from './courseView.js';
import { createBallsView } from './ballsView.js';
import { createFlag } from './flag.js';
import { createPutter } from './putter.js';
import { initActions } from './actions.js';
import { setupWireframeToggle, setupColliderDebug } from './debug.js';
import { createDebugPanel } from './debugPanel.js';
import { createFpsCounter } from './ui/fpsCounter.js';
import { createHud } from './ui/hud.js';
import { showNotice } from './ui/notice.js';

// Rapier (el motor de física, en WebAssembly) tiene que cargarse antes de usarlo
await RAPIER.init();
console.log(`Rapier listo (versión ${RAPIER.version()})`);

const { renderer, scene, sun } = createScene();
const input = createInput(renderer.domElement);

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

let strokeCount = 0;
initActions({ physics, ballId: BALL_ID, onShot: () => strokeCount++ });

// --- Cámaras ---

const camera = createCamera();
const followCamera = createFollowCamera(camera, course);
const debugCamera = createDebugCamera(camera, renderer.domElement);

// --- Golpe, interfaz y depuración ---

let ballState = null; // estado de la bola propia en este fotograma

const putter = createPutter({
  scene,
  input,
  followCamera,
  getBall: () => ballState && { ...ballState, position: ballsView.getPosition(BALL_ID) },
  getMaxShotSpeed: () => physics.params.MAX_SHOT_SPEED,
  canAim: () => !debugCamera.active,
});

const hud = createHud({ onRequestLock: () => input.requestLock() });
setupWireframeToggle(scene);
const colliderDebug = setupColliderDebug(scene, physics);
const panel = createDebugPanel({
  physics,
  ballId: BALL_ID,
  onReset: () => {
    putter.cancel();
    physics.placeBall(BALL_ID, course.spawn);
    strokeCount = 0;
  },
});

// F4: alterna la cámara de depuración (OrbitControls, con el cursor libre)
function toggleDebugCamera() {
  if (debugCamera.active) {
    debugCamera.deactivate();
    input.setLockAllowed(true);
  } else {
    putter.cancel();
    input.setLockAllowed(false);
    debugCamera.activate(ballsView.getPosition(BALL_ID) ?? course.spawn);
  }
  console.log(`Cámara de depuración: ${debugCamera.active ? 'activada' : 'desactivada'}`);
}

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
  input.beginFrame();

  // Física y sus eventos
  const alpha = physics.step(delta);
  for (const event of physics.drainEvents()) {
    if (event.type === 'embocada') showNotice('¡Dentro!');
  }
  const states = physics.getState();
  ballsView.update(states, alpha);
  ballState = states.find((s) => s.id === BALL_ID) ?? null;

  // El palo va antes que la cámara: si empieza a apuntar, la congela en este mismo fotograma
  if (input.keyPressed('F4')) toggleDebugCamera();
  putter.update(delta);

  if (debugCamera.active) debugCamera.update();
  else followCamera.update(delta, input, ballsView.getPosition(BALL_ID));

  hud.update({
    locked: input.locked,
    debugCamera: debugCamera.active,
    power: putter.power,
    strokeCount,
  });
  panel.update(states);
  colliderDebug.update();
  renderer.render(scene, camera);
});
