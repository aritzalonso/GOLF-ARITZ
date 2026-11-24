// Podio 3D de la pantalla final: tres escalones (el 1º en el centro y más alto, el 2º a la
// izquierda y el 3º a la derecha) con las bolas de los ganadores botando y confeti cayendo.
// Tiene su propio renderizador pequeño (como la vista previa de la entrada) y solo dibuja
// mientras se ve.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { createGolfBallMesh } from './ballsView.js';
import { applyBallLook } from './cosmetics/ballSkins.js';
import { createHatMesh } from './cosmetics/hats.js';

const STEPS = [
  { place: 2, x: -1.35, height: 0.75, color: 0xc9d2dc },
  { place: 1, x: 0, height: 1.1, color: 0xffd23f },
  { place: 3, x: 1.35, height: 0.5, color: 0xe0955a },
];
const BALL_SCALE = 3; // las bolas, más grandes que en el juego para que se vean bien
const CONFETTI = 160;
const CONFETTI_COLORS = [0xff4d4d, 0xffd93d, 0x4cd964, 0x3fd6e0, 0x4a6cff, 0xa66cff, 0xff6bc8, 0xffffff];

function numberTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.font = '700 84px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f1d2b';
  ctx.fillStyle = '#ffffff';
  ctx.strokeText(text, 64, 70);
  ctx.fillText(text, 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPodium(width = 720, height = 340) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = 'podium-canvas';

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xdcefff, 0x5d7f3f, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.4);
  sun.position.set(2, 5, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
  camera.position.set(0, 2.1, 6.2);
  camera.lookAt(0, 0.9, 0);

  // Escalones con su número delante, y una bola encima de cada uno
  const balls = [];
  for (const step of STEPS) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, step.height, 1),
      new THREE.MeshStandardMaterial({ color: step.color, roughness: 0.55, metalness: 0.15 }),
    );
    box.position.set(step.x, step.height / 2, 0);
    scene.add(box);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: numberTexture(String(step.place)), transparent: true }));
    label.position.set(step.x, step.height / 2, 0.501);
    scene.add(label);
    const ball = createGolfBallMesh();
    ball.scale.setScalar(BALL_SCALE);
    ball.position.set(step.x, step.height + BALL_RADIUS * BALL_SCALE, 0);
    ball.visible = false;
    scene.add(ball);
    balls.push({ ball, step, hat: null, hatId: 'ninguno' });
  }

  // Confeti: muchos papelitos (una sola malla instanciada) cayendo y girando, en bucle
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.07, 0.11),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    CONFETTI,
  );
  const bits = Array.from({ length: CONFETTI }, (_, i) => ({
    x: (Math.random() - 0.5) * 6,
    z: (Math.random() - 0.5) * 2.5,
    phase: Math.random() * 10,
    speed: 0.5 + Math.random() * 0.6,
    spin: 2 + Math.random() * 4,
  }));
  const color = new THREE.Color();
  bits.forEach((_, i) => confetti.setColorAt(i, color.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length])));
  scene.add(confetti);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  let running = false;
  let start = 0;
  function frame(now) {
    if (!running) return;
    const t = (now - start) / 1000;
    for (const slot of balls) {
      const { ball, step, hat } = slot;
      // Botan suavemente (el 1º un poco más) y giran
      const bounce = Math.abs(Math.sin(t * 2.4 + step.place)) * (step.place === 1 ? 0.25 : 0.15);
      ball.position.y = step.height + BALL_RADIUS * BALL_SCALE + bounce;
      ball.rotation.y = t * 1.5;
      // Prompt 25: el gorro NO gira con la bola: sigue su posición, recto, con un pequeño bamboleo al botar
      if (hat) {
        hat.position.copy(ball.position);
        hat.rotation.set(Math.cos(t * 2.4 + step.place) * 0.08, 0, Math.sin(t * 2.4 + step.place) * 0.1);
      }
    }
    bits.forEach((bit, i) => {
      const fall = (bit.phase + t * bit.speed) % 4.5;
      position.set(bit.x + Math.sin(t + bit.phase) * 0.2, 4 - fall, bit.z);
      rotation.setFromEuler(euler.set(t * bit.spin, t * bit.spin * 0.7, 0));
      confetti.setMatrixAt(i, matrix.compose(position, rotation, one));
    });
    confetti.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  return {
    element: renderer.domElement,
    // places: [{ place: 1 | 2 | 3, color (hex), dibujo?, gorro? } …]: quién está en cada escalón y cómo lleva la bola
    setPlaces(places) {
      for (const slot of balls) {
        const { ball, step } = slot;
        const who = places.find((p) => p.place === step.place);
        ball.visible = Boolean(who);
        if (who) applyBallLook(ball, { color: who.color, dibujo: who.dibujo ?? 'lisa' });
        // El gorro de cada uno (prompt 25)
        const wanted = who?.gorro ?? 'ninguno';
        if (slot.hatId !== wanted) {
          if (slot.hat) {
            scene.remove(slot.hat);
            slot.hat.children[0].material.dispose();
            slot.hat = null;
          }
          slot.hatId = wanted;
          const mesh = createHatMesh(wanted);
          if (mesh) {
            slot.hat = new THREE.Group();
            slot.hat.add(mesh);
            slot.hat.scale.setScalar(BALL_SCALE);
            scene.add(slot.hat);
          }
        }
        if (slot.hat) slot.hat.visible = Boolean(who);
      }
    },
    start() {
      if (running) return;
      running = true;
      start = performance.now();
      requestAnimationFrame(frame);
    },
    stop() {
      running = false;
    },
  };
}
