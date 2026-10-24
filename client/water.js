// Agua alrededor de la isla: un plano grande con un shader sencillo.
// - Color según la profundidad: turquesa junto a la costa, azul oscuro mar adentro.
// - Ondas animadas suaves (solo en la iluminación, el plano es plano) y brillos del sol.
// Sin física: si la bola cae al agua, antes toca el terreno del fondo y sale de límites.

import * as THREE from 'three';

const SIZE = 1200;

export function createWater(theme, terrain, sunDirection) {
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color(theme.water.shallow) },
        uDeep: { value: new THREE.Color(theme.water.deep) },
        uSunColor: { value: new THREE.Color(theme.light.sunColor) },
        uSunDirection: { value: sunDirection.clone() },
        uCenter: { value: new THREE.Vector2(terrain.center.x, terrain.center.z) },
        uRadii: { value: new THREE.Vector2(terrain.radii.x, terrain.radii.z) },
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
      uniform vec3 uSunColor;
      uniform vec3 uSunDirection;
      uniform vec2 uCenter;
      uniform vec2 uRadii;
      varying vec3 vWorld;

      void main() {
        // Profundidad aproximada: distancia a la costa (elipse de la isla). 1 ≈ costa
        float coast = length((vWorld.xz - uCenter) / uRadii);
        float deep = smoothstep(0.9, 1.7, coast);
        vec3 color = mix(uShallow, uDeep, deep);

        // Ondas: varias capas de senos que inclinan la normal y se mueven con el tiempo.
        // Se suavizan con la distancia: de lejos, ondas tan finas formarían un patrón de bandas
        vec2 p = vWorld.xz;
        float t = uTime;
        float distance = length(cameraPosition - vWorld);
        float waves = 1.0 - smoothstep(15.0, 90.0, distance);
        vec3 normal = normalize(vec3(
          (sin(p.x * 0.9 + t * 1.1 + p.y * 0.3) * 0.06 + sin(p.y * 1.7 - t * 1.4 + p.x * 0.6) * 0.04 + sin((p.x + p.y) * 3.1 + t * 2.1) * 0.02) * waves,
          1.0,
          (cos(p.y * 1.1 + t * 0.9 - p.x * 0.4) * 0.06 + cos(p.x * 1.5 - t * 1.2) * 0.04 + cos((p.x - p.y) * 2.9 - t * 1.8) * 0.02) * waves
        ));

        vec3 toCamera = normalize(cameraPosition - vWorld);
        vec3 halfway = normalize(normalize(uSunDirection) + toCamera);
        float sparkle = pow(max(dot(normal, halfway), 0.0), 220.0) * waves;
        float fresnel = pow(1.0 - max(toCamera.y, 0.0), 5.0);

        color = mix(color, vec3(0.8, 0.92, 1.0), fresnel * 0.3); // reflejo del cielo al mirar de lado
        color += uSunColor * sparkle * 1.4;
        // Junto a la costa es transparente (se ve la arena del fondo); mar adentro, opaca
        float alpha = mix(0.55, 1.0, smoothstep(0.88, 1.3, coast));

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
