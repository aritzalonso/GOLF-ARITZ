// Fuente Fredoka (empaquetada con el juego: funciona sin internet) y estilos comunes
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './ui/theme.css';

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '@shared/course/buildCourse.js';
import { createPhysics } from '@shared/physics/createPhysics.js';
import { createHoleRules } from '@shared/rules/holeRules.js';
import hole01 from '@shared/holes/hole01.js';
import { createScene, fitSunToBounds } from './scene.js';
import { createCamera, createFollowCamera, createDebugCamera } from './camera.js';
import { createInput } from './input.js';
import { createCourseView } from './courseView.js';
import { createBallsView } from './ballsView.js';
import { createReadyRing } from './readyRing.js';
import { createFlag } from './flag.js';
import { createEnvironment } from './environment.js';
import { createSkyEnvironment } from './envMap.js';
import { getTheme } from './themes/index.js';
import { QUALITY_PRESETS, loadQuality, saveQuality } from './quality.js';
import { setMaxAnisotropy } from './textures.js';
import { createPutter } from './putter.js';
import { initActions, resetBall } from './actions.js';
import { setupWireframeToggle, setupColliderDebug } from './debug.js';
import { createDebugPanel } from './debugPanel.js';
import { createFpsCounter } from './ui/fpsCounter.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createScorecard } from './ui/scorecard.js';
import { showBigNotice, showSideNotice, scoreTone } from './ui/notices.js';
import { GAME_NAME } from './gameInfo.js';

document.title = GAME_NAME;

// Rapier (el motor de física, en WebAssembly) tiene que cargarse antes de usarlo
await RAPIER.init();
console.log(`Rapier listo (versión ${RAPIER.version()})`);
// La fuente tiene que estar cargada antes de pintar el número del banderín con ella
await document.fonts.load('700 112px Fredoka').catch(() => {});

// Calidad gráfica (la guardada en el navegador o la de settings.js) y tema del hoyo
const quality = loadQuality();
const theme = getTheme(hole01.tema);

const { renderer, scene, sun, sunDirection } = createScene({ theme, antialias: quality.antialias });
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
const input = createInput(renderer.domElement);
// Reflejos del cielo para la bola y el putter
const envMap = createSkyEnvironment(renderer, theme, sunDirection);

// --- Hoyo de prueba y su isla ---

const course = buildCourse(hole01);
scene.add(createCourseView(course, theme));
const holeNumber = Number.parseInt(hole01.id.replace(/\D/g, ''), 10) || 1; // 'hole01' → 1
const flag = course.hole ? createFlag({ position: course.hole.position, number: holeNumber, theme }) : null;
if (flag) scene.add(flag.object);
// La sombra se ajusta al recorrido (y a la bandera, que sobresale por arriba)
const shadowBounds = course.bounds.clone().expandByPoint(course.hole.position.clone().setY(course.hole.position.y + 1.2));
fitSunToBounds(sun, shadowBounds, sunDirection);

const environment = createEnvironment({ scene, renderer, sun, sunDirection, course, theme });
environment.applyQuality(quality);

// --- Física y reglas (de momento en el cliente; en el prompt 6 pasan al servidor) ---

const PLAYER_ID = 'local';
const physics = createPhysics(RAPIER, course);
const rules = createHoleRules(physics, course, hole01, { resetPenalty: false });
rules.addPlayer(PLAYER_ID);
initActions({ rules, playerId: PLAYER_ID });
// Color de cada bola: de momento todas blancas (en el prompt 7, el color de cada jugador)
const ballsView = createBallsView(scene, { envMap, getBallColor: () => 0xffffff });
const readyRing = createReadyRing(scene);

// --- Cámaras ---

const camera = createCamera();
const followCamera = createFollowCamera(camera, course);
const debugCamera = createDebugCamera(camera, renderer.domElement);

// Solo en desarrollo: acceso desde la consola del navegador para probar cosas, por ejemplo
// golf.physics.placeBall('local', { x: 4, y: 0.6, z: -10 })
if (import.meta.env.DEV) window.golf = { rules, physics, course, camera, debugCamera, renderer, scene, envMap };

// --- Golpe, interfaz y depuración ---

let ballState = null; // estado físico de la bola propia en este fotograma
let me = null; // estado del jugador propio según las reglas

const putter = createPutter({
  scene,
  input,
  followCamera,
  getBall: () => ballState && { ...ballState, position: ballsView.getPosition(PLAYER_ID) },
  getMaxShotSpeed: () => physics.params.MAX_SHOT_SPEED,
  canAim: () => !debugCamera.active && me?.status === 'jugando' && !me.respawning,
  envMap,
});

const hud = createHud({ holeNumber, par: hole01.par });
const menu = createMenu({ onPlay: () => input.requestLock() });
const scorecard = createScorecard();
const fps = createFpsCounter();
setupWireframeToggle(scene);
const colliderDebug = setupColliderDebug(scene, physics);
const panel = createDebugPanel({
  physics,
  rules,
  ballId: PLAYER_ID,
  onRestartHole: restartHole,
  onQualityChange: changeQuality,
  onToggle: (visible) => fps.setVisible(visible), // los FPS solo se ven con el panel abierto
});

// Calidad elegida en el panel: se aplica en vivo y se guarda para la próxima vez.
// El antialias no se puede cambiar sin recargar la página
function changeQuality(name) {
  const preset = QUALITY_PRESETS[name];
  environment.applyQuality(preset);
  saveQuality(name);
  if (preset.antialias !== quality.antialias) {
    showSideNotice(`Recarga la página para ${preset.antialias ? 'activar' : 'quitar'} el antialias`, { icon: 'info' });
  }
}

