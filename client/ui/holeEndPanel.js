// Panel temporal de fin de hoyo: "Hoyo completado · Pulsa Enter para repetir".
// Se sustituirá por el marcador de verdad en el prompt 9.

export function createHoleEndPanel() {
  const panel = document.createElement('div');
  panel.className = 'hole-end';
  panel.hidden = true;
  panel.innerHTML =
    '<div class="hole-end__title"></div><div class="hole-end__detail"></div>' +
    '<div class="hole-end__hint">Pulsa <kbd>Enter</kbd> para repetir</div>';
  document.body.appendChild(panel);

  return {
    show(title, detail) {
      panel.querySelector('.hole-end__title').textContent = title;
      panel.querySelector('.hole-end__detail').textContent = detail;
      panel.hidden = false;
    },
    hide() {
      panel.hidden = true;
    },
    get visible() {
      return !panel.hidden;
    },
  };
}
