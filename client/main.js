// Punto de entrada del cliente. La física y las reglas están en el servidor: aquí solo se
// envían los golpes y se dibuja lo que cuenta el servidor (instantáneas interpoladas y eventos).

// Fuente Fredoka (empaquetada con el juego: funciona sin internet) y estilos comunes
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './ui/theme.css';

import * as THREE from 'three';
import { HOLES, getHole } from '@shared/holes/index.js';
import { C2S } from '@shared/protocol.js';
import { MAX_SHOT_SPEED } from '@shared/constants.js';
import { createRenderer } from './scene.js';
import { createCamera, createDebugCamera } from './camera.js';
import { createInput } from './input.js';
import { createWorld } from './world.js';
import { paletteColor } from './ballsView.js';
import { createNetwork } from './network.js';
import { createSnapshotBuffer } from './snapshotBuffer.js';
import { QUALITY_PRESETS, loadQuality, saveQuality } from './quality.js';
import { setMaxAnisotropy } from './textures.js';
import { settings } from './settings.js';
import { initActions, sendShot, resetBall, replayHole } from './actions.js';
import { setupWireframeToggle, setupColliderToggle } from './debug.js';
import { createDebugPanel } from './debugPanel.js';
import { createFpsCounter } from './ui/fpsCounter.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createScorecard } from './ui/scorecard.js';
import { createConnectionNotice } from './ui/connection.js';
import { showBigNotice, showSideNotice, scoreTone } from './ui/notices.js';
import { GAME_NAME } from './gameInfo.js';

document.title = GAME_NAME;
// La fuente tiene que estar cargada antes de pintar el número del banderín con ella
await document.fonts.load('700 112px Fredoka').catch(() => {});

// --- Lo que no depende del hoyo: renderizador, cámara, entrada e interfaz ---

const quality = loadQuality();
const renderer = createRenderer({ antialias: quality.antialias });
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
const camera = createCamera();
const debugCamera = createDebugCamera(camera, renderer.domElement);
const input = createInput(renderer.domElement);

const hud = createHud();
const menu = createMenu({ onPlay: () => input.requestLock() });
const scorecard = createScorecard();
const connection = createConnectionNotice();
const fps = createFpsCounter();
setupWireframeToggle(scene);
setupColliderToggle();
connection.show('Conectando con el servidor…');

// --- Estado que llega del servidor ---

let world = null; // mundo 3D del hoyo actual
let myId = null;
let players = new Map(); // id → { number, strokes, maxStrokes, status, respawning }
let config = { maxStrokes: 15, resetPenalty: false };
let me = null; // tu jugador
let myBall = null; // tu bola interpolada en este fotograma
let lastTeleports = null; // para notar cuándo tu bola salta (y que la cámara salte con ella)
let lastShotStats = null; // medidas de tu último golpe (solo llegan en desarrollo)
const buffer = createSnapshotBuffer();

// Golpe enviado pero aún no visto en pantalla: mientras, no se puede volver a apuntar
let shotPending = false;
let shotPendingSince = 0;
const SHOT_PENDING_TIMEOUT = 600; // ms (si el servidor lo rechaza, pasado este tiempo se libera)

const network = createNetwork({
  onWelcome: handleWelcome,
  onSnapshot: (snapshot) => buffer.push(snapshot),
  onEvent: handleRulesEvent,
  onPlayers: setPlayers,
  onShotStats: (stats) => {
    // Solo en desarrollo: medidas de tu último golpe (panel F1 → Laboratorio, y golf.ultimoGolpe)
    lastShotStats = stats;
    panel.setShotStats(stats);
  },
  onDisconnect: () => {
    world?.putter.cancel();
    connection.show('Reconectando…');
  },
});

initActions({
  network,
  onShot: () => {
    shotPending = true;
    shotPendingSince = performance.now();
  },
});

const getBallColor = (id) => paletteColor(players.get(id)?.number);
const playerLabel = (id) => `Jugador ${players.get(id)?.number ?? '?'}`;

function setPlayers(list) {
  players = new Map(list.map((p) => [p.id, p]));
  me = players.get(myId) ?? null;
}

