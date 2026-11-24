// Cámara del editor de hoyos (prompt 26a): dos vistas que se alternan con una tecla.
//   '3d'   → órbita libre alrededor de un punto (girar con clic derecho + arrastrar, desplazar con clic central o Mayús)
//   'top'  → vista cenital: se mira desde arriba con la cuadrícula; el norte (−Z) queda arriba
// El ratón queda libre (no usa Pointer Lock): el editor pone y quita piezas con clics. Las teclas W A S D mueven el punto
// que se mira (según hacia dónde mira la cámara), Q y E giran, + y − acercan.

import * as THREE from 'three';

const MIN_DIST = 3;
const MAX_DIST = 160;
const MIN_PITCH = 0.12; // casi a ras de suelo
const TOP_PITCH = Math.PI / 2 - 0.001;

export function createEditorCamera(camera) {
  const target = new THREE.Vector3(0, 0, -4);
  const state = { yaw: Math.PI * 0.15, pitch: 0.75, dist: 22, mode: '3d' };
  let saved3d = null; // la vista 3D que había antes de pasar a la cenital
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  function apply() {
    const cp = Math.cos(state.pitch);
    camera.position.set(target.x + state.dist * cp * Math.sin(state.yaw), target.y + state.dist * Math.sin(state.pitch), target.z + state.dist * cp * Math.cos(state.yaw));
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
  }

  return {
    get mode() {
      return state.mode;
    },
    get target() {
      return target;
    },
    get dist() {
      return state.dist;
    },
    setMode(mode) {
      if (mode === state.mode) return;
      if (mode === 'top') {
        saved3d = { yaw: state.yaw, pitch: state.pitch };
        state.pitch = TOP_PITCH;
        state.yaw = 0;
      } else if (saved3d) {
        state.yaw = saved3d.yaw;
        state.pitch = saved3d.pitch;
      } else state.pitch = 0.75;
      state.mode = mode;
      apply();
    },
    toggle() {
      this.setMode(state.mode === '3d' ? 'top' : '3d');
      return state.mode;
    },
    // Gira la vista 3D (píxeles de ratón)
    rotate(dx, dy) {
      if (state.mode === 'top') return;
      state.yaw -= dx * 0.006;
      state.pitch = Math.min(Math.PI / 2 - 0.05, Math.max(MIN_PITCH, state.pitch + dy * 0.006));
      apply();
    },
    // Desplaza el punto que se mira (píxeles de ratón): arrastrar mueve el suelo con el ratón
    pan(dx, dy) {
      const scale = state.dist * 0.0016;
      right.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
      forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      target.addScaledVector(right, -dx * scale);
      target.addScaledVector(forward, dy * scale * (state.mode === 'top' ? 1 : 1 / Math.max(0.3, Math.sin(state.pitch))));
      apply();
    },
    // Acerca (factor < 1) o aleja (> 1)
    zoom(factor) {
      state.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, state.dist * factor));
      apply();
    },
    // Mueve el punto que se mira en el plano (w: delante, d: derecha, en metros)
    move(w, d) {
      right.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
      forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      target.addScaledVector(forward, w).addScaledVector(right, d);
      apply();
    },
    // Teclas de cada fotograma: keyDown(código) → bool
    update(dt, keyDown) {
      const speed = state.dist * 0.8 * dt;
      const w = (keyDown('KeyW') ? 1 : 0) - (keyDown('KeyS') ? 1 : 0);
      const d = (keyDown('KeyD') ? 1 : 0) - (keyDown('KeyA') ? 1 : 0);
      if (w || d) this.move(w * speed, d * speed);
      const turn = (keyDown('KeyE') ? 1 : 0) - (keyDown('KeyQ') ? 1 : 0);
      if (turn && state.mode === '3d') {
        state.yaw -= turn * dt * 1.6;
        apply();
      }
      const zoom = (keyDown('Minus') || keyDown('NumpadSubtract') ? 1 : 0) - (keyDown('Equal') || keyDown('NumpadAdd') ? 1 : 0);
      if (zoom) this.zoom(1 + zoom * dt * 1.6);
    },
    // Encuadra una caja (el recorrido entero)
    frame(box) {
      if (!box || box.isEmpty()) return;
      box.getCenter(target);
      const size = box.getSize(new THREE.Vector3());
      state.dist = Math.min(MAX_DIST, Math.max(14, Math.max(size.x, size.z) * 1.15 + 6));
      apply();
    },
    // Mira hacia un punto del mundo
    lookAt(point) {
      target.set(point.x, point.y ?? 0, point.z);
      apply();
    },
    apply,
    // Rayo del ratón: (ndcX, ndcY) en −1…1
    ray(ndcX, ndcY, raycaster) {
      camera.updateMatrixWorld();
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      return raycaster.ray;
    },
  };
}
