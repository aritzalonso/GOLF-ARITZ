// Dibuja las bolas de todos los jugadores a partir del estado que llega del servidor (ya
// interpolado por snapshotBuffer.js).
//
// Cada bola es una bola de golf: hoyuelos (mapa de normales), barniz con brillo suave que refleja
// el cielo y un dibujo sutil para que se note que gira. Su color sale de getBallColor(id): el
// que eligió el jugador en la pantalla de entrada.
//
// Prompt 25: además cada bola lleva el DIBUJO y el GORRO que eligió su jugador (getCosmetics(id)):
//  - el dibujo va en el material de la malla, así que gira con la bola (cosmetics/ballSkins.js);
//  - el gorro NO rueda: es un grupo aparte que sigue la posición de la bola, siempre recto, mirando hacia donde se
//    mueve y con un pequeño bamboleo (muelle amortiguado) al botar y al golpear (kick).

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';
import { dimpleNormalMap, ballPatternTexture } from './ballTextures.js';
import { applyBallLook } from './cosmetics/ballSkins.js';
import { createHatMesh } from './cosmetics/hats.js';
import { defaultCosmetics } from '@shared/cosmetics.js';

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

// --- Gorro: muelle del bamboleo ---
const SPRING = 90; // rigidez
const DAMPING = 8; // amortiguación (con estos valores da 2–3 vaivenes y se calma en ~0,5 s)
const MAX_TILT = 0.5; // rad (~28°): el bamboleo nunca pasa de aquí
const LEAN = 0.028; // inclinación hacia atrás por m/s
const MAX_LEAN = 0.3;
const BOUNCE_KICK = 1.1; // cuánto se mueve el gorro por cada m/s de cambio de velocidad vertical al botar
const MIN_FACE_SPEED = 0.35; // m/s: por debajo, el gorro se queda mirando donde estaba
const TELEPORT = 1.5; // m: un salto así (reaparecer, portal) no cuenta como velocidad

// Diferencia de ángulos más corta (−π…π)
const angleDelta = (from, to) => ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

