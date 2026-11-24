// Pantalla de personalización de la bola (prompt 25): una bola grande girando en 3D con todo puesto, cuatro pestañas
// (Color · Dibujo · Gorro · Estela), los premios bloqueados con candado y el texto de cómo conseguirlos, y un botón
// "Aleatorio". Se usa en la entrada y, dentro de una tarjeta, en la sala.
//
//   const c = createCustomizer({ initial, getUnlocked, onChange })
//   c.element        el componente (se mete donde toque)
//   c.setLook(look)  cambia lo que lleva puesto sin avisar (onChange solo salta con lo que hace el jugador)
//   c.setTaken(map)  colores que tiene otro jugador: color → nombre (salen bloqueados)
//   c.refreshLocks() vuelve a mirar los premios ganados (al abrirlo)
//   c.start() / c.stop()   la vista previa solo dibuja mientras se ve
//
// look = { color: id del color, dibujo, gorro, estela }. Todo texto que viene de otros jugadores, con textContent.

import './customize.css';
import { PLAYER_COLORS } from '@shared/players.js';
import { COSMETICS, randomCosmetics } from '@shared/cosmetics.js';
import { createBallPreview } from '../ballPreview.js';
import { hatIcon } from '../cosmetics/hatIcons.js';
import { skinThumbnail, trailThumbnail } from '../cosmetics/thumbnails.js';

const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const colorHex = (id) => PLAYER_COLORS.find((c) => c.id === id)?.hex ?? 0xffffff;

const TABS = [
  { id: 'color', nombre: 'Color' },
  { id: 'dibujo', nombre: 'Dibujo' },
  { id: 'gorro', nombre: 'Gorro' },
  { id: 'estela', nombre: 'Estela' },
];

const LOCK = '<svg class="custom__lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="#ffd23f" stroke="#0f1d2b" stroke-width="1.8"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="#0f1d2b" stroke-width="2.2" stroke-linecap="round"/></svg>';

export function createCustomizer({ initial, getUnlocked = () => [], onChange = () => {}, previewSize = 190 }) {
  const root = document.createElement('div');
  root.className = 'custom';
  root.innerHTML = `
    <div class="custom__stage"></div>
    <div class="custom__side">
      <div class="custom__tabs" role="tablist"></div>
      <div class="custom__grid" role="listbox"></div>
      <div class="custom__hint"></div>
      <button class="custom__random" type="button">Aleatorio</button>
    </div>`;
  const stage = root.querySelector('.custom__stage');
  const tabsBox = root.querySelector('.custom__tabs');
  const grid = root.querySelector('.custom__grid');
  const hint = root.querySelector('.custom__hint');
  const preview = createBallPreview(previewSize);
  stage.appendChild(preview.element);

  const look = { color: initial.color ?? PLAYER_COLORS[0].id, dibujo: initial.dibujo, gorro: initial.gorro, estela: initial.estela };
  let tab = 'color';
  let taken = new Map(); // color → nombre de quien lo tiene
  const tabButtons = new Map();

  for (const t of TABS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'custom__tab';
    button.textContent = t.nombre;
    button.setAttribute('role', 'tab');
    button.addEventListener('click', () => {
      tab = t.id;
      hint.textContent = '';
      render();
    });
    tabsBox.appendChild(button);
    tabButtons.set(t.id, button);
  }

  const unlocked = () => getUnlocked();
  const isLocked = (item) => Boolean(item.bloqueado) && !unlocked().includes(item.bloqueado.premio);

  function applyPreview() {
    preview.setLook({ color: colorHex(look.color), dibujo: look.dibujo, gorro: look.gorro });
  }

  function choose(category, id) {
    if (look[category] === id) return;
    look[category] = id;
    applyPreview();
    render();
    onChange({ ...look });
  }

  // Una casilla de la cuadrícula
  function tile({ label, image = null, dot = null, selected, disabled = false, locked = false, note = '', onPick }) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'custom__tile';
    button.classList.toggle('is-selected', selected);
    button.classList.toggle('is-locked', locked);
    button.classList.toggle('is-taken', disabled);
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(selected));
    const art = document.createElement('span');
    art.className = 'custom__art';
    if (dot) {
      const d = document.createElement('span');
      d.className = 'custom__dot';
      d.style.background = dot;
      art.appendChild(d);
    } else if (image) {
      const img = document.createElement('img');
      img.src = image;
      img.alt = '';
      art.appendChild(img);
    } else {
      art.textContent = '∅';
    }
    if (locked) art.insertAdjacentHTML('beforeend', LOCK);
    const name = document.createElement('span');
    name.className = 'custom__name';
    name.textContent = note || label;
    button.append(art, name);
    button.title = locked ? `${label}: ${note}` : label;
    if (disabled) button.disabled = true;
    button.addEventListener('click', () => {
      if (locked) {
        hint.textContent = `🔒 ${label}: ${note}`;
        hint.classList.add('is-locked');
        return;
      }
      hint.textContent = '';
      onPick();
    });
    return button;
  }

  function render() {
    for (const [id, button] of tabButtons) {
      button.classList.toggle('is-active', id === tab);
      button.setAttribute('aria-selected', String(id === tab));
    }
    grid.replaceChildren();
    hint.classList.remove('is-locked');
    const base = colorHex(look.color);
    if (tab === 'color') {
      for (const c of PLAYER_COLORS) {
        const owner = taken.get(c.id) ?? '';
        grid.appendChild(
          tile({ label: c.nombre, dot: cssColor(c.hex), selected: look.color === c.id, disabled: Boolean(owner), note: owner ? owner : '', onPick: () => choose('color', c.id) }),
        );
      }
      return;
    }
    for (const item of COSMETICS[tab]) {
      const locked = isLocked(item);
      let image = null;
      if (tab === 'dibujo') image = skinThumbnail(item.id, base);
      else if (tab === 'gorro') image = hatIcon(item.id) || null;
      else image = trailThumbnail(item.id, base);
      grid.appendChild(
        tile({ label: item.nombre, image, selected: look[tab] === item.id, locked, note: locked ? item.bloqueado.texto : '', onPick: () => choose(tab, item.id) }),
      );
    }
  }

  root.querySelector('.custom__random').addEventListener('click', () => {
    const next = randomCosmetics(unlocked());
    const free = PLAYER_COLORS.filter((c) => !taken.has(c.id));
    const color = free.length ? free[Math.floor(Math.random() * free.length)].id : look.color;
    Object.assign(look, next, { color });
    hint.textContent = '';
    applyPreview();
    render();
    onChange({ ...look });
  });

  applyPreview();
  render();

  return {
    element: root,
    setLook(next) {
      Object.assign(look, Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)));
      applyPreview();
      render();
    },
    get look() {
      return { ...look };
    },
    setTaken(map) {
      taken = map;
      render();
    },
    refreshLocks: render,
    start: () => preview.start(),
    stop: () => preview.stop(),
  };
}
