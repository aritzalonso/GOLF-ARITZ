import * as THREE from 'three';

// Crea el renderizador, la escena, el cielo y las luces.
export function createScene() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  // Limitamos la densidad de píxeles a 2 para que vaya fluido en pantallas de alta resolución
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = createSkyTexture();

  // Luz ambiental: ilumina todo un poco para que las sombras no queden negras.
  // La "hemisférica" da un tono distinto desde arriba (cielo) y desde abajo (suelo).
  const ambient = new THREE.HemisphereLight(0xcfe8ff, 0x4a6b3a, 1.2);
  scene.add(ambient);

  // Luz direccional: hace de sol y es la única que proyecta sombras.
  // Su posición y su caja de sombras se ajustan al recorrido con fitSunToBounds().
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // Pequeño ajuste para evitar rayas en las sombras ("shadow acne")
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target); // el punto al que apunta el sol tiene que estar en la escena para moverlo

  return { renderer, scene, sun };
}

// Dirección desde la que llega la luz del sol (arriba y un poco de lado)
const SUN_DIRECTION = new THREE.Vector3(4, 8, 3).normalize();

// Coloca el sol apuntando al centro del recorrido y ajusta la "caja" dentro de la que se
// calculan las sombras para que cubra todo el recorrido, sin desperdiciar resolución.
export function fitSunToBounds(sun, bounds) {
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = bounds.getSize(new THREE.Vector3()).length() / 2;

  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(SUN_DIRECTION, radius * 2);

  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = -radius;
  shadowCamera.right = radius;
  shadowCamera.top = radius;
  shadowCamera.bottom = -radius;
  shadowCamera.near = 0.1;
  shadowCamera.far = radius * 4;
  shadowCamera.updateProjectionMatrix();
}

// Cielo degradado: un lienzo de 2D pintado de azul (arriba) a casi blanco (abajo),
// usado como fondo de la escena. Es más ligero que una esfera o un shader.
function createSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#3d8fe0');
  gradient.addColorStop(1, '#d6ecff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
