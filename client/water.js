// Agua alrededor de la isla: un plano grande con un shader (waterShading.js).
// - Profundidad real: el mapa del océano (shoreMap.js) guarda cuánto por debajo del nivel del mar
//   queda el terreno. Turquesa y transparente junto a la costa, azul oscuro mar adentro.
// - Espuma en la costa de verdad (donde el terreno sale del agua), olas con normales animadas,
//   reflejo del cielo y brillos del sol.
// Sin física: si la bola cae al agua, antes toca el terreno del fondo y sale de límites.

import * as THREE from 'three';
import { createOceanShoreMap } from './shoreMap.js';
import { createWaterUniforms, WATER_VERTEX, WATER_COMMON, FOAM_COLOR } from './waterShading.js';

const SIZE = 1200;

// course: el recorrido de buildCourse (para su terreno y sus partes)
export function createWater(theme, course, sunDirection) {
  const terrain = course.terrain;
  const shore = createOceanShoreMap(course);
  const material = new THREE.ShaderMaterial({
    uniforms: createWaterUniforms(theme, sunDirection, shore),
    vertexShader: WATER_VERTEX,
    fragmentShader: /* glsl */ `
      ${WATER_COMMON}
      void main() {
        vec2 p = vWorld.xz;
        vec3 view = normalize(cameraPosition - vWorld);
        float depth = shoreValue(p) * uShoreRange; // metros por debajo del nivel del mar (0 = costa)
        float distance = length(cameraPosition - vWorld);
        float detail = 1.0 - smoothstep(15.0, 90.0, distance);
        vec3 normal = waterNormal(p, detail);

        vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 2.4, depth));
        vec3 color = waterSurface(body, normal, view);
        // Espuma: en la costa la profundidad crece despacio, así que la franja se mide en profundidad
        // y se convierte a una distancia parecida a la de las piscinas
        color = mix(color, ${FOAM_COLOR}, shoreFoam(depth * 2.2, p) * 0.9 * detail);
        // Junto a la costa es transparente (se ve la arena del fondo); mar adentro, opaca
        float alpha = mix(0.5, 1.0, smoothstep(0.04, 0.9, depth));

        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true,
  });

  const geometry = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(terrain.center.x, terrain.waterLevel, terrain.center.z);
  mesh.receiveShadow = false;

  return {
    object: mesh,
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}
