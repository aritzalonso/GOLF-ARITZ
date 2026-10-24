// Interfaz en pantalla (HTML encima del canvas):
// - overlay "Haz clic para jugar" cuando el cursor no está bloqueado;
// - mira en el centro con el cursor bloqueado;
// - barra de fuerza mientras se apunta;
// - contador de golpes.

import { powerColor } from '../aimArrow.js';

export function createHud({ onRequestLock }) {
  const overlay = element('div', 'lock-overlay');
  overlay.innerHTML = '<div class="lock-overlay__title">Haz clic para jugar</div>' +
    '<div class="lock-overlay__hint">Ratón: girar · Mantén clic izquierdo y tira hacia atrás: golpear · ' +
    'Clic derecho: cancelar · Rueda: zoom · Esc: soltar el ratón</div>';
  overlay.addEventListener('click', onRequestLock);

  const crosshair = element('div', 'crosshair');

  const powerBar = element('div', 'power-bar');
  const powerFill = element('div', 'power-bar__fill');
  powerBar.appendChild(powerFill);

  const strokes = element('div', 'strokes');

  // locked: cursor bloqueado; debugCamera: cámara F4 activa;
  // power: fuerza 0..1 mientras se apunta (null si no); strokeCount: golpes en este hoyo
  function update({ locked, debugCamera, power, strokeCount }) {
    overlay.hidden = locked || debugCamera;
    crosshair.hidden = !locked;
    powerBar.hidden = power === null;
    if (power !== null) {
      powerFill.style.width = `${(power * 100).toFixed(1)}%`;
      powerFill.style.background = powerColor(power).getStyle();
    }
    strokes.textContent = `Golpes: ${strokeCount}`;
  }

  return { update };
}

function element(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  document.body.appendChild(el);
  return el;
}