// Bienvenida: al conectar (y al reconectar) el servidor manda todo el estado actual
function handleWelcome(welcome) {
  myId = welcome.you;
  config = welcome.config;
  const holeData = getHole(welcome.holeId);
  if (!holeData) {
    connection.show(`El servidor juega un hoyo desconocido ("${welcome.holeId}")`);
    return;
  }
  if (!world || world.holeData.id !== holeData.id) {
    world?.dispose();
    world = createWorld({
      scene,
      renderer,
      camera,
      holeData,
      quality: QUALITY_PRESETS[settings.QUALITY],
      getBallColor,
      putterOptions: {
        input,
        getBall: () => (myBall && world ? { ...myBall, stopped: myBall.parada, holed: myBall.embocada, position: world.ballsView.getPosition(myId) } : null),
        // El máximo que acepta el servidor (si en el panel se cambia, se usa el nuevo)
        getMaxShotSpeed: () => panel.physicsParams.MAX_SHOT_SPEED ?? MAX_SHOT_SPEED,
        canAim: () => canAim(),
      },
    });
  } else {
    world.putter.cancel();
    world.ballsView.clear();
  }
  buffer.reset();
  buffer.push(welcome.snapshot);
  setPlayers(welcome.players);
  lastTeleports = null;
  shotPending = false;
  clearTimeout(scorecardTimer);
  scorecard.hide();
  hud.setHole(world.holeNumber, holeData.par);
  panel.setServerState(welcome);
  panel.setHole(holeData);
  world.followCamera.snap();
  connection.hide();
}

// ¿Puedes apuntar? Tu bola parada, no embocada ni oculta, jugando y sin un golpe en camino
function canAim() {
  return Boolean(
    myBall?.parada && !myBall.embocada && !myBall.oculta && me?.status === 'jugando' && !me.respawning && !shotPending && !debugCamera.active,
  );
}

// --- Interfaz y depuración ---

const panel = createDebugPanel({
  network,
  onReplayHole: replayMyHole,
  onLoadHole: (holeId) => loadHoleForEveryone(holeId),
  onQualityChange: changeQuality,
  onToggle: (visible) => fps.setVisible(visible), // los FPS solo se ven con el panel abierto
});

// Calidad elegida en el panel: se aplica en vivo y se guarda para la próxima vez.
// El antialias no se puede cambiar sin recargar la página
function changeQuality(name) {
  const preset = QUALITY_PRESETS[name];
  world?.applyQuality(preset);
  saveQuality(name);
  if (preset.antialias !== quality.antialias) {
    showSideNotice(`Recarga la página para ${preset.antialias ? 'activar' : 'quitar'} el antialias`, { icon: 'info' });
  }
}

// Desarrollo: pide al servidor que TODOS pasen a jugar otro hoyo (por ejemplo el laboratorio).
// El servidor manda una bienvenida nueva y handleWelcome reconstruye el mundo
function loadHoleForEveryone(holeId) {
  if (!getHole(holeId)) {
    console.warn(`No existe el hoyo "${holeId}". Hoyos: ${Object.keys(HOLES).join(', ')}`);
    return;
  }
  network.send(C2S.DEBUG_LOAD_HOLE, { holeId });
}

// Solo en desarrollo: herramientas en la consola del navegador. Lo que mueve la bola se pide al
// servidor (que solo lo acepta en desarrollo), por ejemplo: golf.place({ x: 4, y: 0.6, z: -10 })
if (import.meta.env.DEV) {
  window.golf = {
    cargarHoyo: loadHoleForEveryone, // golf.cargarHoyo('lab') / golf.cargarHoyo('hole01')
    place: (position) => network.send(C2S.DEBUG_PLACE, position),
    drop: (position) => network.send(C2S.DEBUG_DROP, position),
    shoot: (direction, speed) => sendShot(direction, speed),
    replay: () => replayMyHole(),
    net: network,
    camera,
    debugCamera,
    renderer,
    scene,
    get world() {
      return world;
    },
    get ultimoGolpe() {
      return lastShotStats;
    },
  };
}

// --- Fin de hoyo (temporal: en el prompt 11 llegará el marcador de verdad) ---

const SCORECARD_DELAY_MS = 2500;
let scorecardTimer = null;

function scheduleScorecard(result) {
  clearTimeout(scorecardTimer);
  scorecardTimer = setTimeout(() => scorecard.show({ holeNumber: world.holeNumber, par: world.holeData.par, ...result }), SCORECARD_DELAY_MS);
}

// Enter en la tarjeta o "Reiniciar hoyo" en F1: el servidor te devuelve a la salida con 0 golpes
function replayMyHole() {
  clearTimeout(scorecardTimer);
  scorecard.hide();
  world?.putter.cancel();
  replayHole();
}