// --- Fin de hoyo (temporal: en el prompt 9 llegará el marcador de verdad) ---

const SCORECARD_DELAY_MS = 2500;
let scorecardTimer = null;

function scheduleScorecard(result) {
  clearTimeout(scorecardTimer);
  scorecardTimer = setTimeout(() => scorecard.show({ holeNumber, par: hole01.par, ...result }), SCORECARD_DELAY_MS);
}

function restartHole() {
  clearTimeout(scorecardTimer);
  scorecard.hide();
  putter.cancel();
  rules.restartHole();
  followCamera.snap();
}

// --- Reacción a los eventos de las reglas ---

const OUT_REASONS = {
  caida: 'La bola se ha caído',
  pared: 'Se ha quedado sobre una pared',
  agua: '¡Al agua!',
  'zona-fuera': 'Zona prohibida',
  terreno: 'Fuera del recorrido',
  atascada: 'La bola no se paraba',
};
const strokesText = (n) => `${n} ${n === 1 ? 'golpe' : 'golpes'}`;

function handleRulesEvent(event) {
  if (event.id !== PLAYER_ID) return; // con más jugadores, aquí irán los avisos laterales

  switch (event.type) {
    case 'fuera':
      putter.cancel();
      showBigNotice('Fuera de límites', OUT_REASONS[event.reason] ?? '', 'red');
      if (event.penalty) showSideNotice('+1 golpe de penalización', { icon: 'warning', tone: 'red' });
      break;

    case 'reaparecida':
      putter.cancel();
      followCamera.snap(); // la cámara salta a la bola, sin viajar desde donde cayó
      if (event.cause === 'reinicio') {
        showSideNotice(event.penalty ? 'Bola reiniciada (+1 golpe)' : 'Bola reiniciada', {
          icon: 'reset',
          tone: event.penalty ? 'orange' : 'blue',
        });
      }
      break;

    case 'embocada': {
      // Con exclamación si es hoyo en uno o va a par o mejor: "¡Birdie!", pero "Bogey"
      const good = event.strokes === 1 || event.strokes <= event.par;
      const tone = scoreTone(event.term);
      showBigNotice(good ? `¡${event.term}!` : event.term, strokesText(event.strokes), tone);
      scheduleScorecard({ strokes: event.strokes, term: event.term, tone });
      break;
    }

    case 'maximo':
      showBigNotice('Golpes máximos', strokesText(event.strokes), 'red');
      scheduleScorecard({ strokes: event.strokes, term: 'Máximo', tone: 'red' });
      break;
  }
}

// F4: alterna la cámara de depuración (OrbitControls, con el cursor libre)
function toggleDebugCamera() {
  if (debugCamera.active) {
    debugCamera.deactivate();
    input.setLockAllowed(true);
  } else {
    putter.cancel();
    input.setLockAllowed(false);
    debugCamera.activate(ballsView.getPosition(PLAYER_ID) ?? course.spawn);
  }
  console.log(`Cámara de depuración: ${debugCamera.active ? 'activada' : 'desactivada'}`);
}

// --- Adaptarse al tamaño de la ventana ---

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Bucle principal ---

const timer = new THREE.Timer();
let elapsed = 0;

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  const delta = timer.getDelta();
  elapsed += delta;
  input.beginFrame();

  // Teclas
  if (input.keyPressed('KeyR')) resetBall(); // si está en espera (1 s) simplemente no hace nada
  if (input.keyPressed('KeyH')) hud.toggleHelp();
  if (input.keyPressed('Enter') && scorecard.visible) restartHole();
  if (input.keyPressed('F4')) toggleDebugCamera();

  // Física + reglas, y sus eventos
  const alpha = rules.step(delta);
  for (const event of rules.drainEvents()) handleRulesEvent(event);
  me = rules.getPlayers().find((p) => p.id === PLAYER_ID) ?? null;
  const states = physics.getState();
  ballsView.update(states, alpha);
  ballState = states.find((s) => s.id === PLAYER_ID) ?? null;

  // El palo va antes que la cámara: si empieza a apuntar, la congela en este mismo fotograma
  putter.update(delta);

  if (debugCamera.active) debugCamera.update();
  else followCamera.update(delta, input, ballsView.getPosition(PLAYER_ID));

  // Anillo de "lista para golpear": bola parada, en juego y sin el palo en marcha
  const ready = Boolean(ballState?.stopped) && me?.status === 'jugando' && !me.respawning && !putter.busy;
  readyRing.update(delta, ballsView.getPosition(PLAYER_ID), ready);

  // Interfaz: el menú sale siempre que el cursor está libre (salvo con la cámara F4)
  const playing = input.locked && !debugCamera.active;
  menu.update({ visible: !input.locked && !debugCamera.active });
  hud.update({
    locked: input.locked,
    playing: playing || debugCamera.active,
    power: putter.power,
    strokeCount: me?.strokes ?? 0,
    maxStrokes: me?.maxStrokes ?? rules.config.maxStrokes,
  });
  panel.update(states);
  colliderDebug.update();
  environment.update(delta, camera);
  flag?.update(elapsed);
  renderer.render(scene, camera);
  // Draw calls del fotograma recién dibujado (incluye el dibujo del mapa de sombras)
  fps.update(delta, renderer.info.render.calls);
});
