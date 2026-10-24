// Interfaz en pantalla (HTML encima del canvas):
// - overlay "Haz clic para jugar" cuando el cursor no está bloqueado;
// - nombre del hoyo y par, arriba en el centro;
// - mira en el centro con el cursor bloqueado;
// - barra de fuerza mientras se apunta;
// - contador de golpes "Golpes: N / máximo".

import { powerColor } from '../aimArrow.js';

export function createHud({ onRequestLock, holeName, par }) {
  const overlay = element('div', 'lock-overlay');
  overlay.innerHTML =
    '<div class="lock-overlay__title">Haz clic para jugar</div>' +
    '<div class="lock-overlay__hint">Ratón: girar · Mantén clic izquierdo y tira hacia atrás: golpear · ' +
    'Clic derecho: cancelar · Rueda: zoom · R: reiniciar bola · Esc: soltar el ratón</div>';
  overlay.addEventListener('click', onRequestLock);

  const title = element('div', 'hole-title');
  title.textContent = `${holeName} · Par ${par}`;

  const crosshair = element('div', 'crosshair');

  const powerBar = element('div', 'power-bar');
  const powerFill = element('div', 'power-bar__fill');
  powerBar.appendChild(powerFill);

  const strokes = element('div', 'strokes');

  // locked: cursor bloqueado; debugCamera: cámara F4 activa;
  // power: fuerza 0..1 mientras se apunta (null si no); strokeCount / maxStrokes: golpes
  function update({ locked, debugCamera, power, strokeCount, maxStrokes }) {
    overlay.hidden = locked || debugCamera;
    crosshair.hidden = !locked;
    powerBar.hidden = power === null;
    if (power !== null) {
      powerFill.style.width = `${(power * 100).toFixed(1)}%`;
      powerFill.style.background = powerColor(power).getStyle();
    }
    strokes.textContent = `Golpes: ${strokeCount} / ${maxStrokes}`;
  }

  return { update };
}

function element(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  document.body.appendChild(el);
  return el;
}
