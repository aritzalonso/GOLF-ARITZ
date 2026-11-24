// Punto de entrada del cliente. La física y las reglas están en el servidor: aquí se dibuja lo que
// cuenta el servidor y se le envían los golpes, los mensajes de chat y las órdenes del anfitrión.
//
// Pantallas: 'conectando' → 'entrada' (nombre y color) → 'sala' ⇄ 'juego' → 'final'.
// 'juego' cubre la presentación del hoyo, el juego y los resultados (estado de la partida en
// matchView.js). Cada pantalla es su propio módulo (ui/entry.js, ui/lobby.js…); aquí solo se
// coordinan.

// Fuente Fredoka (empaquetada con el juego: funciona sin internet) y estilos comunes
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './ui/theme.css';

import * as THREE from 'three';
import { HOLES, getHole, registerCustomHole } from '@shared/holes/index.js';
import { getCourse, setCustomCourse } from '@shared/courses/index.js';
import { colorById } from '@shared/players.js';
import { defaultCosmetics, AWARD_NAMES } from '@shared/cosmetics.js';
import { awardsForHole, awardsForMatch } from '@shared/awards.js';
import { C2S } from '@shared/protocol.js';
import { MAX_SHOT_SPEED } from '@shared/constants.js';
import { createRenderer } from './scene.js';
import { createCamera, createDebugCamera, orbitCamera } from './camera.js';
import { createInput, MOUSE_LEFT } from './input.js';
import { createWorld } from './world.js';
import { createNetwork } from './network.js';
import { createSnapshotBuffer } from './snapshotBuffer.js';
import { QUALITY_PRESETS, loadQuality, saveQuality } from './quality.js';
import { setMaxAnisotropy, setTextureSize, textureStats } from './textures.js';
import { settings } from './settings.js';
import { initActions, sendShot, resetBall } from './actions.js';
import { setupWireframeToggle, setupColliderToggle } from './debug.js';
import { createDebugPanel } from './debugPanel.js';
import { loadPreferences, savePreferences, loadCosmetics, saveCosmetics, sessionKey, renewSessionKey, hasJoined, setJoined } from './identity.js';
import { awards, unlockAward } from './awardsStore.js';
import { handleGameEvent } from './gameEvents.js';
import { createNameTags } from './nameTags.js';
import { createMatchView } from './matchView.js';
import { createSpectator } from './spectator.js';
import { createFreeCamera } from './freeCamera.js'; // prompt 19
import { preferences, savePreferences as saveOptions } from './preferences.js';
import { createOptions } from './ui/options.js';
import { applyIntroCamera } from './introCamera.js';
import { createFpsCounter } from './ui/fpsCounter.js';
import { createFpsWatch } from './fpsWatch.js';
import { createQualityPrompt } from './ui/qualityPrompt.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createConnectionNotice } from './ui/connection.js';
import { createEntryScreen } from './ui/entry.js';
import { createLobbyScreen } from './ui/lobby.js';
import { createChat } from './ui/chat.js';
import { showSideNotice, showBigNotice } from './ui/notices.js';
import { GAME_NAME } from './gameInfo.js';
import { THEMES } from './themes/index.js';
import { createAudioEngine } from './audio/engine.js'; // prompt 21: sonido, música y tutorial
import { createGameSounds } from './audio/gameSounds.js';
import { createMusic } from './audio/music.js';
import { createStrokeTutorial } from './ui/strokeTutorial.js';
import { createEditor } from './editor/editorMain.js'; // prompt 26a: editor de hoyos
import { createTestBanner } from './editor/editorUI.js';

// Tema con el que se ve el hoyo en este navegador (solo desarrollo: golf.tema). null = el del hoyo
let themeOverride = null;

document.title = GAME_NAME;
// La fuente tiene que estar cargada antes de pintar el número del banderín con ella
await document.fonts.load('700 112px Fredoka').catch(() => {});

// --- Lo que no depende del hoyo: renderizador, cámara, entrada e interfaz ---

const quality = loadQuality();
const renderer = createRenderer({ antialias: quality.antialias });
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
setTextureSize(quality.textureSize);
const scene = new THREE.Scene();
const camera = createCamera();
const debugCamera = createDebugCamera(camera, renderer.domElement);
const input = createInput(renderer.domElement);

