// Panel de ajustes con lil-gui (solo para desarrollo). F1 lo muestra u oculta.

import GUI from 'lil-gui';
import { PHYSICS_PARAM_NAMES } from '@shared/physics/params.js';

// Rango de cada parámetro en el panel: [mínimo, máximo, paso]
const RANGES = {
  PHYSICS_STEP: [1 / 240, 1 / 30, 0.0001],
  GRAVITY: [0, 30, 0.1],
  BALL_DENSITY: [0.1, 10, 0.1],
  FLOOR_FRICTION: [0, 2, 0.01],
  FLOOR_RESTITUTION: [0, 1, 0.01],
  WALL_FRICTION: [0, 2, 0.01],
  WALL_RESTITUTION: [0, 1, 0.01],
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

export function createDebugPanel({ physics, ballId, spawn }) {
  const gui = new GUI({ title: 'Ajustes (F1)' });

  // --- Golpe de prueba (temporal: el golpe de verdad llega en el prompt 4) ---
  const shot = {
    angle: 0,
    speed: 4,
    hit() {
      // Ángulo como "rot": 0 = norte (-Z), en sentido horario visto desde arriba
      const radians = (shot.angle * Math.PI) / 180;
      const ok = physics.hit(ballId, { x: Math.sin(radians), z: -Math.cos(radians) }, shot.speed);
      if (!ok) console.log('No se puede golpear: la bola no está parada (o ya ha embocado).');
    },
    reset() {
      physics.placeBall(ballId, spawn);
    },
  };
  const shotFolder = gui.addFolder('Golpe de prueba');
  shotFolder.add(shot, 'angle', 0, 360, 1).name('Ángulo (0 = norte)');
  shotFolder.add(shot, 'speed', 0, physics.params.MAX_SHOT_SPEED, 0.1).name('Velocidad (m/s)');
  shotFolder.add(shot, 'hit').name('Golpear');
  shotFolder.add(shot, 'reset').name('Volver a la salida');

  // --- Datos en vivo (solo lectura) ---
  const live = { speed: '0.00 m/s', onGround: false, surface: '—', stopped: true, holed: false };
  const liveFolder = gui.addFolder('Bola en vivo');
  liveFolder.add(live, 'speed').name('Velocidad').listen().disable();
  liveFolder.add(live, 'onGround').name('En el suelo').listen().disable();
  liveFolder.add(live, 'surface').name('Superficie').listen().disable();
  liveFolder.add(live, 'stopped').name('Parada').listen().disable();
  liveFolder.add(live, 'holed').name('Embocada').listen().disable();

  // --- Física: cada cambio se aplica al momento al mundo ---
  const physicsFolder = gui.addFolder('Física');
  for (const name of PHYSICS_PARAM_NAMES) {
    const [min, max, step] = RANGES[name];
    physicsFolder.add(physics.params, name, min, max, step).onChange(() => physics.applyParams());
  }
  physicsFolder.close();

  gui.add({ copy: () => copyConstants(physics.params) }, 'copy').name('Copiar constantes');

  // F1: mostrar u ocultar (preventDefault evita que se abra la ayuda del navegador)
  let visible = true;
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F1') return;
    event.preventDefault();
    visible = !visible;
    gui.show(visible);
  });

  function update(states) {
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

// Genera el bloque de constantes listo para pegar en shared/constants.js
function copyConstants(params) {
  const text = PHYSICS_PARAM_NAMES.map((name) => `export const ${name} = ${formatValue(name, params[name])};`).join('\n');
  console.log(`Constantes de física actuales:\n${text}`);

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
  // El paso se lee mejor como fracción: 1 / 120
  if (name === 'PHYSICS_STEP') {
    const perSecond = Math.round(1 / value);
    if (Math.abs(1 / perSecond - value) < 1e-9) return `1 / ${perSecond}`;
  }
  return String(Number(value.toFixed(4)));
}
