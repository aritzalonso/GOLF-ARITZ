// Dibuja las bolas a partir del estado de la física.
// Interpola entre los dos últimos pasos físicos (con alpha) para que el movimiento se vea
// suave con cualquier tasa de refresco de la pantalla.
//
// Cada bola es una bola de golf: hoyuelos (mapa de normales), barniz con brillo suave que refleja
// el cielo y un dibujo sutil para que se note que gira. Su color base sale de getBallColor(id)
// (ahora blanco; en el prompt 7 será el color de cada jugador).

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { dimpleNormalMap, ballPatternTexture } from './ballTextures.js';

export function createBallsView(scene, { envMap = null, getBallColor = () => 0xffffff } = {}) {
  const meshes = new Map(); // id → malla
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 48, 24);
  const pattern = ballPatternTexture();
  const normalMap = dimpleNormalMap();
  const fromQuaternion = new THREE.Quaternion();
  const toQuaternion = new THREE.Quaternion();

  function createBallMesh(id) {
    const material = new THREE.MeshPhysicalMaterial({
      color: getBallColor(id),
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
    return mesh;
  }

  function update(states, alpha) {
    const seen = new Set();
    for (const state of states) {
      seen.add(state.id);
      let mesh = meshes.get(state.id);
      if (!mesh) {
        mesh = createBallMesh(state.id);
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
        mesh.material.dispose();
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
