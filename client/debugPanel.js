// Panel de ajustes con lil-gui (para desarrollo). F1 lo muestra u oculta.
// La física y las reglas viven en el servidor: los cambios de esas carpetas se le envían con
// mensajes 'debug:*', que solo acepta en desarrollo (en modo partida los ignora).

import GUI from 'lil-gui';
import { PHYSICS_PARAM_NAMES, SURFACE_FIELDS, defaultParams } from '@shared/physics/params.js';
import { C2S } from '@shared/protocol.js';
import { BOUNCE_PRESETS, currentBouncePreset, bouncePresetConstants } from '@shared/physics/bouncePresets.js';
import { createSoundFolder } from './audio/soundPanel.js';
import { BALL_RADIUS } from '@shared/constants.js';
import { shotParams } from './putter.js';
import { settings } from './settings.js';

// Rango de cada valor en el panel: [mínimo, máximo, paso]
const PHYSICS_RANGES = {
  PHYSICS_STEP: [1 / 240, 1 / 30, 0.0001],
  GRAVITY: [0, 30, 0.1],
  BALL_DENSITY: [0.1, 10, 0.1],
  BOUNCE_THRESHOLD: [0, 3, 0.05],
  LINEAR_DAMPING: [0, 3, 0.01],
  ANGULAR_DAMPING: [0, 3, 0.01],
  STOP_SPEED: [0, 0.5, 0.01],
  STOP_TIME: [0, 2, 0.05],
  CUP_LIP_MAX_UP_SPEED: [0, 5, 0.1],
  MAX_SHOT_SPEED: [1, 30, 0.5],
  MAX_BALL_SPEED: [1, 50, 0.5],
  GROUND_RAY_MARGIN: [0, 0.2, 0.005],
  SKIM_SPEED: [0, 15, 0.1],
  SKIM_MAX_ANGLE: [0, 60, 1],
  SKIM_LOSS: [0, 1, 0.01],
  SKIM_MIN_UP: [0, 5, 0.05],
  SKIM_MAX: [0, 10, 1],
  // Prompt 20: colisión entre bolas
  BALL_BALL_RESTITUTION: [0, 1, 0.05],
  BALL_BALL_FRICTION: [0, 1, 0.01],
  GHOST_CLEAR_DISTANCE: [0, 2, 0.05],
  BALL_UNSTICK_SPEED: [0, 2, 0.05],
  WALL_SPIN_ALIGN: [0, 1, 0.05],
  WALL_JOINT_FIX: [0, 1, 1],
  WALL_RESTITUTION: [-1, 1, 0.05],
  WALL_FRICTION: [-1, 1, 0.01],
};

// Rango de cada campo de un material (tabla SURFACES)
const SURFACE_RANGES = {
  friction: [0, 1.5, 0.01],
  restitution: [0, 1, 0.01],
  rolling: [0, 10, 0.05],
};
const SURFACE_LABELS = { friction: 'Rozamiento', restitution: 'Rebote', rolling: 'Rodadura (m/s²)' };

const SHOT_RANGES = {
  PULL_MAX: [50, 1000, 10],
  PULL_MIN: [0, 50, 1],
  POWER_CURVE: [0.5, 3, 0.05],
};

// Prompt 19: golpe clásico (en settings.js)
const CLASSIC_RANGES = {
  CLASSIC_MAX_BACK: [0.2, 1.2, 0.01],
  CLASSIC_METERS_PER_PIXEL: [0.0002, 0.004, 0.0001],
  CLASSIC_SPEED_FACTOR: [0.3, 3, 0.05],
  CLASSIC_MIN_SPEED: [0, 1, 0.05],
  CLASSIC_WINDOW_MS: [10, 120, 5],
  CLASSIC_SMOOTHING_MS: [0, 80, 1],
};

