// Aviso de conexión: "Conectando…" al abrir la página y "Reconectando…" si se corta.
// Tapa la pantalla con un velo; al llegar la bienvenida del servidor desaparece.

import './connection.css';

export function createConnectionNotice() {
  const overlay = document.createElement('div');
  overlay.className = 'connection';
  overlay.innerHTML = '<div class="connection__box ui-panel"><div class="connection__spinner"></div><div class="connection__text"></div></div>';
  document.body.appendChild(overlay);
  const text = overlay.querySelector('.connection__text');

  return {
    show(message) {
      text.textContent = message;
      overlay.hidden = false;
    },
    hide() {
      overlay.hidden = true;
    },
  };
}
