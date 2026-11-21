// "Mundo" de un hoyo: todo lo 3D que depende del hoyo y de su tema, colgado de un único grupo
// (root) para poder montarlo y desmontarlo entero, por ejemplo si al reconectar el servidor
// está jugando otro hoyo.
//
// Contiene: luces, recorrido e isla, cielo, agua, vegetación, bandera, bolas, anillo de "lista",
// putter, cámara de seguimiento y la vista de colisionadores (F3).

import * as THREE from 'three';
import { buildCourse } from '@shared/course/buildCourse.js';
import { createLights, fitSunToBounds } from './scene.js';
import { createCourseView } from './courseView.js';
import { createHoleMarks } from './holeMarks.js';
import { createObstaclesView } from './obstaclesView.js';
import { createObstacleEffects } from './obstacleEffects.js';
import { createFlag } from './flag.js';
import { createEnvironment } from './environment.js';
import { createSkyEnvironment } from './envMap.js';
import { createBallsView } from './ballsView.js';
import { createReadyRing } from './readyRing.js';
import { createFollowCamera } from './camera.js';
import { createPutter } from './putter.js';
import { createColliderView } from './debug.js';
import { getTheme } from './themes/index.js';
import { createRoofFade } from './roofFade.js';
import { createHoleDecor } from './holeDecor.js';

// putterOptions: { input, getBall, getMaxShotSpeed, canAim } (ver putter.js)
// themeName: para ver el hoyo con otro tema (solo desarrollo: golf.tema); si no, el del hoyo
export function createWorld({ scene, renderer, camera, holeData, quality, getBallColor, putterOptions, themeName = null }) {
  const theme = getTheme(themeName ?? holeData.tema);
  const root = new THREE.Group();
  scene.add(root);
  renderer.toneMappingExposure = theme.light.exposure;

  const { lights, sun, sunDirection } = createLights(theme);
  root.add(lights);
  const envMap = createSkyEnvironment(renderer, theme, sunDirection); // reflejos de bola y putter

  // Recorrido, bandera e isla
  const course = buildCourse(holeData);
  const courseView = createCourseView(course, theme, { sunDirection });
  root.add(courseView);
  const roofFade = createRoofFade(courseView.userData.roofs); // arco y túnel (prompt 15)
  root.add(createHoleMarks(holeData.marcas)); // marcas de medida (laboratorio)
  const decor = createHoleDecor(holeData, course, theme); // torres, estandartes y antorchas (prompt 16a)
  root.add(decor.object);
  const obstaclesView = createObstaclesView(course.obstacles, theme);
  root.add(obstaclesView.object);
  const effects = createObstacleEffects({ root, obstacles: course.obstacles, view: obstaclesView });
  const holeNumber = Number.parseInt(holeData.id.replace(/\D/g, ''), 10) || 1; // 'hole01' → 1
  const flag = course.hole ? createFlag({ position: course.hole.position, number: holeNumber, theme }) : null;
  if (flag) root.add(flag.object);
  // La sombra se ajusta al recorrido (y a la bandera, que sobresale por arriba)
  const shadowBounds = course.bounds.clone();
  if (course.hole) shadowBounds.expandByPoint(course.hole.position.clone().setY(course.hole.position.y + 1.2));
  fitSunToBounds(sun, shadowBounds, sunDirection);

  const environment = createEnvironment({ scene, root, renderer, sun, sunDirection, course, theme });
  environment.applyQuality(quality);

  // Bolas, anillo, cámara y palo
  // Prompt 17a: en los temas oscuros, la bola brilla, el anillo y la flecha se ven más (theme.visibility)
  const { visibility } = theme;
  const ballsView = createBallsView(root, { envMap, getBallColor, visibility });
  const readyRing = createReadyRing(root, { opacity: visibility.ringOpacity });
  const followCamera = createFollowCamera(camera, course);
  const putter = createPutter({ scene: root, followCamera, envMap, arrowGlow: visibility.arrowGlow, ...putterOptions });
  const colliders = createColliderView(course);
  root.add(colliders.object);

  let elapsed = 0;

  return {
    holeData,
    themeName,
    holeNumber,
    course,
    theme,
    ballsView,
    readyRing,
    followCamera,
    putter,
    applyQuality: (preset) => environment.applyQuality(preset),

    // holeTime: tiempo del hoyo en el instante que se dibuja (el de las bolas), para los obstáculos
    update(dt, holeTime) {
      elapsed += dt;
      environment.update(dt, camera);
      flag?.update(elapsed);
      courseView.userData.update(elapsed);
      roofFade.update(dt, camera, followCamera.target);
      decor.update(elapsed);
      if (holeTime !== null) {
        obstaclesView.update(holeTime);
        effects.update(holeTime);
        colliders.update(holeTime);
      }
    },

    // Un obstáculo ha actuado (o salpicadura): efecto visual (empieza cuando el dibujo llega a su t)
    onObstacleEvent: (event) => effects.onEvent(event),

    // Quita todo de la escena y libera la memoria de la tarjeta gráfica
    dispose() {
      putter.cancel();
      colliders.dispose();
      scene.remove(root);
      root.traverse((object) => {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material?.dispose();
      });
      sun.shadow.map?.dispose();
      envMap.dispose();
      scene.fog = null;
    },
  };
}