// (QUALITY no va aquí: tiene su propio selector arriba del panel)
const SETTINGS_RANGES = {
  MOUSE_SENSITIVITY: [0.0005, 0.01, 0.0001],
  CAMERA_PITCH_MIN: [0, 45, 1],
  CAMERA_PITCH_MAX: [30, 89, 1],
  CAMERA_PITCH_DEFAULT: [0, 89, 1],
  CAMERA_DISTANCE_MIN: [0.3, 3, 0.1],
  CAMERA_DISTANCE_MAX: [2, 20, 0.5],
  CAMERA_DISTANCE_DEFAULT: [0.5, 10, 0.1],
  ZOOM_STEP: [0.02, 0.5, 0.01],
  ZOOM_SMOOTHING: [1, 30, 0.5],
  FOLLOW_SMOOTHING: [1, 30, 0.5],
  CAMERA_COLLISION_MARGIN: [0, 0.5, 0.01],
  CAMERA_LOOK_HEIGHT: [0, 1, 0.01],
};

// network: la conexión (para enviar los cambios y leer las estadísticas)
// onSkipHole: "Saltar hoyo" (termina el hoyo ya; en juego libre, lo vuelve a empezar)
// onLoadHole(id): pedir al servidor que todos pasen a jugar ese hoyo ('lab', 'hole01'…)
// onQualityChange(nombre): se ha elegido otra calidad gráfica
// onToggle(visible): el panel se ha abierto o cerrado (empieza cerrado)
export function createDebugPanel({ network, onSkipHole, onLoadHole, onQualityChange, onToggle, audio = null }) {
  const gui = new GUI({ title: 'Ajustes (F1)' });

  gui.add({ skip: onSkipHole }, 'skip').name('Saltar hoyo');
  gui.add(settings, 'QUALITY', ['baja', 'media', 'alta']).name('Calidad').onChange(onQualityChange);

  // --- Datos en vivo de tu bola (solo lectura) ---
  const live = { status: '—', speed: '0.00 m/s', stopped: true, holed: false };
  const liveFolder = gui.addFolder('Bola en vivo');
  liveFolder.add(live, 'status').name('Estado').listen().disable();
  liveFolder.add(live, 'speed').name('Velocidad').listen().disable();
  liveFolder.add(live, 'stopped').name('Parada').listen().disable();
  liveFolder.add(live, 'holed').name('Embocada').listen().disable();

  // --- Red ---
  const net = { ping: '—', offset: '—', rate: '—', buffer: '—' };
  const netFolder = gui.addFolder('Red');
  netFolder.add(net, 'ping').name('Ping (ida y vuelta)').listen().disable();
  netFolder.add(net, 'offset').name('Desfase del reloj').listen().disable();
  netFolder.add(net, 'rate').name('Instantáneas/s').listen().disable();
  netFolder.add(net, 'buffer').name('Búfer').listen().disable();
  netFolder.add(settings, 'INTERP_DELAY', 0, 300, 5).name('INTERP_DELAY (ms)');
  // Simulador de mala red: retrasa o pierde instantáneas al recibirlas
  netFolder.add(network.simulator, 'delayMs', 0, 500, 10).name('Simular retraso (ms)');
  netFolder.add(network.simulator, 'lossPercent', 0, 90, 1).name('Simular pérdida (%)');
  netFolder.close();

  // --- Reglas (de desarrollo: las de verdad vienen de los ajustes de la sala) ---
  const rulesConfig = { maxStrokes: 15, resetPenalty: false };
  const sendRules = () => network.send(C2S.DEBUG_RULES, { ...rulesConfig });
  const rulesFolder = gui.addFolder('Reglas (servidor)');
  const rulesControllers = [
    rulesFolder.add(rulesConfig, 'maxStrokes', 1, 30, 1).name('Golpes máximos').onFinishChange(sendRules),
    rulesFolder.add(rulesConfig, 'resetPenalty').name('Penalización al reiniciar').onChange(sendRules),
  ];
  rulesFolder.close();

  // --- Golpe ---
  const shotFolder = gui.addFolder('Golpe');
  addAll(shotFolder, shotParams, SHOT_RANGES);
  shotFolder.close();
  const classicFolder = gui.addFolder('Golpe clásico');
  addAll(classicFolder, settings, CLASSIC_RANGES);
  classicFolder.close();

  // --- Cámara y ratón ---
  const cameraFolder = gui.addFolder('Cámara y ratón');
  addAll(cameraFolder, settings, SETTINGS_RANGES);
  cameraFolder.close();

  // --- Física: cada cambio se envía al servidor, que lo aplica al momento ---
  const physicsParams = defaultParams(); // copia local; la bienvenida trae los del servidor
  const physicsFolder = gui.addFolder('Física (servidor)');
  const physicsControllers = PHYSICS_PARAM_NAMES.map((name) => {
    const [min, max, step] = PHYSICS_RANGES[name];
    return physicsFolder
      .add(physicsParams, name, min, max, step)
      .onFinishChange((value) => network.send(C2S.DEBUG_PHYSICS, { name, value }));
  });
  // Materiales: una carpeta por superficie con su rozamiento, rebote y rodadura
  const surfacesFolder = physicsFolder.addFolder('Materiales');
  for (const [surface, values] of Object.entries(physicsParams.SURFACES)) {
    const folder = surfacesFolder.addFolder(surface);
    for (const field of SURFACE_FIELDS) {
      const [min, max, step] = SURFACE_RANGES[field];
      physicsControllers.push(
        folder
          .add(values, field, min, max, step)
          .name(SURFACE_LABELS[field])
          .onFinishChange((value) => network.send(C2S.DEBUG_PHYSICS, { surface, field, value })),
      );
    }
    folder.close();
  }
  surfacesFolder.close();
  physicsFolder.close();

  const lab = createLabFolder(gui, { network, onLoadHole });
  // Prompt 20c: el selector de rebote, solo en desarrollo (en modo partida el servidor lo ignoraría)
  const bounce = import.meta.env.DEV ? createBounceFolder(gui, { network, physicsParams }) : null;
  // Prompt 21: escuchar y ajustar cada sonido (solo desarrollo)
  if (import.meta.env.DEV && audio) createSoundFolder(gui, { audio, copyText });

  gui.add({ copy: () => copyConstants(physicsParams) }, 'copy').name('Copiar constantes');

  // F1: mostrar u ocultar (preventDefault evita que se abra la ayuda del navegador).
  // Empieza cerrado para que la pantalla de juego se vea limpia
  let visible = false;
  gui.show(visible);
  onToggle?.(visible);
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F1') return;
    event.preventDefault();
    visible = !visible;
    gui.show(visible);
    onToggle?.(visible);
  });

  // Al recibir la bienvenida: valores actuales del servidor (devParams solo llega en desarrollo)
  function setServerState({ config, devParams }) {
    if (config) {
      Object.assign(rulesConfig, config);
      for (const controller of rulesControllers) controller.updateDisplay();
    }
    if (devParams) {
      for (const name of PHYSICS_PARAM_NAMES) physicsParams[name] = devParams[name];
      // Se copian los valores dentro de los objetos que ya usan los controles del panel
      for (const [surface, values] of Object.entries(devParams.SURFACES)) Object.assign(physicsParams.SURFACES[surface], values);
      for (const controller of physicsControllers) controller.updateDisplay();
      bounce?.refresh();
    }
  }

  // me: tu jugador ({ status, respawning }); ball: tu bola interpolada; speed: m/s estimados;
  // bufferSize: instantáneas guardadas
  function update({ me, ball, speed, bufferSize }) {
    live.status = me ? (me.respawning ? 'reapareciendo' : me.status) : '—';
    live.speed = `${speed.toFixed(2)} m/s`;
    live.stopped = Boolean(ball?.parada);
    live.holed = Boolean(ball?.embocada);
    const { ping, offset, snapshotRate } = network.stats;
    net.ping = ping === null ? '—' : `${ping.toFixed(1)} ms`;
    net.offset = `${offset.toFixed(1)} ms`;
    net.rate = String(snapshotRate);
    net.buffer = String(bufferSize);
  }

  return { update, setServerState, setHole: lab.setHole, setShotStats: lab.setShotStats, physicsParams };
}

