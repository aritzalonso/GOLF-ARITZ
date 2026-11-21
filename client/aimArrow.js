// Indicador de apuntar: una tira apoyada en el suelo, delante de la bola, con chevrones (›››)
// que avanzan despacio en la dirección del golpe. Su largo y su color (verde → amarillo → rojo)
// indican la fuerza. Los bordes son suaves y se desvanece al principio y al final.

import * as THREE from 'three';
import { BALL_RADIUS } from '@shared/constants.js';

const WIDTH = 0.2; // ancho de la tira (m)
const SPACING = 0.22; // distancia entre chevrones (m)
const SPEED = 1.6; // chevrones por segundo
const GAP = 0.05; // hueco entre el borde de la bola y el inicio de la tira
const MIN_LENGTH = 0.3;
const EXTRA_LENGTH = 2; // largo añadido con la fuerza máxima
const LIFT = 0.012; // un pelo por encima del suelo

// Color según la fuerza (0..1): tono de 120° (verde) a 0° (rojo), pasando por el amarillo
export function powerColor(force, target = new THREE.Color()) {
  return target.setHSL(((1 - force) * 120) / 360, 0.85, 0.5);
}

// glow (prompt 17a, theme.visibility.arrowGlow): en temas oscuros, un rastro de fondo más fuerte y
// chevrones más claros, para que se lean sobre suelo oscuro. Con 0, como siempre
export function createAimArrow(scene, { glow = 0 } = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color() },
      uLength: { value: 1 },
      uTime: { value: 0 },
      uGlow: { value: glow },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uLength;
      uniform float uTime;
      uniform float uGlow;
      varying vec2 vUv;
      void main() {
        float along = vUv.x * uLength; // metros desde el inicio de la tira
        float side = abs(vUv.y - 0.5) * 2.0; // 0 en el centro, 1 en los bordes
        // Posición dentro de cada chevron (0..1), avanzando con el tiempo
        float cell = fract(along / ${SPACING.toFixed(3)} - uTime * ${SPEED.toFixed(2)});
        // Forma de ">": el centro va por delante de los lados
        float distanceToStroke = abs(cell - (0.62 - side * 0.38));
        float stroke = 1.0 - smoothstep(0.09, 0.15, distanceToStroke);
        float sides = 1.0 - smoothstep(0.7, 1.0, side);
        float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        // Un rastro suave de fondo para que la dirección se lea aunque se vea poco el chevron
        float glow = (1.0 - side) * (0.18 + uGlow * 0.3);
        float alpha = max(stroke * sides, glow) * ends;
        // Con uGlow, los chevrones se aclaran un poco hacia el blanco
        vec3 color = mix(uColor, vec3(1.0), stroke * sides * uGlow * 0.35);
        gl_FragColor = vec4(color, alpha * 0.95);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true, // un poco por delante del suelo, para que no parpadee
    polygonOffsetFactor: -2,
  });

  // Tira de 1 m a lo largo de +X (luego se estira con scale.x); uv.x va de 0 a 1 a lo largo
  const geometry = new THREE.PlaneGeometry(1, WIDTH).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const strip = new THREE.Mesh(geometry, material);
  const group = new THREE.Group();
  group.add(strip);
  group.visible = false;
  scene.add(group);

  // ballPosition: centro de la bola; direction: { x, z } normalizada; force: 0..1
  function update(ballPosition, direction, force) {
    group.visible = true;
    group.position.set(ballPosition.x, ballPosition.y - BALL_RADIUS + LIFT, ballPosition.z);
    group.rotation.y = Math.atan2(-direction.z, direction.x); // +X del grupo → dirección del golpe

    const length = MIN_LENGTH + force * EXTRA_LENGTH;
    strip.position.x = BALL_RADIUS + GAP;
    strip.scale.x = length;
    material.uniforms.uLength.value = length;
    material.uniforms.uTime.value = performance.now() / 1000;
    powerColor(force, material.uniforms.uColor.value);
  }

  return {
    update,
    hide() {
      group.visible = false;
    },
  };
}
