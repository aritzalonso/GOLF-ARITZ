// Menú de inicio y de pausa. Aparece siempre que el cursor no está bloqueado (al empezar y al
// pulsar Esc durante el juego). El botón "Jugar" / "Continuar" bloquea el cursor.
// El anfitrión tiene además "Volver a la sala" (devuelve a todos a la sala) y, durante un hoyo,
// "Terminar hoyo" (con su confirmación aquí mismo, sin el confirm() del navegador).

import './menu.css';
import { icons } from './icons.js';
import { logoHtml } from './logo.js';

// La línea del golpe cambia con el modo (prompt 19); se rellena en update
const STROKE_TEXT = {
  clasico: 'Mantén clic, lleva el ratón hacia ti y empújalo: golpear (la fuerza es la velocidad del palo)',
  alternativo: 'Mantén clic izquierdo, tira hacia atrás y suelta: golpear',
};
const CONTROLS = [
  [icons.mouseMove, 'Mover el ratón: girar la cámara'],
  [icons.mouseLeft, '<span class="menu__stroke-text"></span>'],
  [icons.mouseRight, 'Clic derecho: cancelar el golpe'],
  ['<span class="kbd">V</span>', 'Cámara libre (WASD, Q/E, Shift)'],
  [icons.mouseWheel, 'Rueda: acercar o alejar'],
  ['<span class="kbd">R</span>', 'Reiniciar la bola'],
  ['<span class="kbd">T</span>', 'Chat (Enter envía, Esc cierra)'],
  ['<span class="kbd">Tab</span>', 'Marcador (mantener)'],
  [icons.mouseLeft, 'Espectador: cambiar de jugador'],
  ['<span class="kbd">Esc</span>', 'Abrir este menú'],
  ['<span class="kbd">H</span>', 'Ocultar la ayuda de teclas'],
  ['<span class="kbd">F1</span>', 'Panel de ajustes'],
];

// onPlay(): intenta bloquear el cursor; devuelve (o promete) true si lo ha conseguido
// onBackToLobby(): el anfitrión pulsa "Volver a la sala"
// onEndHole(): el anfitrión confirma "Terminar hoyo"
// onOptions(): abrir el menú de opciones (prompt 19); getStrokeMode(): 'clasico' | 'alternativo'
// onBackToEditor() (prompt 26a): al probar un hoyo del editor, "Volver al editor"
export function createMenu({ onPlay, onBackToLobby, onEndHole, onBackToEditor = () => {}, onOptions = () => {}, getStrokeMode = () => 'clasico' }) {
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.innerHTML = `
    <div class="menu__card">
      ${logoHtml()}
      <button class="menu__play" type="button">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>
        <span class="menu__play-text">Jugar</span>
      </button>
      <div class="menu__hint" hidden>Espera un segundo y vuelve a pulsar</div>
      <button class="menu__lobby menu__options" type="button">Opciones</button>
      <div class="menu__host">
        <button class="menu__lobby menu__editor" type="button" hidden>Volver al editor</button>
        <button class="menu__lobby menu__to-lobby" type="button" hidden>Volver a la sala (para todos)</button>
        <button class="menu__lobby menu__end-hole" type="button" hidden>Terminar hoyo (para todos)</button>
      </div>
      <div class="menu__confirm ui-panel" hidden>
        <div class="menu__confirm-title">¿Terminar el hoyo para todos?</div>
        <div class="menu__confirm-text">Los que no hayan acabado se apuntan golpes máximos + 2.</div>
        <div class="menu__confirm-buttons">
          <button class="menu__lobby menu__confirm-yes" type="button">Sí, terminar</button>
          <button class="menu__lobby menu__confirm-no" type="button">Cancelar</button>
        </div>
      </div>
      <div class="menu__controls ui-panel">
        <div class="menu__controls-title">CONTROLES</div>
        ${CONTROLS.map(
          ([keys, text]) =>
            `<div class="control"><span class="control__keys">${keys}</span><span class="control__text">${text}</span></div>`,
        ).join('')}
        <a class="menu__sheet" href="/ayuda" target="_blank">Instrucciones para imprimir</a>
      </div>
    </div>`;
  document.body.appendChild(menu);

  const button = menu.querySelector('.menu__play');
  const buttonText = menu.querySelector('.menu__play-text');
  const hint = menu.querySelector('.menu__hint');
  const lobbyButton = menu.querySelector('.menu__to-lobby');
  const editorButton = menu.querySelector('.menu__editor');
  editorButton.addEventListener('click', () => onBackToEditor());
  menu.querySelector('.menu__options').addEventListener('click', () => onOptions());
  const strokeText = menu.querySelector('.menu__stroke-text');
  lobbyButton.addEventListener('click', () => onBackToLobby?.());
  const endHoleButton = menu.querySelector('.menu__end-hole');
  const confirm = menu.querySelector('.menu__confirm');
  endHoleButton.addEventListener('click', () => (confirm.hidden = false));
  menu.querySelector('.menu__confirm-no').addEventListener('click', () => (confirm.hidden = true));
  menu.querySelector('.menu__confirm-yes').addEventListener('click', () => {
    confirm.hidden = true;
    onEndHole?.();
  });
  let started = false;

  button.addEventListener('click', async () => {
    hint.hidden = true;
    const ok = await onPlay();
    // Chrome no deja volver a bloquear el cursor justo después de pulsar Esc
    if (!ok) hint.hidden = false;
  });

  // visible: si se debe mostrar (cursor libre y sin cámara de depuración); host: si eres el anfitrión;
  // canEndHole: si ahora se puede terminar el hoyo (partida, durante un hoyo)
  function update({ visible, host = false, canEndHole = false, testing = false }) {
    strokeText.textContent = STROKE_TEXT[getStrokeMode()] ?? STROKE_TEXT.clasico;
    lobbyButton.hidden = !host || testing;
    editorButton.hidden = !testing;
    endHoleButton.hidden = !(host && canEndHole);
    if (endHoleButton.hidden || !visible) confirm.hidden = true;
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