// --- Rebote (prompt 20b): presets para todos, tabla de medidas y constantes del preset ---
function createBounceFolder(gui, { network, physicsParams }) {
  const folder = gui.addFolder('Rebote');
  const names = Object.fromEntries(Object.entries(BOUNCE_PRESETS).map(([id, p]) => [p.nombre, id]));
  const state = { preset: 'actual', table: 'Mostrar tabla' };
  const selector = folder
    .add(state, 'preset', names)
    .name('Preset')
    .onChange((preset) => network.send(C2S.DEBUG_BOUNCE_PRESET, { preset }));
  const tableButton = folder
    .add(
      {
        show: async () => {
          tableButton.name('Midiendo…');
          const reply = await network.request(C2S.DEBUG_BOUNCE_TABLE, {}, 30000);
          tableButton.name('Mostrar tabla');
          showText(reply.ok ? reply.texto : `No se ha podido medir: ${reply.error}`);
        },
      },
      'show',
    )
    .name('Mostrar tabla');
  folder.add({ copy: () => copyText(bouncePresetConstants(state.preset), `preset "${BOUNCE_PRESETS[state.preset].nombre}"`) }, 'copy').name('Copiar constantes del preset');
  folder.close();
  return {
    // Tras la bienvenida o un cambio de preset: el selector dice el preset que hay en el servidor
    refresh() {
      const current = currentBouncePreset(physicsParams);
      if (current) state.preset = current;
      selector.name(current ? 'Preset' : 'Preset (cambiado a mano)');
      selector.updateDisplay();
    },
  };
}

