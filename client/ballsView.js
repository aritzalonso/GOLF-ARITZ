// Dibuja las bolas a partir del estado de la física.
// Interpola entre los dos últimos pasos físicos (con alpha) para que el movimiento se vea
// suave con cualquier tasa de refresco de la pantalla.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';

export function createBallsView(scene) {
  const meshes = new Map(); // id → malla
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 32, 16);
  const material = new THREE.MeshStandardMaterial({ map: createBallTexture('#e8483b'), roughness: 0.4 });
  const fromQuaternion = new THREE.Quaternion();
  const toQuaternion = new THREE.Quaternion();

  function update(states, alpha) {
    const seen = new Set();
    for (const state of states) {
      seen.add(state.id);
      let mesh = meshes.get(state.id);
      if (!mesh) {
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        scene.add(mesh);
        meshes.set(state.id, mesh);
      }
      mesh.position.lerpVectors(state.previousPosition, state.position, alpha);
      fromQuaternion.copy(state.previousRotation);
      toQuaternion.copy(state.rotation);
      mesh.quaternion.slerpQuaternions(fromQuaternion, toQuaternion, alpha);
    }
    // Quita las bolas que ya no existen en la física
    for (const [id, mesh] of meshes) {
      if (!seen.has(id)) {
        scene.remove(mesh);
        meshes.delete(id);
      }
    }
  }

  // Posición de la bola tal y como se dibuja (interpolada), o null si no existe
  function getPosition(id) {
    return meshes.get(id)?.position ?? null;
  }

  return { update, getPosition };
}

// Textura de la bola dibujada con canvas: blanca, con una franja en el ecuador, otra de polo a
// polo y unos puntos. Así se nota hacia dónde gira.
function createBallTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.fillRect(0, 56, 256, 16); // ecuador
  ctx.fillRect(60, 0, 12, 128); // meridiano
  ctx.fillRect(188, 0, 12, 128); // el meridiano del otro lado
  for (const [x, y] of [
    [130, 28],
    [130, 100],
    [20, 30],
    [240, 98],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
