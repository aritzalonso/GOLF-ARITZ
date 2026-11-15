// Agua de las piezas 'agua' (lagos y estanques del recorrido). Es opaca (más barata y sin problemas
// de orden de dibujo con los tubos). Aspecto (waterShading.js):
// - color según la profundidad: clara junto a las orillas, paredes y pilares, y más oscura hacia el
//   centro (con el mapa de orilla de shoreMap.js);
// - olas con normales animadas, reflejo del cielo y brillos del sol;
// - espuma alrededor de todo lo que toca el agua.

import * as THREE from 'three';
import { createWaterUniforms, WATER_VERTEX, WATER_COMMON, FOAM_COLOR } from './waterShading.js';

// shore: el mapa de orilla de las piscinas (createPoolShoreMap)
export function createPoolWaterMaterial(theme, sunDirection, shore) {
  return new THREE.ShaderMaterial({
    uniforms: createWaterUniforms(theme, sunDirection, shore),
    vertexShader: WATER_VERTEX,
    fragmentShader: /* glsl */ `
      ${WATER_COMMON}
      void main() {
        vec2 p = vWorld.xz;
        vec3 view = normalize(cameraPosition - vWorld);
        float shore = shoreValue(p) * uShoreRange; // metros hasta lo más cercano que toca el agua
        float detail = 1.0 - smoothstep(20.0, 80.0, length(cameraPosition - vWorld));
        vec3 normal = waterNormal(p, detail);

        // Color: poco profundo junto a lo que la rodea y más oscuro hacia el centro
        vec3 body = mix(uShallow, uDeep, smoothstep(0.05, 1.1, shore) * 0.9);
        body *= 0.92 + 0.16 * (normal.x * 0.5 + 0.5); // las olas aclaran y oscurecen un poco
        vec3 color = waterSurface(body, normal, view);
        color = mix(color, ${FOAM_COLOR}, shoreFoam(shore, p) * 0.92);

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    fog: true,
  });
}
