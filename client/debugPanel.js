// Panel de ajustes con lil-gui (solo para desarrollo). F1 lo muestra u oculta.

import GUI from 'lil-gui';
import { PHYSICS_PARAM_NAMES } from '@shared/physics/params.js';
import { shotParams } from './putter.js';
import { settings } from './settings.js';

// Rango de cada valor en el panel: [mínimo, máximo, paso]
const PHYSICS_RANGES = {
  PHYSICS_STEP: [1 / 240, 1 / 30, 0.0001],
  GRAVITY: [0, 30, 0.1],
  BALL_DENSITY: [0.1, 10, 0.1],
  FLOOR_FRICTION: [0, 2, 0.01],
  FLOOR_RESTITUTION: [0, 1, 0.01],
  WALL_FRICTION: [0, 2, 0.01],
  WALL_RESTITUTION: [0, 1, 0.01],
  WALL_HARD_HIT_SPEED: [0, 20, 0.5],
  WALL_HARD_HIT_LOSS: [0, 0.3, 0.005],
  WALL_HARD_HIT_MAX_LOSS: [0, 0.9, 0.01],
  MAX_GROUND_BOUNCE_UP: [0, 3, 0.05],
  CUP_RESTITUTION: [0, 1, 0.01],
  ROLLING_RESISTANCE: [0, 5, 0.05],
  LINEAR_DAMPING: [0, 3, 0.01],
  ANGULAR_DAMPING: [0, 3, 0.01],
  STOP_SPEED: [0, 0.5, 0.01],
  STOP_TIME: [0, 2, 0.05],
  CUP_LIP_MAX_UP_SPEED: [0, 5, 0.1],
  MAX_SHOT_SPEED: [1, 30, 0.5],
  MAX_BALL_SPEED: [1, 50, 0.5],
  GROUND_RAY_MARGIN: [0, 0.2, 0.005],
};

const SHOT_RANGES = {
  PULL_MAX: [50, 1000, 10],
  PULL_MIN: [0, 50, 1],
  POWER_CURVE: [0.5, 3, 0.05],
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

// onRestartHole: "Reiniciar hoyo" (todo a cero usando las reglas)
// onQualityChange(nombre): se ha elegido otra calidad gráfica
// onToggle(visible): el panel se ha abierto o cerrado (empieza cerrado)
export function createDebugPanel({ physics, rules, ballId, onRestartHole, onQualityChange, onToggle }) {
  const gui = new GUI({ title: 'Ajustes (F1)' });

  gui.add({ restart: onRestartHole }, 'restart').name('Reiniciar hoyo');
  gui.add(settings, 'QUALITY', ['baja', 'media', 'alta']).name('Calidad').onChange(onQualityChange);

  // --- Datos en vivo (solo lectura) ---
  const live = { status: '—', speed: '0.00 m/s', onGround: false, surface: '—', stopped: true, holed: false };
  const liveFolder = gui.addFolder('Bola en vivo');
  liveFolder.add(live, 'status').name('Estado').listen().disable();
  liveFolder.add(live, 'speed').name('Velocidad').listen().disable();
  liveFolder.add(live, 'onGround').name('En el suelo').listen().disable();
  liveFolder.add(live, 'surface').name('Superficie').listen().disable();
  liveFolder.add(live, 'stopped').name('Parada').listen().disable();
  liveFolder.add(live, 'holed').name('Embocada').listen().disable();

  // --- Reglas (en el prompt 8 vendrán de los ajustes de la sala) ---
  const rulesFolder = gui.addFolder('Reglas');
  rulesFolder.add(rules.config, 'maxStrokes', 1, 30, 1).name('Golpes máximos');
  rulesFolder.add(rules.config, 'resetPenalty').name('Penalización al reiniciar');
  rulesFolder.close();

  // --- Golpe ---
  const shotFolder = gui.addFolder('Golpe');
  addAll(shotFolder, shotParams, SHOT_RANGES);
  shotFolder.close();

  // --- Cámara y ratón ---
  const cameraFolder = gui.addFolder('Cámara y ratón');
  addAll(cameraFolder, settings, SETTINGS_RANGES);
  cameraFolder.close();

  // --- Física: cada cambio se aplica al momento al mundo ---
  const physicsFolder = gui.addFolder('Física');
  addAll(physicsFolder, physics.params, PHYSICS_RANGES, () => physics.applyParams());
  physicsFolder.close();

  gui.add({ copy: () => copyConstants(physics.params) }, 'copy').name('Copiar constantes');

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

  function update(states) {
    const player = rules.getPlayers().find((p) => p.id === ballId);
    live.status = player ? (player.respawning ? 'reapareciendo' : player.status) : '—';
    const state = states.find((s) => s.id === ballId);
    if (!state) return;
    live.speed = `${state.speed.toFixed(2)} m/s`;
    live.onGround = state.onGround;
    live.surface = state.surface ?? '— (aire)';
    live.stopped = state.stopped;
    live.holed = state.holed;
  }

  return { update };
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
  const client = `export const settings = {\n${Object.entries(settings)
    .map(([name, value]) => `  ${name}: ${formatValue(name, value)},`)
    .join('\n')}\n};`;
  const text = `// --- shared/constants.js ---\n${shared}\n\n// --- client/settings.js ---\n${client}`;
  console.log(`Constantes actuales:\n${text}`);

  // El portapapeles solo funciona en "contexto seguro" (https o localhost). Si se abre el
  // juego por la IP de la red (http), el navegador no lo permite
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