// --- Prompt 21: sonido ---
// El navegador no deja sonar nada hasta que el jugador hace algo: el primer clic o tecla lo activa
const audio = createAudioEngine();
const sounds = createGameSounds({ engine: audio, getContext: () => soundContext() });
const music = createMusic({ engine: audio });
const tutorial = createStrokeTutorial();
const unlockAudio = () => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);
window.addEventListener('click', unlockAudio, true);
// Clic de cualquier botón de la interfaz
document.addEventListener('click', (event) => event.target.closest?.('button') && sounds.ui('clic'), true);
function applyAudioPreferences() {
  audio.setVolume('general', preferences.volGeneral);
  audio.setVolume('efectos', preferences.volEfectos);
  audio.setVolume('interfaz', preferences.volEfectos);
  audio.setVolume('musica', preferences.volMusica);
  music.setEnabled(preferences.musica);
}
applyAudioPreferences();
// Lo que el sonido necesita saber del juego: quién eres, dónde está cada bola, el hoyo y los obstáculos
function soundContext() {
  return {
    myId: me?.id ?? null,
    ballPosition: (id) => world?.ballsView.getPosition(id) ?? null,
    holePosition: world?.course.hole?.position ?? null,
    obstacle: (id) => world?.course.obstacles.find((o) => o.id === id) ?? null,
  };
}
// M: silenciar todo (o volver a oírlo)
window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyM' || event.repeat || event.target.closest?.('input, textarea, select')) return;
  const muted = audio.toggleMute();
  showSideNotice(muted ? 'Sonido silenciado (M para volver a oírlo)' : 'Sonido activado', { icon: 'info' });
});

const hud = createHud();
const menu = createMenu({
  // Prompt 21: la primera vez que se juega en clásico, antes de empezar, el tutorial del golpe
  onPlay: async () => {
    if (screen === 'juego' && preferences.modoGolpe === 'clasico' && !preferences.tutorialVisto) {
      await tutorial.show();
      saveOptions({ tutorialVisto: true });
    }
    return input.requestLock();
  },
  onBackToLobby: () => network.send(C2S.BACK_TO_LOBBY),
  onBackToEditor: () => network.request(C2S.EDITOR_BACK, {}), // prompt 26a: de la prueba al editor
  onEndHole: () => network.send(C2S.END_HOLE),
  onOptions: () => options.open(),
  getStrokeMode: () => preferences.modoGolpe,
});
// Prompt 19: menú de opciones (pausa y sala) y cámara libre (V)
const options = createOptions({
  onQuality: (name) => changeQuality(name),
  getQuality: () => settings.QUALITY,
  onChange: () => applyAudioPreferences(),
  onTutorial: () => tutorial.show(),
});
const freeCamera = createFreeCamera(camera);
const connection = createConnectionNotice();
const fps = createFpsCounter();
const nameTags = createNameTags();
const spectator = createSpectator();
const match = createMatchView({
  hud,
  onNext: () => network.send(C2S.NEXT),
  onPlayAgain: () => network.send(C2S.PLAY_AGAIN),
  onBackToLobby: () => network.send(C2S.BACK_TO_LOBBY),
  // Prompt 21: cuenta atrás de los últimos 30 s (tic suave; los 5 últimos, más agudo)
  onTick: (seconds) => sounds.ui(seconds <= 5 ? 'ticAgudo' : 'tic'),
});
setupWireframeToggle(scene);
setupColliderToggle();
connection.show('Conectando con el servidor…');

// Prompt 25: lo que la bola lleva puesto (dibujo, gorro, estela) se recuerda en este navegador
const entry = createEntryScreen({
  onSubmit: (choice) => joinRoom(choice),
  initial: { ...loadPreferences(), cosmeticos: loadCosmetics() },
  getUnlocked: awards,
  onLook: ({ color, ...cosmeticos }) => saveCosmetics(cosmeticos),
});
const lobbyScreen = createLobbyScreen({
  getUnlocked: awards,
  // El jugador cambia su bola desde la sala: se guarda y se manda al servidor (que lo reenvía a todos)
  onLook: ({ color, ...cosmeticos }) => {
    saveCosmetics(cosmeticos);
    const prefs = loadPreferences();
    if (prefs.color !== color) savePreferences({ nombre: prefs.nombre, color });
    return network.request(C2S.COSMETICS, { color, ...cosmeticos, desbloqueados: awards() });
  },
  onChange: (changes) => network.request(C2S.SETTINGS, changes),
  onStart: () => network.send(C2S.START),
  onOptions: () => options.open(),
  onEditor: () => network.request(C2S.EDITOR_OPEN, {}), // prompt 26a: el anfitrión abre el editor de hoyos
});
const chat = createChat({
  onSend: (texto) => network.request(C2S.CHAT, { texto }),
  // Al cerrar el chat en el juego se intenta volver a bloquear el cursor (si no, sale el menú)
  onClose: () => screen === 'juego' && input.requestLock(),
});

// --- Estado ---

let screen = 'conectando';
let lobby = null; // último estado de la sala que ha llegado del servidor
let me = null; // tú en la sala: { id, nombre, color }
let joining = false;
let firstLobbyAfterConnect = true; // al (re)conectar, el primer estado de la sala decide qué hacer

