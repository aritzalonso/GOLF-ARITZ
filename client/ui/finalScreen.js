// Pantalla final: podio 3D con los tres primeros (nombres y totales encima de cada escalón),
// confeti, la tabla completa debajo y los botones del anfitrión ("Jugar otra vez" y "Volver a la
// sala"). Los empates comparten puesto. Los nombres van con textContent.

import './finalScreen.css';
import { colorById } from '@shared/players.js';
import { createPodium } from '../podium.js';
import { buildScoreTable } from './scoreboard.js';

const signed = (n) => (n === 0 ? 'a par' : n > 0 ? `+${n}` : `−${-n}`);
const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

export function createFinalScreen({ onPlayAgain, onBackToLobby }) {
  const root = document.createElement('div');
  root.className = 'final';
  root.hidden = true;
  root.innerHTML = `
    <div class="final__title outlined">¡Fin de la partida!</div>
    <div class="final__podium">
      <div class="final__labels"></div>
    </div>
    <div class="final__table ui-panel"></div>
    <div class="final__buttons">
      <button class="menu__play final__again" type="button"><span>Jugar otra vez</span></button>
      <button class="menu__lobby final__lobby" type="button">Volver a la sala</button>
      <div class="final__waiting outlined">Esperando al anfitrión…</div>
    </div>`;
  document.body.appendChild(root);

  const podium = createPodium(720, 300);
  root.querySelector('.final__podium').prepend(podium.element);
  const labels = root.querySelector('.final__labels');
  const table = root.querySelector('.final__table');
  const again = root.querySelector('.final__again');
  const lobby = root.querySelector('.final__lobby');
  const waiting = root.querySelector('.final__waiting');
  again.addEventListener('click', () => onPlayAgain());
  lobby.addEventListener('click', () => onBackToLobby());
  let lastKey = '';

  // game: estado de la partida (con clasificacion); jugadores: los de la sala; host: si eres el anfitrión
  function show(game, jugadores, host) {
    const key = JSON.stringify([game.clasificacion, jugadores]);
    if (key !== lastKey) {
      lastKey = key;
      const ranking = game.clasificacion ?? [];
      const top = ranking.slice(0, 3);
      // Escalón de cada uno: 1º en el centro, 2º a la izquierda, 3º a la derecha (por orden)
      const places = top.map((entry, i) => ({ ...entry, place: i + 1, player: jugadores.find((p) => p.id === entry.id) }));
      podium.setPlaces(places.map((p) => ({ place: p.place, color: colorById(p.player?.color)?.hex ?? 0xffffff, dibujo: p.player?.cosmeticos?.dibujo, gorro: p.player?.cosmeticos?.gorro })));
      labels.replaceChildren();
      for (const place of [2, 1, 3]) {
        const slot = document.createElement('div');
        slot.className = `final__label final__label--${place}`;
        const who = places.find((p) => p.place === place);
        if (who) {
          const position = document.createElement('div');
          position.className = 'final__position outlined';
          position.textContent = `${who.posicion}º`;
          const name = document.createElement('div');
          name.className = 'final__name outlined';
          name.style.color = cssColor(colorById(who.player?.color)?.hex ?? 0xffffff);
          name.textContent = who.player?.nombre ?? '¿?';
          const total = document.createElement('div');
          total.className = 'final__total outlined';
          total.textContent = `${who.total} golpes (${signed(who.diferencia)})`;
          slot.append(position, name, total);
        }
        labels.appendChild(slot);
      }
      table.replaceChildren(buildScoreTable({ game, jugadores }));
    }
    again.hidden = !host;
    lobby.hidden = !host;
    waiting.hidden = host;
    if (root.hidden) {
      root.hidden = false;
      podium.start();
    }
  }

  return {
    show,
    hide() {
      if (root.hidden) return;
      root.hidden = true;
      podium.stop();
    },
    get visible() {
      return !root.hidden;
    },
  };
}
