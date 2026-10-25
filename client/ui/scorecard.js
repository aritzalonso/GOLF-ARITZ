// Tarjeta de puntuación del fin de hoyo (temporal: en el prompt 10 llegará el marcador de verdad).

import './scorecard.css';
import { icons } from './icons.js';

export function createScorecard() {
  const card = document.createElement('div');
  card.className = 'scorecard';
  card.hidden = true;
  document.body.appendChild(card);

  // tone: color del resultado (ver scoreTone en notices.js)
  function show({ holeNumber, par, strokes, term, tone }) {
    const difference = strokes - par;
    const differenceText = difference === 0 ? '0' : difference > 0 ? `+${difference}` : `−${-difference}`;
    card.className = `scorecard tone-${tone}`;
    card.innerHTML = `
      <div class="scorecard__header outlined">${icons.flag}<span>Hoyo ${holeNumber}</span></div>
      <div class="scorecard__rows">
        <div class="scorecard__row"><span class="scorecard__label">Par</span><span class="scorecard__value">${par}</span></div>
        <div class="scorecard__row"><span class="scorecard__label">Golpes</span><span class="scorecard__value">${strokes}</span></div>
        <div class="scorecard__row"><span class="scorecard__label">Resultado</span><span class="scorecard__badge">${term}</span></div>
        <div class="scorecard__row"><span class="scorecard__label">Respecto al par</span><span class="scorecard__value">${differenceText}</span></div>
      </div>
      <div class="scorecard__footer">Pulsa <span class="kbd">Enter</span> para repetir</div>`;
    card.hidden = false;
  }

  return {
    show,
    hide() {
      card.hidden = true;
    },
    get visible() {
      return !card.hidden;
    },
  };
}