// Panel de texto encima del juego (la tabla del rebote). Se cierra con su botón
let textPanel = null;
function showText(text) {
  if (!textPanel) {
    textPanel = document.createElement('div');
    Object.assign(textPanel.style, {
      position: 'fixed', left: '12px', top: '12px', bottom: '12px', maxWidth: 'calc(100vw - 280px)', overflow: 'auto',
      zIndex: 1000, background: 'rgba(8, 14, 24, 0.92)', color: '#e8f0ff', borderRadius: '8px', padding: '10px 14px',
      font: '12px/1.35 ui-monospace, Consolas, monospace',
    });
    const close = document.createElement('button');
    close.textContent = 'Cerrar';
    close.style.cssText = 'position:sticky;top:0;float:right;font:inherit;cursor:pointer';
    close.addEventListener('click', () => (textPanel.style.display = 'none'));
    const pre = document.createElement('pre');
    pre.style.margin = '0';
    textPanel.append(close, pre);
    document.body.appendChild(textPanel);
  }
  textPanel.querySelector('pre').textContent = text; // texto plano, nunca innerHTML
  textPanel.style.display = 'block';
  console.log(text);
}

// --- Laboratorio de física (shared/holes/lab.js) ---
// Cargar el laboratorio, ir a cada zona, dejar caer la bola y ver las medidas del último golpe.
function createLabFolder(gui, { network, onLoadHole }) {
  const folder = gui.addFolder('Laboratorio');
  folder.add({ load: () => onLoadHole('lab') }, 'load').name('Cargar laboratorio');
  folder.add({ back: () => onLoadHole('hole01') }, 'back').name('Volver a hole01');
  folder.add({ hole02: () => onLoadHole('hole02') }, 'hole02').name('Cargar hole02 (obstáculos)');
  folder.add({ hole03: () => onLoadHole('hole03') }, 'hole03').name('Cargar hole03 (cañón y agua)');
  folder.add({ castle: () => onLoadHole('lab-castillo') }, 'castle').name('Cargar laboratorio del castillo');

  // Controles que solo sirven dentro de un laboratorio (se desactivan en los demás hoyos). Las zonas y
  // los suelos para dejar caer salen de los datos del laboratorio cargado (lab o lab-castillo)
  let labData = null;
  const choice = { spot: 'pista', surface: 'cesped' };
  const above = (point, height) => ({ x: point.x, y: point.y + BALL_RADIUS + height, z: point.z });
  const goTo = () => labData && network.send(C2S.DEBUG_PLACE, above(labData.puntos[choice.spot], 0));
  const drop = (height) => labData && network.send(C2S.DEBUG_DROP, above(labData.caidas[choice.surface], height));
  let spotController = folder.add(choice, 'spot', ['pista']).name('Zona');
  const goToController = folder.add({ goTo }, 'goTo').name('Ir a la zona');
  let surfaceController = folder.add(choice, 'surface', ['cesped']).name('Caer sobre');
  const dropControllers = [
    folder.add({ drop1: () => drop(1) }, 'drop1').name('Dejar caer desde 1 m'),
    folder.add({ drop2: () => drop(2) }, 'drop2').name('Dejar caer desde 2 m'),
  ];
  const labOnly = () => [spotController, goToController, surfaceController, ...dropControllers];

  // Medidas del último golpe (las manda el servidor al terminar; ver shared/physics/shotStats.js)
  const shot = { distance: '—', straight: '—', maxHeight: '—', airTime: '—', bounces: '—', time: '—', end: '—' };
  const labels = {
    distance: 'Recorrido',
    straight: 'En línea recta',
    maxHeight: 'Altura máxima',
    airTime: 'En el aire',
    bounces: 'Botes',
    time: 'Hasta pararse',
    end: 'Final',
  };
  const statsFolder = folder.addFolder('Último golpe');
  for (const [key, label] of Object.entries(labels)) statsFolder.add(shot, key).name(label).listen().disable();
  folder.close();

  return {
    setHole(holeData) {
      labData = holeData.laboratorio ?? null;
      if (labData) {
        // Las listas de este laboratorio (options() cambia el control por uno nuevo)
        const spots = Object.keys(labData.puntos);
        const surfaces = Object.keys(labData.caidas ?? {});
        if (!spots.includes(choice.spot)) choice.spot = spots[0];
        if (!surfaces.includes(choice.surface)) choice.surface = surfaces[0];
        spotController = spotController.options(spots).name('Zona');
        surfaceController = surfaceController.options(surfaces.length ? surfaces : ['—']).name('Caer sobre');
      }
      for (const controller of labOnly()) controller.enable(Boolean(labData));
    },
    setShotStats(stats) {
      Object.assign(shot, {
        distance: `${stats.distance.toFixed(2)} m`,
        straight: `${stats.straight.toFixed(2)} m`,
        maxHeight: `${(stats.maxHeight * 100).toFixed(1)} cm`,
        airTime: `${stats.airTime.toFixed(2)} s`,
        bounces: String(stats.bounces),
        time: `${stats.time.toFixed(2)} s`,
        end: stats.end,
      });
    },
  };
}

