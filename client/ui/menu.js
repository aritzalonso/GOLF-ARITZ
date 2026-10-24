// Menú de inicio y de pausa. Aparece siempre que el cursor no está bloqueado (al empezar y al
// pulsar Esc durante el juego). El botón "Jugar" / "Continuar" bloquea el cursor.

import './menu.css';
import { icons } from './icons.js';
import { GAME_NAME, GAME_SUBTITLE } from '../gameInfo.js';

const CONTROLS = [
  [icons.mouseMove, 'Mover el ratón: girar la cámara'],
  [icons.mouseLeft, 'Mantén clic izquierdo y tira hacia atrás: golpear'],
  [icons.mouseRight, 'Clic derecho: cancelar el golpe'],
  [icons.mouseWheel, 'Rueda: acercar o alejar'],
  ['<span class="kbd">R</span>', 'Reiniciar la bola'],
  ['<span class="kbd">Esc</span>', 'Abrir este menú'],
  ['<span class="kbd">H</span>', 'Ocultar la ayuda de teclas'],
  ['<span class="kbd">F1</span>', 'Panel de ajustes'],
];

// onPlay(): intenta bloquear el cursor; devuelve (o promete) true si lo ha conseguido
export function createMenu({ onPlay }) {
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.innerHTML = `
    <div class="menu__card">
      <div class="logo">
        <div class="logo__row">
          <div class="logo__icon">${icons.logo}</div>
          <div class="logo__title" data-text="${GAME_NAME}"><span class="logo__fill">${GAME_NAME}</span></div>
        </div>
        <div class="logo__subtitle outlined">${GAME_SUBTITLE}</div>
      </div>
      <button class="menu__play" type="button">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>
        <span class="menu__play-text">Jugar</span>
      </button>
      <div class="menu__hint" hidden>Espera un segundo y vuelve a pulsar</div>
      <div class="menu__controls ui-panel">
        <div class="menu__controls-title">CONTROLES</div>
        ${CONTROLS.map(
          ([keys, text]) =>
            `<div class="control"><span class="control__keys">${keys}</span><span class="control__text">${text}</span></div>`,
        ).join('')}
      </div>
    </div>`;
  document.body.appendChild(menu);

  const button = menu.querySelector('.menu__play');
  const buttonText = menu.querySelector('.menu__play-text');
  const hint = menu.querySelector('.menu__hint');
  let started = false;

  button.addEventListener('click', async () => {
    hint.hidden = true;
    const ok = await onPlay();
    // Chrome no deja volver a bloquear el cursor justo después de pulsar Esc
    if (!ok) hint.hidden = false;
  });

  // visible: si se debe mostrar (cursor libre y sin cámara de depuración)
  function update({ visible }) {
    if (visible === !menu.hidden) return;
    menu.hidden = !visible;
    if (!visible) {
      started = true;
      hint.hidden = true;
    } else {
      buttonText.textContent = started ? 'Continuar' : 'Jugar';
    }
  }

  return { update };
}
