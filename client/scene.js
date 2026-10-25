import * as THREE from 'three';

// Crea el renderizador (una sola vez, al arrancar)
export function createRenderer({ antialias }) {
  const renderer = new THREE.WebGLRenderer({ antialias });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Tone mapping ACES: colores más ricos y luces fuertes sin "quemarse"
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  // En esta versión de Three.js PCFShadowMap ya hace sombras suaves (PCFSoftShadowMap se quitó);
  // la suavidad se controla con shadow.radius
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  return renderer;
}

// Luces del tema (colores, intensidades y dirección del sol), en un grupo
export function createLights(theme) {
  const lights = new THREE.Group();

  // Luz de ambiente: azulada desde arriba (cielo) y verdosa desde abajo (rebote del césped)
  lights.add(new THREE.HemisphereLight(theme.light.hemiSky, theme.light.hemiGround, theme.light.hemiIntensity));

  // Sol: la única luz con sombra
  const sun = new THREE.DirectionalLight(theme.light.sunColor, theme.light.sunIntensity);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  lights.add(sun);
  lights.add(sun.target); // el punto al que apunta el sol tiene que estar en la escena para moverlo

  const sunDirection = new THREE.Vector3(...theme.light.sunDirection).normalize();
  return { lights, sun, sunDirection };
}

const UP = new THREE.Vector3(0, 1, 0);

// Coloca el sol y ajusta la "caja" de su sombra justo al recorrido: se pasan las 8 esquinas de
// los límites (con un margen) al punto de vista del sol y se toma su medida exacta. Cuanto más
// ajustada la caja, más nítidas las sombras con el mismo mapa de sombras.
export function fitSunToBounds(sun, bounds, sunDirection, margin = 1.5) {
  const box = bounds.clone().expandByScalar(margin);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2;

  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(sunDirection, radius * 3);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();

  // Matriz que pasa del mundo al punto de vista del sol (como hace la cámara de la sombra)
  const view = new THREE.Matrix4().lookAt(sun.position, center, UP).setPosition(sun.position).invert();
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const corner = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    corner.applyMatrix4(view);
    min.min(corner);
    max.max(corner);
  }

  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = min.x;
  shadowCamera.right = max.x;
  shadowCamera.bottom = min.y;
  shadowCamera.top = max.y;
  shadowCamera.near = Math.max(0.1, -max.z - 1);
  shadowCamera.far = -min.z + 1;
  shadowCamera.updateProjectionMatrix();
}
