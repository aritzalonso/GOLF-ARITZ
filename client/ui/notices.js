// Sistema de avisos en pantalla:
// - showBigNotice(título, subtítulo): aviso grande en el centro, temporal ("¡Birdie!",
//   "Fuera de límites"…). Si llega otro, sustituye al anterior.
// - showSideNotice(texto): mensajes cortos apilados en un lateral ("Bola reiniciada",
//   y más adelante "X ha embocado"). Se van solos.

const BIG_DURATION_MS = 2200;
const SIDE_DURATION_MS = 4000;

let currentBig = null;
let sideList = null;

export function showBigNotice(title, subtitle = '') {
  currentBig?.remove();
  const notice = document.createElement('div');
  notice.className = 'big-notice';
  notice.style.animationDuration = `${BIG_DURATION_MS}ms`;
  const titleElement = document.createElement('div');
  titleElement.className = 'big-notice__title';
  titleElement.textContent = title;
  notice.appendChild(titleElement);
  if (subtitle) {
    const subtitleElement = document.createElement('div');
    subtitleElement.className = 'big-notice__subtitle';
    subtitleElement.textContent = subtitle;
    notice.appendChild(subtitleElement);
  }
  document.body.appendChild(notice);
  currentBig = notice;
  setTimeout(() => notice.remove(), BIG_DURATION_MS);
}

export function showSideNotice(text) {
  if (!sideList) {
    sideList = document.createElement('div');
    sideList.className = 'side-notices';
    document.body.appendChild(sideList);
  }
  const item = document.createElement('div');
  item.className = 'side-notice';
  item.textContent = text;
  sideList.appendChild(item);
  // Al cumplir su tiempo, sale con una animación y luego se quita
  setTimeout(() => {
    item.classList.add('side-notice--leaving');
    item.addEventListener('animationend', () => item.remove(), { once: true });
  }, SIDE_DURATION_MS);
}