let world = null; // mundo 3D del hoyo actual (también el fondo de la sala)
let players = new Map(); // jugadores del hoyo: id → { strokes, maxStrokes, status, respawning }
let config = { maxStrokes: 15, resetPenalty: false };
let mePlaying = null; // tú en el hoyo
let myBall = null; // tu bola interpolada en este fotograma
let lastTeleports = null; // para notar cuándo tu bola salta (y que la cámara salte con ella)
let lastShotStats = null; // medidas de tu último golpe (solo llegan en desarrollo)
let lobbyTime = 0; // reloj de la sala (cámara que gira, obstáculos animados)
const buffer = createSnapshotBuffer();

// Golpe enviado pero aún no visto en pantalla: mientras, no se puede volver a apuntar
let shotPending = false;
let shotPendingSince = 0;
const SHOT_PENDING_TIMEOUT = 600; // ms (si el servidor lo rechaza, pasado este tiempo se libera)

// Datos de un jugador de la sala
const lobbyPlayer = (id) => lobby?.jugadores.find((p) => p.id === id) ?? null;
const nameOf = (id) => lobbyPlayer(id)?.nombre ?? 'Alguien';
const colorOf = (id) => colorById(lobbyPlayer(id)?.color)?.hex ?? 0xffffff;
const cosmeticsOf = (id) => lobbyPlayer(id)?.cosmeticos ?? defaultCosmetics();
const amHost = () => Boolean(me && lobby?.anfitrion === me.id);

