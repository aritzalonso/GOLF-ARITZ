// Pantalla de sala de espera (encima del recorrido, que se ve girando de fondo):
// - arriba: el recorrido elegido y, en grande, la dirección para que se unan los amigos;
// - a la izquierda: los jugadores (bola de color, nombre, corona del anfitrión, ping o
//   "desconectado (reconectando…)");
// - a la derecha: los ajustes (los cambia el anfitrión; los demás los ven en directo);
// - abajo: la fila de tarjetas de recorrido (courseCards.js) y "Empezar" (anfitrión) o
//   "Esperando al anfitrión…". El chat va abajo a la izquierda.
// Todo texto de otros jugadores va con textContent.

import './lobby.css';
import { LOBBY_SETTINGS, formatTime } from '@shared/lobbySettings.js';
import { getCourse } from '@shared/courses/index.js';
import { colorById } from '@shared/players.js';
import { createCourseCards } from './courseCards.js';

const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l-1.6-10-4.9 4.2L12 5l-2.5 7.2L4.6 8z" fill="#ffd23f" stroke="#0f1d2b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

// onChange(cambios): el anfitrión cambia un ajuste (promesa con la respuesta del servidor)
// onStart(): el anfitrión pulsa "Empezar"
// onOptions(): abrir el menú de opciones (prompt 19)
export function createLobbyScreen({ onChange, onStart, onOptions = () => {} }) {
  const root = document.createElement('div');
  root.className = 'lobby';
  root.hidden = true;
  root.innerHTML = `
    <div class="lobby__top">
      <div class="lobby__title outlined">Sala de espera</div>
      <div class="lobby__course outlined"></div>
    </div>
    <div class="lobby__join ui-panel">
      <div class="lobby__join-label">Para unirse, escribid en el navegador:</div>
      <div class="lobby__join-url"></div>
    </div>
    <div class="lobby__players ui-panel">
      <div class="lobby__panel-title">JUGADORES <span class="lobby__count"></span></div>
      <div class="lobby__list"></div>
    </div>
    <div class="lobby__settings ui-panel">
      <div class="lobby__panel-title">AJUSTES <span class="lobby__who"></span></div>
      <div class="lobby__rows"></div>
      <div class="lobby__error" hidden></div>
      <button class="menu__lobby lobby__options" type="button">Opciones</button>
    </div>
    <div class="lobby__bottom">
      <div class="lobby__courses"></div>
      <button class="menu__play lobby__start" type="button" hidden><span>Empezar</span></button>
      <div class="lobby__waiting outlined" hidden>Esperando al anfitrión…</div>
    </div>`;
  document.body.appendChild(root);

  const courseBox = root.querySelector('.lobby__course');
  const joinUrl = root.querySelector('.lobby__join-url');
  const list = root.querySelector('.lobby__list');
  const count = root.querySelector('.lobby__count');
  const who = root.querySelector('.lobby__who');
  const errorBox = root.querySelector('.lobby__error');
  const startButton = root.querySelector('.lobby__start');
  const cards = createCourseCards({ onSelect: (id) => change('course', id) });
  root.querySelector('.lobby__courses').appendChild(cards.element);
  const waiting = root.querySelector('.lobby__waiting');
  startButton.addEventListener('click', () => onStart());
  root.querySelector('.lobby__options').addEventListener('click', () => onOptions());

  let current = null; // último estado de la sala
  let amHost = false;

  async function change(name, value) {
    errorBox.hidden = true;
    const reply = await onChange({ [name]: value });
    if (reply && !reply.ok) {
      errorBox.textContent = reply.error;
      errorBox.hidden = false;
    }
  }

  // --- Filas de ajustes (se crean una vez y se actualizan) ---
  const rows = root.querySelector('.lobby__rows');
  const controls = {};
  for (const [name, spec] of Object.entries(LOBBY_SETTINGS)) {
    if (spec.type === 'course') continue; // el recorrido se elige con las tarjetas
    const row = document.createElement('div');
    row.className = 'setting';
    const label = document.createElement('div');
    label.className = 'setting__label';
    label.textContent = spec.label;
    if (spec.soon) {
      const soon = document.createElement('span');
      soon.className = 'setting__soon';
      soon.textContent = 'próximamente';
      label.appendChild(soon);
    }
    const control = document.createElement('div');
    control.className = 'setting__control';
    row.append(label, control);
    rows.appendChild(row);

    if (spec.type === 'number') {
      const minus = button('−', () => change(name, Math.max(spec.min, current.ajustes[name] - spec.step)));
      const value = document.createElement('span');
      value.className = 'setting__value';
      const plus = button('+', () => change(name, Math.min(spec.max, current.ajustes[name] + spec.step)));
      control.append(minus, value, plus);
      controls[name] = (v, editable) => {
        value.textContent = name === 'holeTime' ? formatTime(v) : String(v);
        minus.disabled = !editable || v <= spec.min;
        plus.disabled = !editable || v >= spec.max;
      };
    } else if (spec.type === 'boolean') {
      const toggle = button('', () => change(name, !current.ajustes[name]));
      toggle.classList.add('setting__toggle');
      control.append(toggle);
      controls[name] = (v, editable) => {
        toggle.textContent = v ? 'Sí' : 'No';
        toggle.classList.toggle('is-on', v);
        toggle.disabled = !editable;
      };
    }
  }

  function button(text, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'setting__button';
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  // state: estado de la sala (S2C.LOBBY); myId: tu id
  function update(state, myId) {
    current = state;
    amHost = state.anfitrion === myId;
    const course = getCourse(state.ajustes.course);
    courseBox.textContent = course ? `Recorrido: ${course.nombre} — ${course.descripcion}` : '';
    joinUrl.textContent = state.direccion;

    // Jugadores
    list.replaceChildren();
    for (const player of state.jugadores) {
      const row = document.createElement('div');
      row.className = `player${player.conectado ? '' : ' is-away'}`;
      const dot = document.createElement('span');
      dot.className = 'player__ball';
      dot.style.background = cssColor(colorById(player.color)?.hex ?? 0xffffff);
      const name = document.createElement('span');
      name.className = 'player__name';
      name.textContent = player.nombre + (player.id === myId ? ' (tú)' : '');
      row.append(dot, name);
      if (player.anfitrion) row.insertAdjacentHTML('beforeend', CROWN); // icono fijo, sin datos
      const info = document.createElement('span');
      info.className = 'player__info';
      info.textContent = player.conectado ? (player.ping === null ? '' : `${player.ping} ms`) : 'desconectado (reconectando…)';
      row.append(info);
      list.appendChild(row);
    }
    count.textContent = `${state.jugadores.length}/8`;

    // Ajustes
    for (const [name, render] of Object.entries(controls)) render(state.ajustes[name], amHost);
    cards.update(state.ajustes.course, amHost);
    who.textContent = amHost ? '(los eliges tú)' : '(los elige el anfitrión)';
    startButton.hidden = !amHost;
    waiting.hidden = amHost;
  }

  return {
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
    get visible() {
      return !root.hidden;
    },
    update,
  };
}
