// Lo que comparten los dos shaders de agua (piscinas y océano): uniforms, vértices y las funciones
// de GLSL que dan el aspecto (olas con normales animadas, reflejo del cielo, espuma de orilla).

import * as THREE from 'three';
import { waterNormalMap } from './textures/waterNormal.js';

// shore: { texture, origin, size, range } de shoreMap.js (o null: sin orilla, todo profundo)
export function createWaterUniforms(theme, sunDirection, shore) {
  return THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(theme.water.shallow) },
      uDeep: { value: new THREE.Color(theme.water.deep) },
      uZenith: { value: new THREE.Color(theme.sky.zenith) },
      uHorizon: { value: new THREE.Color(theme.sky.horizon) },
      uSunColor: { value: new THREE.Color(theme.light.sunColor) },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uWaveNormal: { value: waterNormalMap() },
      uShore: { value: shore?.texture ?? null },
      uShoreOrigin: { value: shore?.origin ?? new THREE.Vector2() },
      uShoreSize: { value: shore?.size ?? new THREE.Vector2(1, 1) },
      uShoreRange: { value: shore?.range ?? 1 },
      uHasShore: { value: shore ? 1 : 0 },
    },
  ]);
}

export const WATER_VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

// Declaraciones y funciones comunes del fragment shader
export const WATER_COMMON = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  uniform sampler2D uWaveNormal;
  uniform sampler2D uShore;
  uniform vec2 uShoreOrigin;
  uniform vec2 uShoreSize;
  uniform float uShoreRange;
  uniform float uHasShore;
  varying vec3 vWorld;

  // Valor del mapa de orilla (0..1) en este punto del mundo; fuera del mapa o sin mapa: 1 (profundo)
  float shoreValue(vec2 p) {
    if (uHasShore < 0.5) return 1.0;
    vec2 uv = (p - uShoreOrigin) / uShoreSize;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    return mix(1.0, texture2D(uShore, uv).r, inside);
  }

  // Normal de las olas: tres capas del mismo mapa a distinta escala y velocidad. 'detail' (0..1)
  // las apaga con la distancia (de lejos, olas tan finas formarían un patrón de bandas)
  vec3 waterNormal(vec2 p, float detail) {
    vec2 a = texture2D(uWaveNormal, p * 0.32 + vec2(uTime * 0.025, uTime * 0.018)).xy * 2.0 - 1.0;
    vec2 b = texture2D(uWaveNormal, p * 0.83 + vec2(-uTime * 0.04, uTime * 0.027)).xy * 2.0 - 1.0;
    vec2 c = texture2D(uWaveNormal, p * 1.9 + vec2(uTime * 0.05, -uTime * 0.06)).xy * 2.0 - 1.0;
    vec2 slope = (a * 0.55 + b * 0.35 + c * 0.2) * detail * 1.8;
    return normalize(vec3(slope.x, 1.0, slope.y));
  }

  // Color del cielo en una dirección: el mismo degradado y halo del sol que la cúpula del cielo
  vec3 skyReflection(vec3 dir) {
    float height = clamp(dir.y, 0.0, 1.0);
    vec3 sky = mix(uHorizon, uZenith, pow(height, 0.55));
    float toSun = max(dot(dir, uSunDirection), 0.0);
    return sky + uSunColor * (pow(toSun, 90.0) * 0.35 + pow(toSun, 8.0) * 0.08);
  }

  // Espuma: una franja pegada a la orilla con borde irregular y otra línea fina que va y viene.
  // shoreDist: distancia (m) hasta lo que toca el agua; 0 = justo en la orilla
  float shoreFoam(float shoreDist, vec2 p) {
    float noiseA = texture2D(uWaveNormal, p * 0.7 + vec2(uTime * 0.02, 0.0)).x;
    float noiseB = texture2D(uWaveNormal, p * 1.7 - vec2(0.0, uTime * 0.03)).y;
    float pulse = 0.5 + 0.5 * sin(uTime * 1.3 + shoreDist * 9.0 + noiseA * 6.0);
    float band = 1.0 - smoothstep(0.07, 0.2 + 0.32 * (noiseA - 0.4), shoreDist);
    float lineAt = 0.26 + 0.08 * pulse;
    float line = (1.0 - smoothstep(0.0, 0.035, abs(shoreDist - lineAt))) * smoothstep(0.42, 0.6, noiseB);
    return clamp(band + line * 0.8, 0.0, 1.0);
  }

  // Reflejo y brillos del sol sobre un color de agua. Devuelve el color final (antes del tone mapping)
  vec3 waterSurface(vec3 body, vec3 normal, vec3 view) {
    float cosView = max(dot(normal, view), 0.0);
    vec3 reflected = reflect(-view, normal);
    reflected.y = abs(reflected.y); // el agua no refleja "el suelo"
    float fresnel = clamp(0.1 + 0.9 * pow(1.0 - cosView, 4.0), 0.0, 1.0);
    vec3 color = mix(body, skyReflection(normalize(reflected)), fresnel * 0.85);
    vec3 halfway = normalize(uSunDirection + view);
    color += uSunColor * pow(max(dot(normal, halfway), 0.0), 200.0) * 1.5;
    return color;
  }
`;

export const FOAM_COLOR = 'vec3(0.96, 0.99, 1.0)';