// --- Reacción a los eventos de las reglas (llegan del servidor) ---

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
  // Un obstáculo ha actuado sobre una bola (o salpicadura en el agua). De momento: efecto visual
  // y, en desarrollo, una línea en la consola (más adelante, sonidos y partículas)
  if (event.type === 'obstaculo') {
    if (import.meta.env.DEV) {
      const p = event.position;
      console.log(`[obstáculo] ${event.tipo} · ${event.accion} · ${playerLabel(event.id)} en (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
    world?.onObstacleEvent(event);
    return;
  }
  if (!world) return;

  // Eventos de otros jugadores: solo un aviso lateral pequeño cuando embocan
  if (event.id !== myId) {
    if (event.type === 'embocada') {
      showSideNotice(`${playerLabel(event.id)}: ${event.term} (${strokesText(event.strokes)})`, {
        icon: 'flag',
        tone: scoreTone(event.term),
      });
    }
    return;
  }

  switch (event.type) {
    case 'golpe':
      break; // la bola empezará a moverse en las próximas instantáneas

    case 'fuera':
      world.putter.cancel();
      showBigNotice('Fuera de límites', OUT_REASONS[event.reason] ?? '', 'red');
      if (event.penalty) showSideNotice('+1 golpe de penalización', { icon: 'warning', tone: 'red' });
      break;

    case 'reaparecida':
      world.putter.cancel();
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
    world?.putter.cancel();
    input.setLockAllowed(false);
    debugCamera.activate(world?.ballsView.getPosition(myId) ?? new THREE.Vector3());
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
const lastPosition = new THREE.Vector3();
let estimatedSpeed = 0;

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  const delta = timer.getDelta();
  input.beginFrame();

  // Teclas
  if (input.keyPressed('KeyR')) resetBall(); // si está en espera (1 s), el servidor lo ignora
  if (input.keyPressed('KeyH')) hud.toggleHelp();
  if (input.keyPressed('Enter') && scorecard.visible) replayMyHole();
  if (input.keyPressed('F4')) toggleDebugCamera();

  if (world) {
    // Bolas: se dibujan un poco en el pasado, interpolando entre instantáneas del servidor.
    // Los obstáculos, en ese mismo instante (con el tiempo del hoyo que corresponde)
    const renderTime = network.serverNow() - settings.INTERP_DELAY;
    const balls = buffer.sample(renderTime);
    const holeTime = buffer.holeTimeAt(renderTime);
    myBall = balls.get(myId) ?? null;
    world.ballsView.update(balls);

    // Si tu bola ha saltado (reaparición, reinicio…), la cámara salta con ella
    if (myBall && myBall.tp !== null) {
      if (lastTeleports !== null && myBall.tp !== lastTeleports) {
        world.followCamera.snap();
        world.putter.cancel();
      }
      lastTeleports = myBall.tp;
    }

    // El golpe deja de estar "en camino" cuando se ve moverse la bola (o pasado un tiempo)
    if (shotPending && ((myBall && !myBall.parada) || performance.now() - shotPendingSince > SHOT_PENDING_TIMEOUT)) {
      shotPending = false;
    }

    // El palo va antes que la cámara: si empieza a apuntar, la congela en este mismo fotograma
    world.putter.update(delta);
    const myPosition = world.ballsView.getPosition(myId);
    if (debugCamera.active) debugCamera.update();
    else world.followCamera.update(delta, input, myPosition);

    // Anillo de "lista para golpear"
    world.readyRing.update(delta, myPosition, canAim() && !world.putter.busy);

    // Velocidad aproximada de tu bola (para el panel)
    if (myPosition && delta > 0) {
      estimatedSpeed += (lastPosition.distanceTo(myPosition) / delta - estimatedSpeed) * Math.min(1, delta * 8);
      lastPosition.copy(myPosition);
    }
    world.update(delta, holeTime);
  }

  // Interfaz: el menú sale siempre que el cursor está libre (salvo con la cámara F4)
  const playing = input.locked && !debugCamera.active;
  menu.update({ visible: !input.locked && !debugCamera.active });
  hud.update({
    locked: input.locked,
    playing: playing || debugCamera.active,
    power: world ? world.putter.power : null,
    strokeCount: me?.strokes ?? 0,
    maxStrokes: me?.maxStrokes ?? config.maxStrokes,
  });
  panel.update({ me, ball: myBall, speed: estimatedSpeed, bufferSize: buffer.size });

  renderer.render(scene, camera);
  // Draw calls del fotograma recién dibujado (incluye el dibujo del mapa de sombras)
  fps.update(delta, renderer.info.render.calls);
});
