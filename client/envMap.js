// Mapa de entorno para los reflejos de la bola y el putter (metal, barniz).
// Se genera a partir de nuestro propio cielo y un suelo verde, sin imágenes externas:
// PMREMGenerator "fotografía" esa mini escena en todas direcciones y la prepara para reflejos.
// Solo lo usan algunos materiales (no toda la escena), para no cambiar el aspecto del mundo.

import * as THREE from 'three';
import { createSky } from './sky.js';

export function createSkyEnvironment(renderer, theme, sunDirection) {
  const envScene = new THREE.Scene();
  envScene.add(createSky(theme, sunDirection).object);

  // Suelo lejano verde oscuro y apagado: el reflejo de abajo sugiere césped sin teñir de verde
  // el metal (con un verde vivo, el putter parecía de plástico verde)
  const groundColor = new THREE.Color(theme.terrain.grass).lerp(new THREE.Color(0x56605a), 0.6).multiplyScalar(0.55);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: groundColor }),
  );
  ground.position.y = -2;
  envScene.add(ground);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0, 0.1, 1000);
  pmrem.dispose();
  return target.texture;
}
