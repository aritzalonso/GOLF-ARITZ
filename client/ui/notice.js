// Aviso grande en el centro de la pantalla que se desvanece solo (temporal: los avisos de
// verdad llegan en el prompt 5).

const DURATION_MS = 1800;

export function showNotice(text) {
  const element = document.createElement('div');
  element.className = 'notice';
  element.textContent = text;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), DURATION_MS);
}
