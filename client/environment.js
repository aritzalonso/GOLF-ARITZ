// Ambiente alrededor del recorrido: niebla, cielo, nubes, agua y vegetación.
// También aplica la calidad gráfica (casi todo en vivo).

import * as THREE from 'three';
import { createSky, createClouds } from './sky.js';
import { createWater } from './water.js';
import { createVegetation } from './vegetation.js';

// scene: la escena (para la niebla); root: el grupo donde se añaden los objetos (el del mundo)
export function createEnvironment({ scene, root = scene, renderer, sun, sunDirection, course, theme }) {
  // Niebla del color del horizonte: da profundidad y esconde el final del mar
  scene.fog = new THREE.Fog(theme.sky.horizon, theme.fog.near, theme.fog.far);

  const sky = createSky(theme, sunDirection);
  const clouds = createClouds(theme, course.terrain.center);
  const water = createWater(theme, course.terrain, sunDirection);
  const vegetation = createVegetation(theme, course.terrain, course.bounds);
  root.add(sky.object, clouds.object, water.object, vegetation.object);

  let time = 0;

  return {
    update(dt, camera) {
      time += dt;
      sky.update(camera);
      clouds.update(dt);
      water.update(time);
    },

    // preset: uno de QUALITY_PRESETS (quality.js)
    applyQuality(preset) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (sun.shadow.mapSize.x !== preset.shadowMapSize) {
        sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
        // El mapa de sombras se vuelve a crear con el nuevo tamaño en el siguiente fotograma
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.radius = preset.shadowRadius;
      vegetation.setDensity(preset.vegetation);
      clouds.setCount(preset.clouds);
    },
  };
}
