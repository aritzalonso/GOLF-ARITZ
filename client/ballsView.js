// Dibuja las bolas de todos los jugadores a partir del estado que llega del servidor (ya
// interpolado por snapshotBuffer.js).
//
// Cada bola es una bola de golf: hoyuelos (mapa de normales), barniz con brillo suave que refleja
// el cielo y un dibujo sutil para que se note que gira. Su color sale de getBallColor(id):
// de momento uno de una paleta según el número de jugador (en el prompt 9, el elegido).

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { dimpleNormalMap, ballPatternTexture } from './ballTextures.js';

// Colores provisionales: jugador 1 blanco, 2 amarillo, 3 azul…
export const BALL_PALETTE = [0xffffff, 0xffd23f, 0x4cc9f0, 0xff6b9a, 0x5ee27a, 0xff9f43, 0xc08bff, 0xff5a5f];

export function paletteColor(number) {
  return BALL_PALETTE[((number ?? 1) - 1) % BALL_PALETTE.length];
}

export function createBallsView(parent, { envMap = null, getBallColor = () => 0xffffff } = {}) {
  const meshes = new Map(); // id → malla
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 48, 24);
  const pattern = ballPatternTexture();
  const normalMap = dimpleNormalMap();

  function createBallMesh() {
    const material = new THREE.MeshPhysicalMaterial({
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
