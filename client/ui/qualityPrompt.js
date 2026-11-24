// Aviso "Va lento: ¿pasar a calidad baja?" (prompt 24). Se acepta o se descarta con los botones (cursor libre) o con
// las teclas B / N (jugando, con el cursor bloqueado no se puede hacer clic).

import './qualityPrompt.css';

export function createQualityPrompt({ onAccept, onDismiss }) {
  const root = document.createElement('div');
  root.className = 'quality-prompt ui-panel';
  root.hidden = true;
  root.innerHTML = `
    <div class="quality-prompt__title">El juego va lento en este ordenador</div>
    <div class="quality-prompt__text">Va a <b class="quality-prompt__fps"></b> FPS. ¿Pasar a calidad <b>baja</b>? Irá más fluido.</div>
    <div class="quality-prompt__buttons">
      <button class="quality-prompt__yes" type="button"><span class="kbd">B</span> Cambiar a baja</button>
      <button class="quality-prompt__no" type="button"><span class="kbd">N</span> No, gracias</button>
    </div>`;
  document.body.appendChild(root);
  const close = (accept) => {
    if (root.hidden) return;
    root.hidden = true;
    window.removeEventListener('keydown', onKey, true);
    (accept ? onAccept : onDismiss)?.();
  };
  function onKey(event) {
    if (event.target?.tagName === 'INPUT' || event.target?.tagName === 'TEXTAREA') return; // escribiendo en el chat
    if (event.code === 'KeyB') close(true);
    else if (event.code === 'KeyN') close(false);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  root.querySelector('.quality-prompt__yes').addEventListener('click', () => close(true));
  root.querySelector('.quality-prompt__no').addEventListener('click', () => close(false));

  return {
    show(fps) {
      root.querySelector('.quality-prompt__fps').textContent = String(fps);
      root.hidden = false;
      window.addEventListener('keydown', onKey, true);
    },
    get visible() {
      return !root.hidden;
    },
  };
}