const network = createNetwork({
  onConnect: () => (firstLobbyAfterConnect = true),
  onLobby: handleLobby,
  onChat: (message) => {
    chat.add(message);
    if (message.id !== me?.id) sounds.ui('chat');
  },
  onGame: handleGame,
  onWelcome: handleWelcome,
  onSnapshot: (snapshot) => buffer.push(snapshot),
  onEvent: (event) => {
    handleGameEvent(event, { world, myId: me?.id, nameOf, sounds });
    checkHoleAwards(event);
  },
  onPlayers: setPlayers,
  // Prompt 26a: los datos de los hoyos propios (no vienen en el paquete) y el resultado de la prueba del editor
  onCustomHoles: ({ hoyos }) => hoyos?.forEach((hole) => registerCustomHole(hole)),
  onTestResult: (result) => {
    editor.onTestResult(result);
    // En el juego (aún no has vuelto al editor): se avisa aquí mismo de si la ruta ha entrado
    showSideNotice(result.ok ? `¡Hoyo probado en ${result.golpes} golpes! Esc y «Volver al editor»` : (result.motivo ?? 'No se ha podido comprobar la prueba'), { icon: result.ok ? 'info' : 'warning', tone: result.ok ? 'green' : 'orange' });
  },
  onShotStats: (stats) => {
    // Solo en desarrollo: medidas de tu último golpe (panel F1 → Laboratorio, y golf.ultimoGolpe)
    lastShotStats = stats;
    panel.setShotStats(stats);
  },
  // Solo en desarrollo (prompt 20b): alguien ha cambiado el preset de rebote
  onDevParams: (params) => panel.setServerState({ devParams: params }),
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

// Prompt 26a: el editor de hoyos (solo el anfitrión). "Probar" le pide al servidor jugar el hoyo y el editor se esconde
// hasta que se vuelve a él (menú → "Volver al editor")
const editor = createEditor({
  scene,
  renderer,
  camera,
  network,
  getQuality: () => ({ preset: QUALITY_PRESETS[settings.QUALITY], name: settings.QUALITY }),
  onTest: (hole) => network.request(C2S.EDITOR_TEST, { hoyo: hole }, 30000),
  onExit: () => network.request(C2S.EDITOR_CLOSE, {}),
});
let comingFromTest = false; // el editor se escondió para probar un hoyo
const testBanner = createTestBanner();

// --- Pantallas ---

function setScreen(name) {
  screen = name;
  if (name !== 'editor' && editor.active) editor.hide();
  document.body.classList.toggle('screen-sala', name === 'sala');
  document.body.classList.toggle('screen-editor', name === 'editor'); // prompt 26a: sin HUD del juego
  if (name === 'entrada') entry.show();
  else entry.hide();
  if (name === 'sala') lobbyScreen.show();
  else lobbyScreen.hide();
  // En la sala y en la pantalla final el chat está siempre abierto
  chat.setMode(name === 'sala' || name === 'final' ? 'sala' : name === 'juego' ? 'juego' : 'oculto'); // en el editor, sin chat
  nameTags.setVisible(name === 'juego');
  if (name !== 'juego') {
    world?.putter.cancel();
    spectator.hide();
    freeCamera.exit();
    hud.setFreeCamera(false);
    if (input.locked) document.exitPointerLock();
  }
}

// Llega un estado nuevo de la partida (S2C.GAME)
function handleGame(state) {
  const entered = match.setGame(state);
  if (!me) return;
  if (entered === 'resultados') sounds.ui('resultados');
  if (entered === 'final') sounds.ui('podio');
  if (entered === 'final') {
    setScreen('final');
    checkMatchAwards(state);
  }
  // Entre hoyos se suelta el cursor para poder pulsar "Siguiente" o mirar el marcador
  if (entered === 'resultados') {
    world?.putter.cancel();
    if (input.locked) document.exitPointerLock();
  }
  if (entered === 'jugando') world?.followCamera.snap(); // la cámara normal sigue desde la salida
}

const gameState = () => match.game?.estado ?? 'sala';

// Unirse a la sala con nombre y color. auto: al recargar o reconectar (con la misma llave)
async function joinRoom({ nombre, color, cosmeticos = loadCosmetics() }, { auto = false } = {}) {
  if (joining) return;
  joining = true;
  entry.setBusy(true);
  const request = (look) => network.request(C2S.JOIN, { nombre, color, llave: sessionKey(), cosmeticos: look, desbloqueados: awards() });
  let reply = await request(cosmeticos);
  // Nuestra llave la está usando otra pestaña (pasa al duplicar una pestaña): pedimos otra
  if (!reply.ok && reply.error === 'llave') {
    renewSessionKey();
    reply = await request(cosmeticos);
  }
  // Algo de lo guardado ya no vale (un id que ya no existe): se entra con la bola de siempre
  if (!reply.ok && reply.error === 'cosmeticos') reply = await request(defaultCosmetics());
  joining = false;
  entry.setBusy(false);
  if (!reply.ok) {
    setJoined(false);
    me = null;
    setScreen('entrada');
    entry.showError(reply.detail ?? 'No se ha podido entrar');
    return;
  }
  me = { id: reply.you, nombre: reply.nombre, color: reply.color };
  if (!reply.resumed) savePreferences({ nombre, color: reply.color });
  setJoined(true);
  if (!auto && reply.nombre !== nombre) showSideNotice(`Ya había un "${nombre}": te llamarás "${reply.nombre}"`, { icon: 'info' });
  world?.readyRing.setColor(colorOf(me.id));
  routeByLobby();
}

function handleLobby(state) {
  lobby = state;
  setCustomCourse(state.propios ?? []); // los hoyos propios completados: el recorrido "Hoyos propios" (prompt 26a)
  entry.setLobby(state);
  if (firstLobbyAfterConnect) {
    firstLobbyAfterConnect = false;
    connection.hide();
    const prefs = loadPreferences();
    // Ya habías entrado (recargar la página, reconexión): se vuelve a entrar solo con la misma llave
    if ((me || hasJoined()) && prefs.nombre && prefs.color) joinRoom(me ?? prefs, { auto: true });
    else setScreen('entrada');
    return;
  }
  if (!me) return;
  // Si ya no estás en la sala (por ejemplo, pasó el tiempo de reconexión), vuelta a la entrada
  if (!joining && !state.jugadores.some((p) => p.id === me.id)) {
    me = null;
    setJoined(false);
    setScreen('entrada');
    return;
  }
  lobbyScreen.update(state, me.id);
  routeByLobby();
}

// --- Premios (prompt 25): se ganan jugando y se guardan en este navegador ---

// Aviso "¡Nuevo premio desbloqueado!" por cada premio nuevo. Salen uno detrás de otro (2,6 s cada uno) y el primero
// espera `wait` ms, para que no tape el aviso del propio resultado del hoyo
const AWARD_GAP = 2600;
let awardsFreeAt = 0; // cuándo (performance.now) puede salir el siguiente aviso
function grantAwards(ids, wait = AWARD_GAP) {
  const now = performance.now();
  let at = Math.max(awardsFreeAt, now + wait);
  for (const id of ids) {
    if (!unlockAward(id)) continue;
    setTimeout(() => {
      showBigNotice('¡Nuevo premio desbloqueado!', AWARD_NAMES[id], 'gold');
      sounds.ui('resultados');
    }, at - now);
    at += AWARD_GAP;
  }
  awardsFreeAt = at;
}

// Un hoyo embocado por MÍ: hoyo en uno y atajos
function checkHoleAwards(event) {
  if (event.type !== 'embocada' || !me || event.id !== me.id || !world) return;
  grantAwards(awardsForHole({ term: event.term, strokes: event.strokes, rutaPrueba: world.holeData.rutaPrueba, rutaAtajo: world.holeData.rutaAtajo }));
}

// La partida ha acabado: ganar, quedar último o terminar bajo par
function checkMatchAwards(game) {
  if (!me || !game.clasificacion) return;
  const row = game.marcador?.find((r) => r.id === me.id);
  const completo = Boolean(row) && row.golpes.length === game.pares.length && row.golpes.every((c) => c && !c.perdido && c.estado !== 'ausente');
  grantAwards(awardsForMatch({ clasificacion: game.clasificacion, myId: me.id, completo }), 1200);
}

// Según el estado de la sala: a la sala, o esperar la bienvenida del hoyo (llega enseguida)
function routeByLobby() {
  if (!me || !lobby) return;
  lobbyScreen.update(lobby, me.id);
  if (lobby.estado === 'sala') {
    if (screen !== 'sala') enterLobbyScreen();
    // Si el anfitrión cambia de recorrido, cambia el fondo
    const firstHole = getHole(getCourse(lobby.ajustes.course)?.hoyos[0]);
    if (firstHole) ensureWorld(firstHole);
    else if (!world) ensureWorld(getHole('hole01')); // recorrido de hoyos propios (aún sin sus datos): un fondo cualquiera
  } else if (lobby.estado === 'final') {
    if (screen !== 'final') setScreen('final');
  } else if (lobby.estado === 'editor' || lobby.estado === 'prueba') {
    // Prompt 26a: el anfitrión está en el editor (o probando un hoyo); los demás esperan en la sala
    if (amHost()) {
      if (lobby.estado === 'editor') enterEditorScreen();
      else comingFromTest = true;
    } else if (screen !== 'sala') enterLobbyScreen();
  } else if (screen === 'entrada') {
    setScreen('sala'); // hasta que llegue la bienvenida del hoyo
  }
}

// El anfitrión entra en el editor (o vuelve a él después de probar)
function enterEditorScreen() {
  if (screen === 'editor') return;
  world?.dispose(); // el hoyo de fondo de la sala (o el de la prueba) se quita: el editor trae el suyo
  world = null;
  buffer.reset();
  match.hideAll();
  setScreen('editor');
  if (comingFromTest) editor.returnFromTest();
  else editor.show();
  comingFromTest = false;
}

function enterLobbyScreen() {
  setScreen('sala');
  world?.ballsView.clear();
  buffer.reset();
  match.hideAll();
  lobbyTime = 0;
}

// Crea el mundo del hoyo (o reutiliza el que hay si es el mismo)
function ensureWorld(holeData) {
  if (world && world.holeData.id === holeData.id && world.themeName === themeOverride) return;
  world?.dispose();
  world = createWorld({
    scene,
    renderer,
    camera,
    holeData,
    // Un hoyo propio no lleva su número en el id: es el de su sitio en la partida (o 1, al probarlo; prompt 26a)
    holeNumber: holeData.id.startsWith('propio-') ? (match.game?.hoyo ?? 0) + 1 : null,
    themeName: themeOverride,
    quality: QUALITY_PRESETS[settings.QUALITY],
    qualityName: settings.QUALITY,
    audio,
    getBallColor: colorOf,
    getCosmetics: cosmeticsOf,
    putterOptions: {
      input,
      getBall: () => (myBall && world ? { ...myBall, stopped: myBall.parada, holed: myBall.embocada, position: world.ballsView.getPosition(me?.id) } : null),
      // El máximo que acepta el servidor (si en el panel se cambia, se usa el nuevo)
      getMaxShotSpeed: () => panel.physicsParams.MAX_SHOT_SPEED ?? MAX_SHOT_SPEED,
      canAim: () => canAim(),
      // Prompt 19: modo de golpe y sensibilidad del palo de las opciones; la fuerza dada, un momento
      getMode: () => preferences.modoGolpe,
      getClubSensitivity: () => preferences.sensPalo,
      onShot: (percent) => {
        if (preferences.mostrarFuerza) hud.showShotPower(percent);
        // Prompt 21: el sonido del palo (al momento, en tu pantalla) y el temblor en los golpes fuertes
        sounds.shot(percent / 100);
        if (preferences.temblor && percent >= 80) world.followCamera.shake(0.3 + ((percent - 80) / 20) * 0.7);
        if (preferences.pistasGolpe < 3) saveOptions({ pistasGolpe: preferences.pistasGolpe + 1 });
      },
    },
  });
  if (me) world.readyRing.setColor(colorOf(me.id));
  music.setTheme(themeOverride ?? holeData.tema);
}

function setPlayers(list) {
  players = new Map(list.map((p) => [p.id, p]));
  mePlaying = players.get(me?.id) ?? null;
}

// Bienvenida al hoyo: al empezar la partida, al entrar a mitad o al reconectar
function handleWelcome(welcome) {
  if (!me) return;
  config = welcome.config;
  if (welcome.holeData) registerCustomHole(welcome.holeData); // un hoyo propio: sus datos vienen aquí (prompt 26a)
  const holeData = getHole(welcome.holeId);
  if (!holeData) {
    connection.show(`El servidor juega un hoyo desconocido ("${welcome.holeId}")`);
    return;
  }
  const reused = world?.holeData.id === holeData.id;
  ensureWorld(holeData);
  if (reused) {
    world.putter.cancel();
    world.ballsView.clear();
  }
  buffer.reset();
  buffer.push(welcome.snapshot);
  setPlayers(welcome.players);
  lastTeleports = null;
  shotPending = false;
  // Número del hoyo en el recorrido (en el juego libre, el del propio hoyo)
  const game = match.game;
  const inCourse = game && game.estado !== 'libre' && game.hoyo !== null;
  hud.setHole(inCourse ? game.hoyo + 1 : world.holeNumber, holeData.par);
  panel.setServerState(welcome);
  panel.setHole(holeData);
  world.followCamera.snap();
  connection.hide();
  spectator.hide();
  if (gameState() !== 'final') setScreen('juego');
  network.send(C2S.READY); // "ya he construido el hoyo" (el servidor espera a todos)
}

// ¿Puedes apuntar? En el juego, sin el chat abierto, con tu bola parada, no embocada ni oculta,
// jugando y sin un golpe en camino
function canAim() {
  return Boolean(
    screen === 'juego' &&
      ['jugando', 'libre', 'prueba'].includes(gameState()) &&
      !chat.isOpen &&
      myBall?.parada &&
      !myBall.embocada &&
      !myBall.oculta &&
      mePlaying?.status === 'jugando' &&
      !mePlaying.respawning &&
      !shotPending &&
      !debugCamera.active &&
      !freeCamera.active, // prompt 19: en la cámara libre no se golpea
  );
}

// Abrir el chat en el juego: se suelta el cursor (sin abrir el menú) y se cancela el golpe
function openChat() {
  world?.putter.cancel();
  chat.open();
  if (input.locked) document.exitPointerLock();
}

// --- Interfaz y depuración ---

const panel = createDebugPanel({
  network,
  onSkipHole: () => network.send(C2S.DEBUG_SKIP_HOLE),
  onLoadHole: (holeId) => loadHoleForEveryone(holeId),
  onQualityChange: changeQuality,
  onToggle: (visible) => fps.setVisible(visible), // los FPS solo se ven con el panel abierto
  audio,
});

// Calidad elegida en el panel: se aplica en vivo y se guarda para la próxima vez.
// El antialias no se puede cambiar sin recargar la página
function changeQuality(name) {
  const preset = QUALITY_PRESETS[name];
  settings.QUALITY = name;
  world?.applyQuality(preset, name);
  setTextureSize(preset.textureSize); // redibuja las texturas ya generadas, en el mismo objeto
  saveQuality(name);
  if (preset.antialias !== quality.antialias) {
    showSideNotice(`Recarga la página para ${preset.antialias ? 'activar' : 'quitar'} el antialias`, { icon: 'info' });
  }
}

// Prompt 24: si este ordenador va por debajo de 45 FPS durante 10 s jugando, se sugiere (una vez) la calidad baja
const qualityPrompt = createQualityPrompt({
  onAccept: () => {
    changeQuality('baja');
    showSideNotice('Calidad baja activada (se cambia en Opciones)', { icon: 'info', tone: 'green' });
  },
  onDismiss: () => showSideNotice('Vale: se queda la calidad de ahora (se cambia en Opciones)', { icon: 'info' }),
});
const fpsWatch = createFpsWatch({ onSlow: (fpsNow) => qualityPrompt.show(fpsNow) });

// Desarrollo (prompt 15): ver el hoyo actual con otro tema, solo en este navegador. Rehace el mundo
// (las bolas vuelven a aparecer con la siguiente instantánea). Sin nombre, vuelve al del hoyo
function previewTheme(name = null) {
  if (name !== null && !THEMES[name]) {
    console.warn(`No existe el tema "${name}". Temas: ${Object.keys(THEMES).join(', ')}`);
    return;
  }
  themeOverride = name;
  if (!world) return;
  const holeData = world.holeData;
  world.dispose();
  world = null;
  ensureWorld(holeData);
  world.followCamera.snap();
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
    premio: (id) => grantAwards([id], 300), // prompt 25: golf.premio('corona') da un premio (para probar)
    calidad: changeQuality, // golf.calidad('baja' | 'media' | 'alta'): como el panel F1
    lento: (umbral = 1000) => fpsWatch.reset(umbral), // prompt 24: probar el aviso de calidad (umbral de FPS muy alto)
    tema: previewTheme, // golf.tema('castillo' | 'mazmorras' | 'pradera'); golf.tema() vuelve al del hoyo
    texturas: textureStats, // cuántas superficies hay generadas y cuánto han tardado (ms)
    renderInfo: () => ({ ...renderer.info.render, ...renderer.info.memory }), // draw calls, triángulos, texturas…
    place: (position) => network.send(C2S.DEBUG_PLACE, position),
    drop: (position) => network.send(C2S.DEBUG_DROP, position),
    shoot: (direction, speed) => sendShot(direction, speed),
    saltarHoyo: () => network.send(C2S.DEBUG_SKIP_HOLE), // termina el hoyo ya
    tiempo: (segundos) => network.send(C2S.DEBUG_SET_TIME, { segundos }), // tiempo que le queda al hoyo
    terminarPartida: () => network.send(C2S.DEBUG_END_GAME), // directo a la clasificación final
    // Prompt 21: sonido y efectos
    audio, // el motor (golf.audio.voices, golf.audio.running…)
    sonido: (id) => (audio.unlock(), audio.play(id, { own: true })), // golf.sonido('copa')
    efectos(on = true) {
      // Para medir los FPS: sin estelas, partículas ni sonido
      effectsEnabled = Boolean(on);
      if (!effectsEnabled) world?.updateFeedback(NO_BALLS, 0, null, camera.position, null);
      if (audio.muted === effectsEnabled) audio.toggleMute();
      return effectsEnabled;
    },
    tutorial: () => tutorial.show(),
    // Cámara de depuración en un sitio fijo, para hacer capturas: golf.vista({ x, y, z }, { x, y, z })
    vista(position, target) {
      if (!debugCamera.active) toggleDebugCamera();
      debugCamera.place(position, target);
    },
    abrirEditor: () => network.request(C2S.EDITOR_OPEN, {}), // prompt 26a: golf.abrirEditor() (solo el anfitrión)
    get editor() {
      return editor;
    },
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
    get sala() {
      return lobby;
    },
    get partida() {
      return match.game;
    },
    get yo() {
      return me;
    },
    get pantalla() {
      return screen;
    },
  };
}

// F4: alterna la cámara de depuración (OrbitControls, con el cursor libre)
function toggleDebugCamera() {
  if (debugCamera.active) {
    debugCamera.deactivate();
    input.setLockAllowed(true);
  } else {
    world?.putter.cancel();
    input.setLockAllowed(false);
    debugCamera.activate(world?.ballsView.getPosition(me?.id) ?? new THREE.Vector3());
  }
  console.log(`Cámara de depuración: ${debugCamera.active ? 'activada' : 'desactivada'}`);
}

// --- Adaptarse al tamaño de la ventana ---

// Tab (mantener) enseña el marcador: que el navegador no lo use para moverse por los botones
window.addEventListener('keydown', (event) => {
  if (event.code === 'Tab' && !event.target.closest?.('input, textarea, select')) event.preventDefault();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  world?.setViewport(); // tamaño de las partículas y estelas
});

// --- Bucle principal ---

const timer = new THREE.Timer();
const NO_BALLS = new Map();
let effectsEnabled = true; // golf.efectos(false) los quita (solo para medir)
const listenerRight = new THREE.Vector3();
let lastIntroProgress = null;
// El "oído" del sonido posicional: la cámara (su posición y hacia dónde queda su derecha)
function updateListener() {
  camera.updateMatrixWorld();
  listenerRight.setFromMatrixColumn(camera.matrixWorld, 0);
  audio.setListener(camera.position, listenerRight);
}
const lastPosition = new THREE.Vector3();
let estimatedSpeed = 0;

function updateGame(delta) {
  // Teclas (mientras escribes en el chat no llegan: input.js ignora los campos de texto)
  if (input.keyPressed('KeyR')) resetBall(); // si está en espera (1 s), el servidor lo ignora
  if (input.keyPressed('KeyH')) hud.toggleHelp();
  if (input.keyPressed('F4')) toggleDebugCamera();
  // Prompt 19: V = cámara libre (también como espectador). Al salir, vuelve a tu bola
  if (input.keyPressed('KeyV') && !chat.isOpen && !debugCamera.active) {
    const on = freeCamera.toggle();
    hud.setFreeCamera(on);
    if (on) world.putter.cancel();
    else world.followCamera.snap();
  }
  // Prompt 21: pista del golpe clásico en los 3 primeros golpes (el tutorial sale al pulsar "Jugar")
  tutorial.setHint(input.locked && preferences.modoGolpe === 'clasico' && preferences.pistasGolpe < 3 && canAim() && !world.putter.busy);
  if (!chat.isOpen && (input.keyPressed('KeyT') || input.keyPressed('Enter'))) openChat();

  // Bolas: se dibujan un poco en el pasado, interpolando entre instantáneas del servidor.
  // Los obstáculos, en ese mismo instante (con el tiempo del hoyo que corresponde)
  const renderTime = network.serverNow() - settings.INTERP_DELAY;
  const balls = buffer.sample(renderTime);
  const holeTime = buffer.holeTimeAt(renderTime);
  myBall = balls.get(me.id) ?? null;
  world.ballsView.update(balls, delta);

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

  // Marcador, temporizador, presentación y resultados (devuelve el progreso del vuelo de cámara)
  const estado = gameState();
  const introProgress = match.update({
    serverNow: network.serverNow(),
    jugadores: lobby?.jugadores ?? [],
    live: players,
    tabHeld: input.keyDown('Tab') && !chat.isOpen,
    host: amHost(),
  });

  // Espectador: si has acabado el hoyo (o no lo juegas), la cámara sigue a otro jugador
  const candidates = [...players.values()]
    .filter((p) => p.id !== me.id && p.status === 'jugando' && world.ballsView.getPosition(p.id))
    .map((p) => ({ id: p.id, nombre: nameOf(p.id) }));
  const watching =
    estado === 'jugando' || estado === 'libre' || estado === 'prueba'
      ? spectator.update({ mine: mePlaying, par: world.holeData.par, candidates, switchTarget: input.pressed(MOUSE_LEFT), now: performance.now() })
      : (spectator.hide(), { active: false, targetId: null });

  // El palo va antes que la cámara: si empieza a apuntar, la congela en este mismo fotograma
  world.putter.update(delta);
  const myPosition = world.ballsView.getPosition(me.id);
  if (debugCamera.active) debugCamera.update();
  else if (introProgress !== null) applyIntroCamera(camera, world.course, world.holeData, introProgress);
  else if (freeCamera.active) freeCamera.update(delta, input);
  else if (estado === 'resultados' || (watching.active && !watching.targetId)) {
    lobbyTime += delta;
    orbitCamera(camera, world.course.bounds, lobbyTime); // vista general del hoyo
  } else if (watching.active) world.followCamera.update(delta, input, world.ballsView.getPosition(watching.targetId));
  else world.followCamera.update(delta, input, myPosition);

  // Anillo de "lista para golpear"
  world.readyRing.update(delta, myPosition, canAim() && !world.putter.busy);

  // Prompt 21: el oído está en la cámara; estelas, partículas, rodar y obstáculos
  updateListener();
  if (effectsEnabled) world.updateFeedback(balls, delta, holeTime, camera.position, me.id);
  // Al acabar la presentación, el "¡empieza!"
  if (lastIntroProgress !== null && introProgress === null && estado !== 'resultados') sounds.ui('inicioHoyo');
  lastIntroProgress = introProgress;

  // Nombres sobre las bolas de los demás
  const others = [...balls.keys()].filter((id) => id !== me.id);
  nameTags.update(
    camera,
    others.map((id) => ({ id, position: world.ballsView.getPosition(id), nombre: nameOf(id), color: colorOf(id) })),
  );

  // Velocidad aproximada de tu bola (para el panel)
  if (myPosition && delta > 0) {
    estimatedSpeed += (lastPosition.distanceTo(myPosition) / delta - estimatedSpeed) * Math.min(1, delta * 8);
    lastPosition.copy(myPosition);
  }
  world.update(delta, holeTime);
}

function updateLobby(delta) {
  // El recorrido de fondo gira despacio; los obstáculos se mueven con el reloj de la sala
  lobbyTime += delta;
  orbitCamera(camera, world.course.bounds, lobbyTime);
  world.readyRing.update(delta, null, false);
  tutorial.setHint(false);
  world.updateFeedback(NO_BALLS, delta, null, camera.position, null); // en la sala, sin sonidos del hoyo
  world.update(delta, lobbyTime);
}

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  const delta = timer.getDelta();
  input.beginFrame();

  if (world && me && screen === 'juego') updateGame(delta);
  else if (world && screen === 'sala') updateLobby(delta);
  else if (screen === 'editor') editor.update(delta);
  else if (screen === 'final') match.update({ serverNow: network.serverNow(), jugadores: lobby?.jugadores ?? [], live: null, tabHeld: false, host: amHost() });

  // Interfaz: en el juego, el menú sale siempre que el cursor está libre (salvo con la cámara F4,
  // escribiendo en el chat o entre hoyos)
  const playing = screen === 'juego' && input.locked && !debugCamera.active;
  const menuAllowed = screen === 'juego' && ['cargando', 'jugando', 'libre', 'prueba'].includes(gameState());
  testBanner.setVisible(screen === 'juego' && gameState() === 'prueba');
  menu.update({
    visible: menuAllowed && !input.locked && !debugCamera.active && !chat.isOpen,
    host: amHost(),
    canEndHole: ['cargando', 'jugando'].includes(gameState()),
    testing: gameState() === 'prueba',
  });
  hud.update({
    locked: input.locked,
    playing: playing || (screen === 'juego' && debugCamera.active),
    power: world && screen === 'juego' ? world.putter.power : null,
    strokeCount: mePlaying?.strokes ?? 0,
    maxStrokes: mePlaying?.maxStrokes ?? config.maxStrokes,
  });
  panel.update({ me: mePlaying, ball: myBall, speed: estimatedSpeed, bufferSize: buffer.size });

  renderer.render(scene, camera);
  fpsWatch.update(delta, screen === 'juego' && ['jugando', 'libre'].includes(gameState()) && settings.QUALITY !== 'baja');
  // Draw calls del fotograma recién dibujado (incluye el dibujo del mapa de sombras)
  fps.update(delta, renderer.info.render.calls, () => {
    const { render, memory } = renderer.info;
    return `${Math.round(render.triangles / 1000)}k triángulos · ${memory.textures} texturas · dibujar texturas: ${Math.round(textureStats.ms)} ms`;
  });
});
