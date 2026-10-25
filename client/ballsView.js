// Dibuja las bolas de todos los jugadores a partir del estado que llega del servidor (ya
// interpolado por snapshotBuffer.js).
//
// Cada bola es una bola de golf: hoyuelos (mapa de normales), barniz con brillo suave que refleja
// el cielo y un dibujo sutil para que se note que gira. Su color sale de getBallColor(id): el
// que eligió el jugador en la pantalla de entrada.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { dimpleNormalMap, ballPatternTexture } from './ballTextures.js';

// Malla de una bola de golf (también la usa la vista previa de la pantalla de entrada)
let shared = null;
export function createGolfBallMesh({ color = 0xffffff, envMap = null } = {}) {
  shared ??= { geometry: new THREE.SphereGeometry(BALL_RADIUS, 48, 24), pattern: ballPatternTexture(), normalMap: dimpleNormalMap() };
  const { geometry, pattern, normalMap } = shared;
  const material = new THREE.MeshPhysicalMaterial({
    color,
    map: pattern,
    normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.42,
    clearcoat: 0.7, // barniz: un brillo suave encima
    clearcoatRoughness: 0.22,
    envMap,
    envMapIntensity: 0.55,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.userData.color = color;
  return mesh;
}

export function createBallsView(parent, { envMap = null, getBallColor = () => 0xffffff } = {}) {
  const meshes = new Map(); // id → malla
  const createBallMesh = () => createGolfBallMesh({ envMap, color: 0xffffff });

  // balls: Map id → { position, quaternion, oculta, … } (de snapshotBuffer.sample)
  function update(balls) {
    for (const [id, ball] of balls) {
      let mesh = meshes.get(id);
      if (!mesh) {
        mesh = createBallMesh();
        parent.add(mesh);
        meshes.set(id, mesh);
      }
      mesh.position.copy(ball.position);
      mesh.quaternion.copy(ball.quaternion);
      mesh.visible = !ball.oculta;
      // El color puede llegar algo después que la bola (lista de jugadores): se revisa siempre
      const color = getBallColor(id);
      if (mesh.userData.color !== color) {
        mesh.material.color.setHex(color);
        mesh.userData.color = color;
      }
    }
    // Quita las bolas que ya no existen (jugadores que se han ido)
    for (const [id, mesh] of meshes) {
      if (!balls.has(id)) {
        parent.remove(mesh);
        mesh.material.dispose();
        meshes.delete(id);
      }
    }
  }

  // Posición de la bola tal y como se dibuja, o null si no existe o está oculta
  function getPosition(id) {
    const mesh = meshes.get(id);
    return mesh && mesh.visible ? mesh.position : null;
  }

  function clear() {
    for (const mesh of meshes.values()) {
      parent.remove(mesh);
      mesh.material.dispose();
    }
    meshes.clear();
  }

  return { update, getPosition, clear };
}
