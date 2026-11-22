// Material de puntos compartido por las estelas y las partículas (prompt 21): cada punto lleva su
// color, su transparencia y su tamaño (en metros: se ve más pequeño de lejos). Un solo Points por
// sistema = una sola llamada de dibujo para todas las partículas o todas las estelas.

import * as THREE from 'three';

export function createPointsMaterial({ additive = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { scale: { value: 600 } }, // alto de la pantalla / 2: se ajusta al redimensionar
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float alpha;
      attribute float size;
      uniform float scale;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * scale / max(-mv.z, 0.1);
        vColor = color;
        vAlpha = alpha;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = dot(c, c);
        if (d > 0.25) discard;
        gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.25, 0.12, d));
      }`,
  });
}

// Geometría con `capacity` puntos y sus atributos (se rellenan cada fotograma; drawRange = los vivos)
export function createPointsGeometry(capacity) {
  const geometry = new THREE.BufferGeometry();
  const attr = (n) => new THREE.BufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attr(3));
  geometry.setAttribute('color', attr(3));
  geometry.setAttribute('alpha', attr(1));
  geometry.setAttribute('size', attr(1));
  geometry.setDrawRange(0, 0);
  return geometry;
}
