// Cielo: cúpula con degradado y disco de sol, y nubes low-poly que giran muy despacio.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '@shared/course/random.js';

const SKY_RADIUS = 500;

// Colores del tema tal cual se ven en pantalla (sRGB). El cielo no pasa por el tone mapping,
// igual que la niebla: así el horizonte coincide exactamente con lo que se ve "dentro" de la niebla.
const displayColor = (hex) => new THREE.Color(hex).convertLinearToSRGB();

export function createSky(theme, sunDirection) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: displayColor(theme.sky.zenith) },
      uHorizon: { value: displayColor(theme.sky.horizon) },
      uSun: { value: displayColor(theme.sky.sun) },
      uSunDirection: { value: sunDirection.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = clip.xyww; // siempre al fondo del todo
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform vec3 uSunDirection;
      varying vec3 vDirection;
      void main() {
        vec3 direction = normalize(vDirection);
        // Degradado: claro en el horizonte y azul hacia arriba
        float height = clamp(direction.y, 0.0, 1.0);
        vec3 color = mix(uHorizon, uZenith, pow(height, 0.55));
        // Sol: disco nítido con un halo suave alrededor
        float toSun = max(dot(direction, normalize(uSunDirection)), 0.0);
        color += uSun * (smoothstep(0.9993, 0.9996, toSun) * 0.9 + pow(toSun, 90.0) * 0.35 + pow(toSun, 8.0) * 0.08);
        gl_FragColor = vec4(min(color, vec3(1.0)), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  return {
    object: mesh,
    // La cúpula va siempre centrada en la cámara: parece infinitamente lejana
    update(camera) {
      mesh.position.copy(camera.position);
    },
  };
}

// --- Nubes ---

const CLOUD_MODELS = 3;
const MAX_CLOUDS = 14; // por modelo como mucho; la calidad decide cuántas se dibujan
const CLOUD_SPEED = 0.004; // radianes por segundo (muy despacio)

// Una nube: varias bolas low-poly fusionadas y aplastadas por abajo
function cloudGeometry(random) {
  const parts = [];
  const blobs = 5 + Math.floor(random() * 3);
  for (let i = 0; i < blobs; i++) {
    const radius = 2.2 + random() * 2.2;
    const blob = new THREE.IcosahedronGeometry(radius, 1);
    blob.scale(1, 0.75, 1);
    blob.translate((i - blobs / 2) * 2.4 + random() * 1.5, random() * 1.6, (random() - 0.5) * 3);
    parts.push(blob);
  }
  const merged = mergeGeometries(parts);
  // Base plana: los vértices de abajo suben a la misma altura
  const position = merged.attributes.position;
  for (let i = 0; i < position.count; i++) position.setY(i, Math.max(position.getY(i), -0.6));
  merged.computeVertexNormals();
  return merged;
}

export function createClouds(theme, center) {
  const random = createRandom(97);
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);
  const material = new THREE.MeshLambertMaterial({
    color: theme.clouds.color,
    emissive: 0xffffff,
    emissiveIntensity: 0.35, // un poco de luz propia para que no se vean grises
    flatShading: true,
  });

  const meshes = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  for (let model = 0; model < CLOUD_MODELS; model++) {
    const mesh = new THREE.InstancedMesh(cloudGeometry(random), material, MAX_CLOUDS);
    for (let i = 0; i < MAX_CLOUDS; i++) {
      // Repartidas en un anillo alrededor de la isla, a distintas distancias y alturas. El
      // "ángulo áureo" (≈137,5°) reparte bien cualquier cantidad: con calidad baja solo se
      // dibujan las primeras y aun así quedan por todo el cielo
      const angle = (i * CLOUD_MODELS + model) * 2.39996 + random() * 0.2;
      const distance = 90 + random() * 70;
      const scale = 0.8 + random() * 0.9;
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2);
      matrix.compose(
        new THREE.Vector3(Math.cos(angle) * distance, 26 + random() * 20, Math.sin(angle) * distance),
        quaternion,
        new THREE.Vector3(scale, scale * (0.8 + random() * 0.4), scale),
      );
      mesh.setMatrixAt(i, matrix);
    }
    mesh.frustumCulled = false;
    group.add(mesh);
    meshes.push(mesh);
  }

  return {
    object: group,
    update(dt) {
      group.rotation.y += CLOUD_SPEED * dt;
    },
    // Número total de nubes a dibujar (se reparten entre los modelos)
    setCount(total) {
      meshes.forEach((mesh, model) => {
        mesh.count = Math.min(MAX_CLOUDS, Math.floor(total / CLOUD_MODELS) + (model < total % CLOUD_MODELS ? 1 : 0));
      });
    },
  };
}