// visibility (prompt 17a, del tema): { ballGlow, ballHalo }. En temas oscuros la bola brilla un poco
// con su propio color y lleva un halo suave alrededor; con 0 se ve como siempre
export function createBallsView(parent, { envMap = null, getBallColor = () => 0xffffff, getCosmetics = defaultCosmetics, visibility = {} } = {}) {
  const glow = visibility.ballGlow ?? 0;
  const haloStrength = visibility.ballHalo ?? 0;
  const meshes = new Map(); // id → malla
  const states = new Map(); // id → estado del gorro { hat, yaw, pitch, pitchVel, prev, vy, lean }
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

  const removeHat = (state) => {
    if (!state.hat) return;
    parent.remove(state.hat);
    state.hat.children[0].material.dispose();
    state.hat = null;
    state.hatId = 'ninguno';
  };

  // Pone (o cambia) el gorro de una bola
  function setHat(state, id) {
    if (state.hatId === id) return;
    removeHat(state);
    state.hatId = id;
    const hat = createHatMesh(id, { glow });
    if (!hat) return;
    const pivot = new THREE.Group(); // gira y se inclina alrededor del centro de la bola
    pivot.rotation.order = 'YXZ';
    pivot.add(hat);
    pivot.renderOrder = 1;
    parent.add(pivot);
    state.hat = pivot;
    state.ghost = null; // que se vuelva a mirar el fantasma
  }

  // Mueve el gorro: recto sobre la bola, mirando hacia donde va, con el bamboleo
  function updateHat(state, ball, dt) {
    const { position } = ball;
    if (state.prev && dt > 0) {
      const dx = position.x - state.prev.x;
      const dy = position.y - state.prev.y;
      const dz = position.z - state.prev.z;
      if (Math.hypot(dx, dy, dz) > TELEPORT) {
        state.vy = 0;
        state.speed = 0;
      } else {
        const vx = dx / dt;
        const vy = dy / dt;
        const vz = dz / dt;
        state.speed += (Math.hypot(vx, vz) - state.speed) * Math.min(1, dt * 12);
        if (Math.hypot(vx, vz) > MIN_FACE_SPEED) state.targetYaw = Math.atan2(vx, vz);
        // Un cambio brusco de velocidad vertical hacia arriba = un bote: el gorro da un respingo
        const jump = vy - state.vy;
        if (jump > 1.5) state.pitchVel += Math.min(jump, 6) * BOUNCE_KICK;
        state.vy = vy;
      }
    }
    state.prev.copy(position);
    state.yaw += angleDelta(state.yaw, state.targetYaw) * (1 - Math.exp(-dt * 9));
    // Muelle (en pasos pequeños para que no se descontrole con un fotograma largo)
    let remaining = Math.min(dt, 0.1);
    while (remaining > 0) {
      const h = Math.min(remaining, 1 / 120);
      state.pitchVel += (-SPRING * state.pitch - DAMPING * state.pitchVel) * h;
      state.pitch += state.pitchVel * h;
      remaining -= h;
    }
    state.pitch = Math.max(-MAX_TILT, Math.min(MAX_TILT, state.pitch));
    const lean = Math.min(state.speed * LEAN, MAX_LEAN);
    state.hat.position.copy(position);
    state.hat.rotation.y = state.yaw;
    state.hat.rotation.x = state.pitch - lean;
    state.hat.rotation.z = state.pitch * 0.25;
  }

  // balls: Map id → { position, quaternion, oculta, … } (de snapshotBuffer.sample); dt: segundos del fotograma
  function update(balls, dt = 1 / 60) {
    for (const [id, ball] of balls) {
      let mesh = meshes.get(id);
      if (!mesh) {
        mesh = createBallMesh();
        parent.add(mesh);
        meshes.set(id, mesh);
        states.set(id, { hat: null, hatId: 'ninguno', yaw: Math.PI, targetYaw: Math.PI, pitch: 0, pitchVel: 0, prev: ball.position.clone(), vy: 0, speed: 0, ghost: null });
      }
      const state = states.get(id);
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
      // El color y los cosméticos pueden llegar algo después que la bola (lista de jugadores): se revisa siempre
      const color = getBallColor(id);
      const look = getCosmetics(id);
      if (mesh.userData.look !== `${look.dibujo}:${color}`) {
        applyBallLook(mesh, { color, dibujo: look.dibujo });
        mesh.material.emissive.setHex(color).multiplyScalar(glow);
        mesh.userData.halo?.material.color.setHex(color);
      }
      // Gorro
      setHat(state, look.gorro);
      if (state.hat) {
        updateHat(state, ball, dt);
        state.hat.visible = !ball.oculta;
        // Fantasma con gorro: semitransparente y sin sombra, como la bola
        if (state.ghost !== ball.fantasma) {
          state.ghost = ball.fantasma;
          const material = state.hat.children[0].material;
          material.transparent = ball.fantasma;
          material.opacity = ball.fantasma ? GHOST_OPACITY : 1;
          material.depthWrite = !ball.fantasma;
          material.needsUpdate = true;
        }
      }
    }
    // Quita las bolas que ya no existen (jugadores que se han ido)
    for (const [id, mesh] of meshes) {
      if (!balls.has(id)) {
        parent.remove(mesh);
        disposeBall(mesh);
        meshes.delete(id);
        removeHat(states.get(id));
        states.delete(id);
      }
    }
  }

  // Un golpe (o un empujón) sacude el gorro de esa bola. strength: 1 = un golpe normal
  function kick(id, strength = 1) {
    const state = states.get(id);
    if (state?.hat) state.pitchVel += 9 * Math.min(strength, 1.5);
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
    for (const state of states.values()) removeHat(state);
    states.clear();
  }

  return { update, getPosition, clear, kick };
}
