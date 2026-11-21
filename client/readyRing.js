// Anillo suave en el suelo alrededor de tu bola cuando está parada y lista para golpear.
// Late despacio y aparece/desaparece con un fundido.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { softRingTexture } from './ballTextures.js';

const SIZE = 0.62; // lado del cuadrado donde se dibuja el anillo (m)
const MAX_OPACITY = 0.7;
const FADE_SPEED = 6; // rapidez del fundido (por segundo)

// opacity (prompt 17a): la del tema (theme.visibility.ringOpacity); en los oscuros, más visible
export function createReadyRing(scene, { opacity = MAX_OPACITY } = {}) {
  const material = new THREE.MeshBasicMaterial({
    map: softRingTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true, // un poco por delante del césped, para que no parpadee
    polygonOffsetFactor: -2,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), material);
  ring.visible = false;
  scene.add(ring);

  let time = 0;
  let strength = 0; // 0 = invisible, 1 = del todo visible (para el fundido)

  // ballPosition: centro de la bola (o null); ready: si está lista para golpear
  function update(dt, ballPosition, ready) {
    time += dt;
    const target = ready && ballPosition ? 1 : 0;
    strength += (target - strength) * Math.min(1, FADE_SPEED * dt);
    ring.visible = strength > 0.01 && Boolean(ballPosition);
    if (!ring.visible) return;

    ring.position.set(ballPosition.x, ballPosition.y - BALL_RADIUS + 0.004, ballPosition.z);
    const pulse = (Math.sin(time * 2.6) + 1) / 2; // 0..1, despacio
    ring.scale.setScalar(0.92 + pulse * 0.12);
    material.opacity = strength * opacity * (0.55 + pulse * 0.45);
  }

  // Del color de tu bola
  const setColor = (hex) => material.color.setHex(hex);

  return { update, setColor };
}