function addAll(folder, object, ranges, onChange) {
  for (const [name, [min, max, step]] of Object.entries(ranges)) {
    const controller = folder.add(object, name, min, max, step);
    if (onChange) controller.onChange(onChange);
  }
}

// Genera los bloques listos para pegar en shared/constants.js y en client/settings.js
function copyConstants(physicsParams) {
  const shared = [
    ...PHYSICS_PARAM_NAMES.map((name) => [name, physicsParams[name]]),
    ...Object.entries(shotParams),
  ]
    .map(([name, value]) => `export const ${name} = ${formatValue(name, value)};`)
    .join('\n');
  const surfaces = `export const SURFACES = {\n${Object.entries(physicsParams.SURFACES)
    .map(([surface, values]) => `  ${surface}: { ${SURFACE_FIELDS.map((field) => `${field}: ${formatValue(field, values[field])}`).join(', ')} },`)
    .join('\n')}\n};`;
  const client = `export const settings = {\n${Object.entries(settings)
    .map(([name, value]) => `  ${name}: ${formatValue(name, value)},`)
    .join('\n')}\n};`;
  const text = `// --- shared/constants.js ---\n${shared}\n\n${surfaces}\n\n// --- client/settings.js ---\n${client}`;
  copyText(text, 'constantes actuales');
}

// El portapapeles solo funciona en "contexto seguro" (https o localhost). Si se abre el juego por la
// IP de la red (http), el navegador no lo permite: entonces se copia de la consola
function copyText(text, what) {
  console.log(`Copiar (${what}):\n${text}`);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(
      () => console.log('Copiadas al portapapeles.'),
      (error) => console.warn('No se pudieron copiar al portapapeles; cópialas de la consola.', error),
    );
  } else {
    console.warn('El portapapeles no está disponible aquí (abre el juego en localhost); cópialas de la consola.');
  }
}

function formatValue(name, value) {
  if (typeof value === 'string') return `'${value}'`;
  // El paso se lee mejor como fracción: 1 / 120
  if (name === 'PHYSICS_STEP') {
    const perSecond = Math.round(1 / value);
    if (Math.abs(1 / perSecond - value) < 1e-9) return `1 / ${perSecond}`;
  }
  return String(Number(value.toFixed(4)));
}
