// Logotipo del juego (icono, título con degradado y subtítulo). Lo usan el menú y la pantalla de
// entrada. Los estilos están en menu.css (.logo…). Solo usa textos fijos de gameInfo.js.

import { icons } from './icons.js';
import { GAME_NAME, GAME_SUBTITLE } from '../gameInfo.js';

export function logoHtml() {
  return `
    <div class="logo">
      <div class="logo__row">
        <div class="logo__icon">${icons.logo}</div>
        <div class="logo__title" data-text="${GAME_NAME}"><span class="logo__fill">${GAME_NAME}</span></div>
      </div>
      <div class="logo__subtitle outlined">${GAME_SUBTITLE}</div>
    </div>`;
}
