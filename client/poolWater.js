// Agua de las piezas 'agua' (lagos y estanques del recorrido): un shader sencillo con los colores
// del agua del tema, ondas animadas en la iluminación, reflejo del cielo en los bordes de las
// ondas y brillos del sol. Es opaca (más barata y sin problemas de orden de dibujo).

import * as THREE from 'three';

export function createPoolWaterMaterial(theme, sunDirection) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color(theme.water.shallow) },
        uDeep: { value: new THREE.Color(theme.water.deep) },
        uSky: { value: new THREE.Color(theme.sky.horizon) },
        uSunColor: { value: new THREE.Color(theme.light.sunColor) },
        uSunDirection: { value: sunDirection.clone().normalize() },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uSunColor;
      uniform vec3 uSunDirection;
      varying vec3 vWorld;

      // Normal de las ondas: suma de unas cuantas ondas que se cruzan
      vec3 waveNormal(vec2 p) {
        float t = uTime;
        vec2 d = vec2(0.0);
        d += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 4.0 + t * 1.6) * 0.06;
        d += vec2(-0.5, 0.9) * cos(dot(p, vec2(-0.5, 0.9)) * 6.5 + t * 2.1) * 0.04;
        d += vec2(0.9, -0.3) * cos(dot(p, vec2(0.9, -0.3)) * 9.0 - t * 2.7) * 0.025;
        return normalize(vec3(-d.x, 1.0, -d.y));
      }

      void main() {
        vec3 n = waveNormal(vWorld.xz);
        vec3 view = normalize(cameraPosition - vWorld);
        // Más oscura en el centro de las ondas, más clara (cielo) donde la onda se inclina
        float fresnel = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        vec3 color = mix(uDeep, uShallow, 0.55 + 0.45 * n.x);
        color = mix(color, uSky, fresnel * 0.6);
        // Brillos del sol
        vec3 halfway = normalize(uSunDirection + view);
        float sparkle = pow(max(dot(n, halfway), 0.0), 180.0);
        color += uSunColor * sparkle * 1.5;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    fog: true,
  });
}
