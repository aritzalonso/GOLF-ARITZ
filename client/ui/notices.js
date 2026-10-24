// Sistema de avisos en pantalla:
// - showBigNotice(título, subtítulo, tono): aviso grande en el centro que aparece con un "pop".
//   Si llega otro, sustituye al anterior.
// - showSideNotice(texto, { icon, tone }): mensajes cortos apilados a la izquierda, con icono.
// Tonos: 'gold', 'purple', 'green', 'white', 'orange', 'red', 'blue' (ver theme.css).

import './notices.css';
import { icons } from './icons.js';

const BIG_DURATION_MS = 2400;
const SIDE_DURATION_MS = 4000;

let currentBig = null;
let sideList = null;

// Tono (color) de cada resultado del hoyo
const TONES = {
  'Hoyo en uno': 'gold',
  'Cóndor': 'purple',
  Albatros: 'purple',
  Eagle: 'purple',
  Birdie: 'green',
  Par: 'white',
  Bogey: 'orange',
};

export function scoreTone(term) {
  if (term in TONES) return TONES[term];
  // Mejor que cóndor ("-5"…): morado; doble bogey, triple bogey, "+4"…: rojo
  return term.startsWith('-') ? 'purple' : 'red';
}

export function showBigNotice(title, subtitle = '', tone = 'white') {
  currentBig?.remove();
  const notice = document.createElement('div');
  notice.className = `big-notice tone-${tone}`;
  notice.style.setProperty('--duration', `${BIG_DURATION_MS}ms`);
  const titleElement = document.createElement('div');
  titleElement.className = 'big-notice__title';
  titleElement.textContent = title;
  notice.appendChild(titleElement);
  if (subtitle) {
    const subtitleElement = document.createElement('div');
    subtitleElement.className = 'big-notice__subtitle outlined';
    subtitleElement.textContent = subtitle;
    notice.appendChild(subtitleElement);
  }
  document.body.appendChild(notice);
  currentBig = notice;
  setTimeout(() => notice.remove(), BIG_DURATION_MS);
}

// icon: nombre de un icono de icons.js ('reset', 'warning', 'info', 'flag'…)
export function showSideNotice(text, { icon = 'info', tone = 'blue' } = {}) {
  if (!sideList) {
    sideList = document.createElement('div');
    sideList.className = 'side-notices';
    document.body.appendChild(sideList);
  }
  const item = document.createElement('div');
  item.className = `side-notice ui-panel tone-${tone}`;
  item.innerHTML = icons[icon] ?? icons.info;
  item.append(text);
  sideList.appendChild(item);
  // Al cumplir su tiempo, sale con una animación y luego se quita
  setTimeout(() => {
    item.classList.add('side-notice--leaving');
    item.addEventListener('animationend', () => item.remove(), { once: true });
  }, SIDE_DURATION_MS);
}
