// Material de la roca de los acantilados con proyección TRIPLANAR.
//
// La roca no tiene coordenadas de textura (UV): solo un color por triángulo (los estratos). Con una
// UV normal, una pared vertical estiraría la textura. En triplanar se proyecta desde los tres ejes
// (X, Y, Z) con la posición del mundo y se mezcla según hacia dónde mira cada cara, así el detalle
// mide lo mismo en suelos, paredes y salientes.
// - color: la textura (en gris) oscurece o aclara el color del estrato;
// - relieve: mapa de normales mezclado con la técnica "whiteout" (Ben Golus).
// Se añade a MeshStandardMaterial con onBeforeCompile, así conserva luces, sombras y niebla.

import * as THREE from 'three';
import { rockMaps, ROCK_TILE } from './rock.js';

export function createRockMaterial({ bump = 1 } = {}) {
  const { map, normalMap } = rockMaps();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRockMap = { value: map };
    shader.uniforms.uRockNormal = { value: normalMap };
    shader.uniforms.uRockScale = { value: 1 / ROCK_TILE };
    shader.uniforms.uRockBump = { value: bump };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTriNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTriPos;
        varying vec3 vTriNormal;
        uniform sampler2D uRockMap;
        uniform sampler2D uRockNormal;
        uniform float uRockScale;
        uniform float uRockBump;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Triplanar: peso de cada eje según hacia dónde mira la cara (elevado a 4 para que casi no se mezclen)
        vec3 triBlend = pow(abs(vTriNormal), vec3(4.0));
        triBlend /= (triBlend.x + triBlend.y + triBlend.z);
        vec3 triP = vTriPos * uRockScale;
        float rockTone = texture2D(uRockMap, triP.zy).r * triBlend.x
                       + texture2D(uRockMap, triP.xz).r * triBlend.y
                       + texture2D(uRockMap, triP.xy).r * triBlend.z;
        diffuseColor.rgb *= mix(0.55, 1.35, clamp((rockTone - 0.25) / 0.6, 0.0, 1.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 wn = normalize(vTriNormal);
          vec3 tx = texture2D(uRockNormal, triP.zy).xyz * 2.0 - 1.0;
          vec3 ty = texture2D(uRockNormal, triP.xz).xyz * 2.0 - 1.0;
          vec3 tz = texture2D(uRockNormal, triP.xy).xyz * 2.0 - 1.0;
          tx = vec3(tx.xy + wn.zy, abs(tx.z) * wn.x);
          ty = vec3(ty.xy + wn.xz, abs(ty.z) * wn.y);
          tz = vec3(tz.xy + wn.xy, abs(tz.z) * wn.z);
          vec3 bumped = normalize(tx.zyx * triBlend.x + ty.xzy * triBlend.y + tz.xyz * triBlend.z);
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(bumped, 0.0)).xyz), uRockBump));
        }`,
      );
  };
  // Un programa propio (distinto al de los demás MeshStandardMaterial)
  material.customProgramCacheKey = () => 'rock-triplanar-1';
  return material;
}
