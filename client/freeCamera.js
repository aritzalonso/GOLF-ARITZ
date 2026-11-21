// Cámara libre (prompt 19, tecla V): para mirar el hoyo. Ratón para mirar, WASD para moverse en
// horizontal según hacia dónde se mira, Q/E para bajar y subir, Shift para ir el triple de rápido.
// Empieza donde estaba la cámara. Mientras está activa no se puede golpear (main.js: canAim).

import * as THREE from 'three';
import { settings } from './settings.js';
import { preferences } from './preferences.js';

const SPEED = 4; // m/s
const FAST = 3; // con Shift
const PITCH_LIMIT = Math.PI / 2 - 0.05;

export function createFreeCamera(camera) {
  let active = false;
  let yaw = 0;
  let pitch = 0;
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  function enter() {
    active = true;
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = euler.y;
    pitch = euler.x;
  }

  function update(dt, input) {
    if (!active) return;
    if (input.locked) {
      const sensitivity = settings.MOUSE_SENSITIVITY * preferences.sensCamara;
      yaw -= input.mouseDelta.x * sensitivity;
      pitch -= input.mouseDelta.y * sensitivity * (preferences.invertirY ? -1 : 1);
      pitch = THREE.MathUtils.clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT);
    }
    euler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
    // Movimiento en horizontal según hacia dónde se mira
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const speed = SPEED * (input.keyDown('ShiftLeft') || input.keyDown('ShiftRight') ? FAST : 1) * dt;
    if (input.keyDown('KeyW')) camera.position.addScaledVector(forward, speed);
    if (input.keyDown('KeyS')) camera.position.addScaledVector(forward, -speed);
    if (input.keyDown('KeyD')) camera.position.addScaledVector(right, speed);
    if (input.keyDown('KeyA')) camera.position.addScaledVector(right, -speed);
    if (input.keyDown('KeyE')) camera.position.y += speed;
    if (input.keyDown('KeyQ')) camera.position.y -= speed;
  }

  return {
    toggle() {
      if (active) active = false;
      else enter();
      return active;
    },
    exit() {
      active = false;
    },
    update,
    get active() {
      return active;
    },
  };
}
