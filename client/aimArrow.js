// Flecha plana sobre el suelo que sale de la bola en la dirección del golpe.
// Su longitud y su color (verde → amarillo → rojo) indican la fuerza.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';

const WIDTH = 0.07;
const HEAD_LENGTH = 0.16;
const HEAD_WIDTH = 0.18;
const GAP = 0.04; // hueco entre el borde de la bola y el inicio de la flecha
const MIN_LENGTH = 0.3;
const EXTRA_LENGTH = 2; // longitud añadida con la fuerza máxima
const LIFT = 0.012; // un pelo por encima del suelo

// Color según la fuerza (0..1): tono de 120° (verde) a 0° (rojo), pasando por el amarillo
export function powerColor(force, target = new THREE.Color()) {
  return target.setHSL(((1 - force) * 120) / 360, 0.85, 0.5);
}

export function createAimArrow(scene) {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true, // para que no parpadee contra el suelo
    polygonOffsetFactor: -2,
  });

  // Cuerpo: rectángulo de 1 m a lo largo de +X, que luego se estira con scale.x
  const bodyGeometry = new THREE.PlaneGeometry(1, WIDTH).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const body = new THREE.Mesh(bodyGeometry, material);

  // Punta: triángulo que apunta hacia +X
  const headGeometry = new THREE.BufferGeometry();
  headGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, -HEAD_WIDTH / 2, 0, 0, HEAD_WIDTH / 2, HEAD_LENGTH, 0, 0], 3),
  );
  const head = new THREE.Mesh(headGeometry, material);
  material.side = THREE.DoubleSide;

  const arrow = new THREE.Group();
  arrow.add(body, head);
  arrow.visible = false;
  scene.add(arrow);

  // ballPosition: centro de la bola; direction: { x, z } normalizada; force: 0..1
  function update(ballPosition, direction, force) {
    arrow.visible = true;
    arrow.position.set(ballPosition.x, ballPosition.y - BALL_RADIUS + LIFT, ballPosition.z);
    arrow.rotation.y = Math.atan2(-direction.z, direction.x); // +X del grupo → dirección del golpe

    const start = BALL_RADIUS + GAP;
    const length = MIN_LENGTH + force * EXTRA_LENGTH;
    body.position.x = start;
    body.scale.x = length - HEAD_LENGTH;
    head.position.x = start + length - HEAD_LENGTH;
    powerColor(force, material.color);
  }

  return {
    update,
    hide() {
      arrow.visible = false;
    },
  };
}
