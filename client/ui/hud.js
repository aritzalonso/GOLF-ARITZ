// HUD: lo que se ve encima del juego mientras se juega.
// - Arriba en el centro: "Hoyo N", "Par X" y el temporizador (m:ss; rojo y latiendo al final).
// - Abajo a la izquierda: golpes actuales / máximo.
// - Mira en el centro con el cursor bloqueado.
// - Barra de fuerza mientras se apunta.
// - Ayuda de teclas (H la oculta; se recuerda en el navegador).

import './hud.css';

const HELP_STORAGE_KEY = 'golf.ayudaOculta';

function element(className, parent = document.body, tag = 'div') {
  const el = document.createElement(tag);
  el.className = className;
  parent.appendChild(el);
  return el;
}

export function createHud() {
  // --- Hoyo y par (se rellenan con setHole cuando el servidor dice qué hoyo se juega) ---
  const top = element('hud-top');
  top.hidden = true;
  const hole = element('hud-hole outlined', top);
  const parChip = element('hud-par ui-panel', top);
  const timer = element('hud-timer ui-panel', top);
  timer.hidden = true;
  let lastTimerText = '';

  // Tiempo que le queda al hoyo, en segundos (null: sin temporizador). Los últimos 30 s, en rojo
  function setTimer(seconds) {
    timer.hidden = seconds === null;
    if (seconds === null) return;
    const whole = Math.max(0, Math.ceil(seconds));
    const text = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
    if (text !== lastTimerText) timer.textContent = lastTimerText = text;
    timer.classList.toggle('is-ending', whole <= 30);
  }

  function setHole(holeNumber, par) {
    hole.textContent = `Hoyo ${holeNumber}`;
    parChip.textContent = `Par ${par}`;
    top.hidden = false;
  }

  // --- Golpes ---
  const strokes = element('hud-strokes ui-panel');
  strokes.innerHTML =
    '<div class="hud-strokes__label">GOLPES</div>' +
    '<div class="hud-strokes__value"><span class="hud-strokes__count">0</span><span class="hud-strokes__max"></span></div>';
  const count = strokes.querySelector('.hud-strokes__count');
  const max = strokes.querySelector('.hud-strokes__max');
  let lastCount = 0;

  // --- Mira ---
  const crosshair = element('crosshair');
  crosshair.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';

  // --- Barra de fuerza ---
  const power = element('power ui-panel');
  power.innerHTML =
    '<div class="power__track"><div class="power__cover"></div>' +
    '<div class="power__tick" style="left:25%"></div><div class="power__tick" style="left:50%"></div>' +
    '<div class="power__tick" style="left:75%"></div></div>' +
    '<div class="power__max">MAX</div><div class="power__pct">0%</div>';
  const cover = power.querySelector('.power__cover');
  const percent = power.querySelector('.power__pct');

  // --- Ayuda de teclas ---
  const help = element('help-bar ui-panel');
  help.innerHTML = [
    ['R', 'Reiniciar bola'],
    ['V', 'Cámara libre'],
    ['Tab', 'Marcador'],
    ['T', 'Chat'],
    ['Esc', 'Menú'],
    ['F1', 'Ajustes'],
    ['H', 'Ocultar ayuda'],
  ]
    .map(([key, text]) => `<span class="help-bar__item"><span class="kbd">${key}</span>${text}</span>`)
    .join('');
  help.hidden = loadHelpHidden();

  // locked: cursor bloqueado; playing: se ve la partida (sin menú ni cámara de depuración);
  // power: fuerza 0..1 mientras se apunta (null si no); strokeCount / maxStrokes: golpes
  function update({ locked, playing, power: force, strokeCount, maxStrokes }) {
    crosshair.hidden = !locked;

    // Golpes: rebota al subir; naranja y rojo cerca del máximo
    count.textContent = String(strokeCount);
    max.textContent = `/ ${maxStrokes}`;
    if (strokeCount > lastCount) {
      count.classList.remove('bump');
      void count.offsetWidth; // fuerza a reiniciar la animación
      count.classList.add('bump');
    }
    lastCount = strokeCount;
    const left = maxStrokes - strokeCount;
    count.style.setProperty('--tone', left <= 1 ? 'var(--red)' : left <= 3 ? 'var(--orange)' : '#fff');

    // Fuerza
    const aiming = force !== null && playing;
    power.classList.toggle('is-visible', aiming);
    if (aiming) {
      const pct = Math.round(force * 100);
      cover.style.width = `${100 - force * 100}%`;
      percent.textContent = `${pct}%`;
      power.classList.toggle('is-full', pct >= 100);
    }

    help.style.visibility = playing ? 'visible' : 'hidden';
  }

  function toggleHelp() {
    help.hidden = !help.hidden;
    saveHelpHidden(help.hidden);
  }

  // --- Prompt 19: la fuerza dada, un momento tras cada golpe ("62 %"), y la cámara libre ---
  const shotPower = element('hud-shot-power outlined');
  shotPower.hidden = true;
  let shotPowerTimer = null;
  function showShotPower(percent) {
    shotPower.textContent = `${percent} %`;
    shotPower.hidden = false;
    shotPower.classList.remove('is-showing');
    void shotPower.offsetWidth; // reinicia la animación
    shotPower.classList.add('is-showing');
    clearTimeout(shotPowerTimer);
    shotPowerTimer = setTimeout(() => (shotPower.hidden = true), 1400);
  }
  const freeCamLabel = element('hud-free-camera ui-panel');
  freeCamLabel.innerHTML = 'Cámara libre · <span class="kbd">V</span> para volver · <span class="kbd">WASD</span> <span class="kbd">Q</span> <span class="kbd">E</span> <span class="kbd">Shift</span>';
  freeCamLabel.hidden = true;
  const setFreeCamera = (active) => (freeCamLabel.hidden = !active);

  return { update, setHole, setTimer, toggleHelp, showShotPower, setFreeCamera };
}

function loadHelpHidden() {
  try {
    return localStorage.getItem(HELP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveHelpHidden(hidden) {
  try {
    localStorage.setItem(HELP_STORAGE_KEY, hidden ? '1' : '0');
  } catch {
    // No pasa nada si no se puede guardar
  }
}
