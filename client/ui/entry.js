// Pantalla de entrada: nombre, personalización de la bola (color, dibujo, gorro y estela, con una vista previa 3D
// girando; prompt 25) y "Entrar".
//
// Los colores que ya tiene otro jugador salen bloqueados, con su nombre debajo. El estado de la sala (quién tiene cada
// color, si está llena) llega del servidor antes de unirse.
// Todo texto que viene de otros jugadores se pone con textContent (nunca innerHTML).

import './entry.css';
import { PLAYER_COLORS, NAME_MIN, NAME_MAX, cleanName, isValidName } from '@shared/players.js';
import { logoHtml } from './logo.js';
import { createCustomizer } from './customize.js';

// onSubmit({ nombre, color, cosmeticos }): el jugador pulsa "Entrar"
// initial: { nombre, color, cosmeticos }; getUnlocked(): premios ganados; onLook(look): el jugador ha cambiado algo
export function createEntryScreen({ onSubmit, initial = { nombre: '', color: null }, getUnlocked = () => [], onLook = () => {} }) {
  const root = document.createElement('div');
  root.className = 'entry';
  root.hidden = true;
  root.innerHTML = `
    <div class="entry__card">
      ${logoHtml()}
      <form class="entry__panel ui-panel" novalidate>
        <div class="entry__fields">
          <label class="entry__label" for="entry-name">Tu nombre</label>
          <input id="entry-name" class="entry__name" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" placeholder="Escribe tu nombre" />
          <div class="entry__hint">Entre ${NAME_MIN} y ${NAME_MAX} caracteres</div>
        </div>
        <div class="entry__custom"></div>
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

  let selected = null; // id del color elegido
  let taken = new Map(); // color → nombre de quien lo tiene
  let full = false;
  let busy = false;
  nameInput.value = initial.nombre;

  const customizer = createCustomizer({
    initial: { color: initial.color && PLAYER_COLORS.some((c) => c.id === initial.color) ? initial.color : PLAYER_COLORS[0].id, ...initial.cosmeticos },
    getUnlocked,
    onChange: (look) => {
      selected = look.color;
      onLook(look);
      refresh();
    },
  });
  root.querySelector('.entry__custom').appendChild(customizer.element);

  function select(id) {
    if (taken.has(id)) return;
    selected = id;
    customizer.setLook({ color: id });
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
    const { color, ...cosmeticos } = customizer.look;
    onSubmit({ nombre: cleanName(nameInput.value), color: selected, cosmeticos });
  });

  // Estado de la sala: colores ocupados y si está llena
  function setLobby(state) {
    taken = new Map(state.jugadores.map((p) => [p.color, p.nombre]));
    full = state.llena;
    customizer.setTaken(taken);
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
      customizer.refreshLocks();
      customizer.start();
      setTimeout(() => nameInput.focus(), 50);
    },
    hide() {
      root.hidden = true;
      customizer.stop();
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
