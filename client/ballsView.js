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

// Textura del halo (prompt 17a): un punto blanco muy suave que se tiñe del color de la bola
let haloTexture = null;
function getHaloTexture() {
  if (haloTexture) return haloTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Acaba en el mismo blanco con opacidad 0 (con negro transparente salían halos grises)
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  haloTexture = new THREE.CanvasTexture(canvas);
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  return haloTexture;
}

const HALO_SIZE = 0.75; // m: el halo es pequeño, que no parezca otra cosa
const GHOST_OPACITY = 0.45; // prompt 20: bola fantasma (aún no choca con las demás)

const disposeBall = (mesh) => {
  mesh.material.dispose();
  mesh.userData.halo?.material.dispose();
};

// visibility (prompt 17a, del tema): { ballGlow, ballHalo }. En temas oscuros la bola brilla un poco
// con su propio color y lleva un halo suave alrededor; con 0 se ve como siempre
export function createBallsView(parent, { envMap = null, getBallColor = () => 0xffffff, visibility = {} } = {}) {
  const glow = visibility.ballGlow ?? 0;
  const haloStrength = visibility.ballHalo ?? 0;
  const meshes = new Map(); // id → malla
  const createBallMesh = () => {
    const mesh = createGolfBallMesh({ envMap, color: 0xffffff });
    if (haloStrength > 0) {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getHaloTexture(), transparent: true, opacity: haloStrength, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      );
      halo.scale.setScalar(HALO_SIZE);
      halo.renderOrder = 2;
      mesh.add(halo);
      mesh.userData.halo = halo;
    }
    return mesh;
  };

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
      // Fantasma: semitransparente (y sin sombra, que no parezca sólida)
      if (mesh.userData.ghost !== ball.fantasma) {
        mesh.userData.ghost = ball.fantasma;
        mesh.material.transparent = ball.fantasma;
        mesh.material.opacity = ball.fantasma ? GHOST_OPACITY : 1;
        mesh.material.depthWrite = !ball.fantasma;
        mesh.material.needsUpdate = true;
        mesh.castShadow = !ball.fantasma;
      }
      // El color puede llegar algo después que la bola (lista de jugadores): se revisa siempre
      const color = getBallColor(id);
      if (mesh.userData.color !== color) {
        mesh.material.color.setHex(color);
        mesh.material.emissive.setHex(color).multiplyScalar(glow);
        mesh.userData.halo?.material.color.setHex(color);
        mesh.userData.color = color;
      }
    }
    // Quita las bolas que ya no existen (jugadores que se han ido)
    for (const [id, mesh] of meshes) {
      if (!balls.has(id)) {
        parent.remove(mesh);
        disposeBall(mesh);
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
      disposeBall(mesh);
    }
    meshes.clear();
  }

  return { update, getPosition, clear };
}
