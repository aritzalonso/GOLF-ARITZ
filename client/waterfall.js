// Cascada decorativa (prompt 22a, decoración 'cascada' de Las Cascadas): solo se ve y se oye, sin física.
// - una lámina de agua que cae (shader con franjas de espuma que bajan; un poco curvada hacia fuera);
// - espuma al pie (bolitas blancas que laten);
// - bruma: puntos suaves que suben y se apagan (un solo Points).
// El sonido (un bucle suave) lo pone world.js con el gestor de sonidos continuos (obstacleSounds.js).
//
//   const fall = createWaterfall({ x, y, z, rot, ancho, alto })   // x, y, z: arriba en el centro (m)
//   fall.object / fall.update(segundos) / fall.soundPosition

import * as THREE from 'three';
import { createPointsMaterial, createPointsGeometry } from './effects/pointsMaterial.js';

const MIST = 36;

function sheetMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        // Columnas de agua con franjas que bajan a distintas velocidades
        float column = floor(vUv.x * 14.0);
        float speed = 0.9 + hash(column) * 0.8;
        float v = fract(vUv.y * 3.0 + time * speed + hash(column + 3.0));
        float streak = smoothstep(0.0, 0.25, v) * smoothstep(0.7, 0.35, v);
        vec3 water = mix(vec3(0.13, 0.62, 0.70), vec3(0.55, 0.90, 0.95), 0.35 + 0.35 * hash(column + 7.0));
        vec3 color = mix(water, vec3(0.95, 1.0, 1.0), streak * 0.65 + (1.0 - vUv.y) * 0.25);
        // Más transparente en los bordes y arriba del todo; más espuma abajo
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(color, (0.72 + streak * 0.2) * edge);
      }`,
  });
}

export function createWaterfall({ x, y, z, rot = 0, ancho = 1.6, alto = 2 }) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  object.rotation.y = -(rot * Math.PI) / 180;

  // La lámina: cae hacia -Z local (con rot 0, la cascada mira al norte) y se curva un poco hacia fuera
  const sheet = new THREE.PlaneGeometry(ancho, alto, 1, 8);
  const pos = sheet.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = (alto / 2 - pos.getY(i)) / alto; // 0 arriba, 1 abajo
    pos.setZ(i, -0.35 * Math.sin(t * Math.PI * 0.5) - 0.05);
  }
  sheet.translate(0, -alto / 2, 0);
  const material = sheetMaterial();
  const sheetMesh = new THREE.Mesh(sheet, material);
  sheetMesh.renderOrder = 2;
  object.add(sheetMesh);

  // Espuma al pie
  const foam = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.16, 0),
    new THREE.MeshLambertMaterial({ color: 0xf4fdff, transparent: true, opacity: 0.85 }),
    9,
  );
  const dummy = new THREE.Object3D();
  const foamSeeds = Array.from({ length: 9 }, (_, i) => ({ x: (i / 8 - 0.5) * ancho * 0.9, phase: i * 0.7 }));
  object.add(foam);

  // Bruma: puntos que suben desde el pie
  const mistGeometry = createPointsGeometry(MIST);
  const mistMaterial = createPointsMaterial();
  const mist = new THREE.Points(mistGeometry, mistMaterial);
  mist.frustumCulled = false;
  mist.renderOrder = 3;
  object.add(mist);
  const seeds = Array.from({ length: MIST }, (_, i) => ({ x: ((i * 0.618) % 1) - 0.5, phase: (i * 0.371) % 1, drift: ((i * 0.27) % 1) - 0.5 }));
  mistGeometry.setDrawRange(0, MIST);
  const colors = mistGeometry.attributes.color.array;
  for (let i = 0; i < MIST; i++) colors.set([0.92, 0.98, 1], i * 3);

  function update(t) {
    material.uniforms.time.value = t;
    foamSeeds.forEach((s, i) => {
      const pulse = 0.75 + 0.35 * Math.sin(t * 6 + s.phase);
      dummy.position.set(s.x, -alto + 0.02, -0.38);
      dummy.scale.set(pulse * 1.2, pulse * 0.6, pulse);
      dummy.updateMatrix();
      foam.setMatrixAt(i, dummy.matrix);
    });
    foam.instanceMatrix.needsUpdate = true;
    const p = mistGeometry.attributes.position.array;
    const a = mistGeometry.attributes.alpha.array;
    const size = mistGeometry.attributes.size.array;
    seeds.forEach((s, i) => {
      const u = (t * 0.35 + s.phase) % 1; // ciclo de vida de cada punto
      p[i * 3] = s.x * ancho + s.drift * u * 0.8;
      p[i * 3 + 1] = -alto + u * 1.1;
      p[i * 3 + 2] = -0.45 - u * 0.5;
      a[i] = 0.35 * Math.sin(u * Math.PI);
      size[i] = 0.25 + u * 0.35;
    });
    mistGeometry.attributes.position.needsUpdate = true;
    mistGeometry.attributes.alpha.needsUpdate = true;
    mistGeometry.attributes.size.needsUpdate = true;
  }
  update(0);

  const soundPosition = new THREE.Vector3(0, -alto / 2, -0.4).applyEuler(object.rotation).add(object.position);
  return { object, update, soundPosition, setViewportHeight: (h) => (mistMaterial.uniforms.scale.value = h / 2) };
}
