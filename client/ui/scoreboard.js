// Marcador al estilo de Golf It!: una fila por jugador (bola de color y nombre), una columna por
// hoyo, fila de par arriba, total y diferencia con el par al final. Cada casilla lleva el color de
// su resultado (hoyo en uno dorado, eagle morado, birdie verde, par blanco, bogey naranja, peor
// rojo) y los hoyos perdidos (entró tarde o estaba desconectado) un asterisco.
//
// buildScoreTable(datos) devuelve la tabla; createScoreboard() es el panel que sale con Tab y
// entre hoyos (con cuenta atrás y el botón "Siguiente" del anfitrión).
// Los nombres van con textContent.

import './scoreboard.css';
import { scoreTerm } from '@shared/rules/scoreTerms.js';
import { colorById } from '@shared/players.js';
import { scoreTone } from './notices.js';
import { hatIcon } from '../cosmetics/hatIcons.js';

const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const signed = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`); // E = "even", a par

function cell(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

// game: estado de la partida (S2C.GAME); jugadores: los de la sala (nombre y color);
// live: Map id → { strokes, status } del hoyo en juego (para la casilla del hoyo actual)
export function buildScoreTable({ game, jugadores, live = null }) {
  const table = document.createElement('table');
  table.className = 'score-table';
  const current = game.estado === 'jugando' || game.estado === 'cargando' ? game.hoyo : null;

  // Cabecera y fila de par
  const head = document.createElement('tr');
  head.append(cell('th', 'Jugador', 'score-table__name'));
  game.pares.forEach((_, i) => head.append(cell('th', String(i + 1), i === current ? 'is-current' : '')));
  head.append(cell('th', 'Total'), cell('th', '±'));
  const parRow = document.createElement('tr');
  parRow.className = 'score-table__par';
  parRow.append(cell('td', 'Par', 'score-table__name'));
  game.pares.forEach((par, i) => parRow.append(cell('td', String(par), i === current ? 'is-current' : '')));
  const parTotal = game.pares.reduce((a, b) => a + b, 0);
  parRow.append(cell('td', String(parTotal)), cell('td', ''));
  table.append(head, parRow);

  // Una fila por jugador, ordenadas por total (los que llevan menos golpes, arriba)
  const rows = game.marcador.map((row) => {
    let total = 0;
    let par = 0;
    row.golpes.forEach((c, i) => {
      if (!c) return;
      total += c.golpes;
      par += game.pares[i];
    });
    return { ...row, total, diff: total - par, played: row.golpes.some(Boolean) };
  });
  rows.sort((a, b) => a.total - b.total);

  for (const row of rows) {
    const player = jugadores.find((p) => p.id === row.id);
    const tr = document.createElement('tr');
    const name = cell('td', '', 'score-table__name');
    const ball = document.createElement('span');
    ball.className = 'score-table__ball';
    ball.style.background = cssColor(colorById(player?.color)?.hex ?? 0xffffff);
    name.append(ball, document.createTextNode(player?.nombre ?? '¿?'));
    // Prompt 25: el icono pequeño del gorro que lleva puesto
    const icon = hatIcon(player?.cosmeticos?.gorro);
    if (icon) {
      const img = document.createElement('img');
      img.className = 'score-table__hat';
      img.src = icon;
      img.alt = '';
      name.append(img);
    }
    tr.append(name);

    row.golpes.forEach((c, i) => {
      const td = cell('td', '');
      if (i === current) td.classList.add('is-current');
      if (c) {
        td.textContent = `${c.golpes}${c.perdido ? '*' : ''}`;
        td.classList.add('score-cell', `tone-${scoreTone(scoreTerm(c.golpes, game.pares[i]))}`);
        if (c.perdido) td.title = 'No jugó este hoyo (máximo + 2)';
        else if (c.estado === 'tiempo') td.title = 'Se le acabó el tiempo (máximo + 2)';
        else if (c.estado === 'ausente') td.title = 'Desconectado al acabar (máximo + 2)';
      } else if (i === current && live?.has(row.id)) {
        // Hoyo en juego: los golpes que lleva ahora
        td.textContent = String(live.get(row.id).strokes);
        td.classList.add('is-live');
      }
      tr.append(td);
    });
    tr.append(cell('td', row.played ? String(row.total) : '–', 'score-table__total'));
    tr.append(cell('td', row.played ? signed(row.diff) : '', `score-table__diff${row.diff < 0 ? ' is-under' : row.diff > 0 ? ' is-over' : ''}`));
    table.append(tr);
  }
  return table;
}

// Panel del marcador (Tab y entre hoyos). onNext(): el anfitrión pulsa "Siguiente"
export function createScoreboard({ onNext }) {
  const panel = document.createElement('div');
  panel.className = 'scoreboard ui-panel';
  panel.hidden = true;
  const title = cell('div', '', 'scoreboard__title outlined');
  const body = document.createElement('div');
  body.className = 'scoreboard__body';
  const footer = document.createElement('div');
  footer.className = 'scoreboard__footer';
  const countdown = cell('span', '', 'scoreboard__countdown');
  const next = cell('button', 'Siguiente', 'menu__play scoreboard__next');
  next.type = 'button';
  next.addEventListener('click', () => onNext());
  footer.append(countdown, next);
  panel.append(title, body, footer);
  document.body.appendChild(panel);

  let lastKey = '';

  // data: { game, jugadores, live }; options: { titulo, cuentaAtras (texto o null), anfitrion }
  function show(data, { titulo, cuentaAtras = null, anfitrion = false }) {
    // Solo se rehace la tabla si ha cambiado algo
    const key = JSON.stringify([data.game.marcador, data.game.hoyo, data.game.estado, data.jugadores, data.live ? [...data.live] : null]);
    if (key !== lastKey) {
      body.replaceChildren(buildScoreTable(data));
      lastKey = key;
    }
    title.textContent = titulo;
    countdown.textContent = cuentaAtras ?? '';
    footer.hidden = cuentaAtras === null;
    next.hidden = !anfitrion;
    panel.hidden = false;
  }

  return {
    show,
    hide() {
      panel.hidden = true;
    },
    get visible() {
      return !panel.hidden;
    },
  };
}
