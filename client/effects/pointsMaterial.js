// Material de puntos compartido por las estelas y las partículas (prompt 21): cada punto lleva su
// color, su transparencia y su tamaño (en metros: se ve más pequeño de lejos). Un solo Points por
// sistema = una sola llamada de dibujo para todas las partículas o todas las estelas.
//
// Prompt 25: cada punto puede tener además una FORMA con el atributo opcional `shape` (si la geometría no lo
// tiene, vale 0 = círculo, como siempre): shape = id + giro, con id 0 círculo, 1 estrella, 2 hoja, 3 burbuja
// (anillo) y el giro como fracción de vuelta (0 a 0,99).

import * as THREE from 'three';

export const SHAPE = { CIRCLE: 0, STAR: 1, LEAF: 2, BUBBLE: 3 };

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
      attribute float shape;
      uniform float scale;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vShape;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * scale / max(-mv.z, 0.1);
        vColor = color;
        vAlpha = alpha;
        vShape = shape;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vShape;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float kind = floor(vShape + 0.001);
        float turn = (vShape - kind) * 6.2831853;
        float a = 1.0;
        if (kind < 0.5) {
          // Círculo (el de siempre)
          float d = dot(c, c);
          if (d > 0.25) discard;
          a = smoothstep(0.25, 0.12, d);
        } else if (kind < 1.5) {
          // Estrella de 5 puntas, girada
          float cs = cos(turn); float sn = sin(turn);
          vec2 p = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
          float r = length(p);
          float ang = atan(p.y, p.x);
          float limit = 0.17 + 0.33 * pow(abs(cos(2.5 * ang)), 2.2);
          if (r > limit) discard;
          a = smoothstep(limit, limit * 0.7, r);
        } else if (kind < 2.5) {
          // Hoja: elipse alargada y girada, con una vena
          float cs = cos(turn); float sn = sin(turn);
          vec2 p = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
          float e = p.x * p.x / 0.2 + p.y * p.y / 0.04;
          if (e > 1.0) discard;
          a = smoothstep(1.0, 0.7, e);
          if (abs(p.y) < 0.012) a *= 0.55;
        } else {
          // Burbuja: anillo fino con un brillo
          float r = length(c);
          if (r > 0.5) discard;
          float ring = smoothstep(0.5, 0.42, r) * smoothstep(0.28, 0.4, r);
          float fill = 0.16 * smoothstep(0.5, 0.0, r);
          float glint = smoothstep(0.1, 0.0, length(c - vec2(-0.16, 0.16))) * 0.9;
          a = clamp(ring + fill + glint, 0.0, 1.0);
        }
        gl_FragColor = vec4(vColor, vAlpha * a);
      }`,
  });
}

// Geometría con `capacity` puntos y sus atributos (se rellenan cada fotograma; drawRange = los vivos).
// withShape (prompt 25): añade el atributo `shape` (las partículas de siempre no lo necesitan)
export function createPointsGeometry(capacity, { withShape = false } = {}) {
  const geometry = new THREE.BufferGeometry();
  const attr = (n) => new THREE.BufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attr(3));
  geometry.setAttribute('color', attr(3));
  geometry.setAttribute('alpha', attr(1));
  geometry.setAttribute('size', attr(1));
  if (withShape) geometry.setAttribute('shape', attr(1));
  geometry.setDrawRange(0, 0);
  return geometry;
}
