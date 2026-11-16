// Ambiente alrededor del recorrido: niebla, cielo, nubes, agua y vegetación.
// También aplica la calidad gráfica (casi todo en vivo).

import * as THREE from 'three';
import { createSky, createClouds } from './sky.js';
import { createWater } from './water.js';
import { createVegetation } from './vegetation.js';
import { createEnclosure } from './enclosure.js';

const BIG_HOLE = 30; // m: a partir de aquí, un hoyo es "grande" para la sombra

// scene: la escena (para la niebla); root: el grupo donde se añaden los objetos (el del mundo)
export function createEnvironment({ scene, root = scene, renderer, sun, sunDirection, course, theme }) {
  // Niebla del color del horizonte: da profundidad y esconde el final del mar
  scene.fog = new THREE.Fog(theme.sky.horizon, theme.fog.near, theme.fog.far);

  const sky = createSky(theme, sunDirection);
  const clouds = createClouds(theme, course.terrain.center);
  const water = createWater(theme, course, sunDirection);
  const vegetation = createVegetation(theme, course.terrain, course.bounds);
  const enclosure = createEnclosure(course, theme); // muros y antorchas de las mazmorras (prompt 15)
  root.add(sky.object, clouds.object, water.object, vegetation.object, enclosure.object);
  // Dentro de un recinto (mazmorras) no hay mar: se vería por encima de los muros desde arriba
  if (theme.enclosure) water.object.visible = false;

  let time = 0;
  // En un hoyo grande la sombra se reparte por más metros y se ve borrosa: en calidad media y alta
  // el mapa de sombras sube un escalón (como mucho 4096)
  const size = course.bounds.getSize(new THREE.Vector3());
  const bigHole = Math.max(size.x, size.z) > BIG_HOLE;
  const shadowSizeFor = (preset) => (bigHole && preset.shadowMapSize >= 2048 ? Math.min(preset.shadowMapSize * 2, 4096) : preset.shadowMapSize);

  return {
    update(dt, camera) {
      time += dt;
      sky.update(camera);
      clouds.update(dt);
      water.update(time);
      enclosure.update(time);
    },

    // preset: uno de QUALITY_PRESETS (quality.js)
    applyQuality(preset) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
      renderer.setSize(window.innerWidth, window.innerHeight);
      const shadowSize = shadowSizeFor(preset);
      if (sun.shadow.mapSize.x !== shadowSize) {
        sun.shadow.mapSize.set(shadowSize, shadowSize);
        // El mapa de sombras se vuelve a crear con el nuevo tamaño en el siguiente fotograma
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.radius = preset.shadowRadius;
      vegetation.setDensity(preset.vegetation);
      // El tema dice qué parte de las nubes se ven (en las mazmorras, ninguna)
      clouds.setCount(Math.round(preset.clouds * theme.clouds.amount));
    },
  };
}
