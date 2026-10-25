// Pantalla de entrada: nombre, color de la bola (con vista previa 3D girando) y "Entrar".
//
// Los colores que ya tiene otro jugador salen bloqueados, con su nombre debajo. El estado de la
// sala (quién tiene cada color, si está llena) llega del servidor antes de unirse.
// Todo texto que viene de otros jugadores se pone con textContent (nunca innerHTML).

import './entry.css';
import { PLAYER_COLORS, NAME_MIN, NAME_MAX, cleanName, isValidName } from '@shared/players.js';
import { logoHtml } from './logo.js';
import { createBallPreview } from '../ballPreview.js';

const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

// onSubmit({ nombre, color }): el jugador pulsa "Entrar"
export function createEntryScreen({ onSubmit, initial = { nombre: '', color: null } }) {
  const root = document.createElement('div');
  root.className = 'entry';
  root.hidden = true;
  root.innerHTML = `
    <div class="entry__card">
      ${logoHtml()}
      <form class="entry__panel ui-panel" novalidate>
        <div class="entry__preview"></div>
        <div class="entry__fields">
          <label class="entry__label" for="entry-name">Tu nombre</label>
          <input id="entry-name" class="entry__name" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" placeholder="Escribe tu nombre" />
          <div class="entry__hint">Entre ${NAME_MIN} y ${NAME_MAX} caracteres</div>
          <div class="entry__label">Color de tu bola</div>
          <div class="entry__colors"></div>
        </div>
        <div class="entry__error" hidden></div>
        <button class="menu__play entry__submit" type="submit"><span>Entrar</span></button>
      </form>
    </div>`;
  document.body.appendChild(root);

  const form = root.querySelector('form');
  const nameInput = root.querySelector('.entry__name');
  const hint = root.querySelector('.entry__hint');
  const errorBox = root.querySelector('.entry__error');
  const submit = root.querySelector('.entry__submit');
  const preview = createBallPreview(150);
  root.querySelector('.entry__preview').appendChild(preview.element);

  // Botones de colores
  const swatches = new Map(); // id → { button, owner }
  const colorsBox = root.querySelector('.entry__colors');
  for (const color of PLAYER_COLORS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.style.setProperty('--swatch', cssColor(color.hex));
    button.title = color.nombre;
    const dot = document.createElement('span');
    dot.className = 'swatch__dot';
    const owner = document.createElement('span');
    owner.className = 'swatch__owner';
    button.append(dot, owner);
    button.addEventListener('click', () => select(color.id));
    colorsBox.appendChild(button);
    swatches.set(color.id, { button, owner });
  }

  let selected = null;
  let taken = new Map(); // color → nombre de quien lo tiene
  let full = false;
  let busy = false;
  nameInput.value = initial.nombre;

  function select(id) {
    if (taken.has(id)) return;
    selected = id;
    for (const [colorId, { button }] of swatches) button.classList.toggle('is-selected', colorId === id);
    const color = PLAYER_COLORS.find((c) => c.id === id);
    if (color) preview.setColor(color.hex);
    refresh();
  }

  function refresh() {
    const name = cleanName(nameInput.value);
    const nameOk = isValidName(name);
    hint.classList.toggle('is-bad', nameInput.value.length > 0 && !nameOk);
    submit.disabled = busy || full || !nameOk || !selected;
    if (full) showError('La sala está llena (8 jugadores). Espera a que alguien se vaya.');
  }

  function showError(text) {
    errorBox.textContent = text;
    errorBox.hidden = !text;
  }

  nameInput.addEventListener('input', () => {
    showError('');
    refresh();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    refresh();
    if (submit.disabled) return;
    showError('');
    onSubmit({ nombre: cleanName(nameInput.value), color: selected });
  });

  // Estado de la sala: colores ocupados y si está llena
  function setLobby(state) {
    taken = new Map(state.jugadores.map((p) => [p.color, p.nombre]));
    full = state.llena;
    for (const [id, { button, owner }] of swatches) {
      const holder = taken.get(id);
      button.disabled = Boolean(holder);
      button.classList.toggle('is-taken', Boolean(holder));
      owner.textContent = holder ?? '';
      button.title = holder ? `Lo tiene ${holder}` : PLAYER_COLORS.find((c) => c.id === id).nombre;
    }
    // Si el color elegido (o el preferido) está ocupado, se elige el primero libre
    if (!selected || taken.has(selected)) {
      const preferred = !selected && initial.color && !taken.has(initial.color) ? initial.color : null;
      const free = preferred ?? PLAYER_COLORS.find((c) => !taken.has(c.id))?.id ?? null;
      if (free) select(free);
      else selected = null;
    }
    refresh();
  }

  return {
    show() {
      root.hidden = false;
      preview.start();
      setTimeout(() => nameInput.focus(), 50);
    },
    hide() {
      root.hidden = true;
      preview.stop();
    },
    get visible() {
      return !root.hidden;
    },
    setLobby,
    showError,
    setBusy(value) {
      busy = value;
      refresh();
    },
  };
}
