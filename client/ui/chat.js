// Chat: mensajes de los jugadores (nombre en su color) y del sistema (en gris).
//
// Dos modos:
// - 'sala': siempre abierto, abajo a la izquierda de la pantalla de sala.
// - 'juego': cerrado; los mensajes nuevos se ven unos segundos y se desvanecen. T (o Enter) lo
//   abre y se ve todo el historial; Enter envía y Esc cierra.
// SEGURIDAD: todo texto que llega de otros jugadores se pone con textContent, nunca innerHTML.

import './chat.css';
import { CHAT_MAX, colorById } from '@shared/players.js';

const HISTORY = 50; // mensajes que se guardan
const FRESH_MS = 8000; // en el juego, lo que se ve cada mensaje nuevo con el chat cerrado
const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

// onSend(texto): manda el mensaje (devuelve una promesa con la respuesta del servidor)
// onClose(): se ha cerrado el chat en el juego (para volver a bloquear el cursor)
export function createChat({ onSend, onClose }) {
  const root = document.createElement('div');
  root.className = 'chat';
  root.hidden = true;
  const log = document.createElement('div');
  log.className = 'chat__log';
  const form = document.createElement('form');
  form.className = 'chat__form';
  const input = document.createElement('input');
  input.className = 'chat__input';
  input.type = 'text';
  input.maxLength = CHAT_MAX;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'Escribe un mensaje…';
  const help = document.createElement('div');
  help.className = 'chat__help';
  help.textContent = 'Enter: enviar · Esc: cerrar';
  form.append(input, help);
  root.append(log, form);
  document.body.appendChild(root);

  let mode = 'oculto';
  let open = false;

  function addLine(build) {
    const line = document.createElement('div');
    line.className = 'chat-line is-fresh';
    build(line);
    log.appendChild(line);
    while (log.children.length > HISTORY) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    setTimeout(() => line.classList.remove('is-fresh'), FRESH_MS);
  }

  // message: { nombre, color, texto, sistema }
  function add(message) {
    addLine((line) => {
      if (message.sistema) {
        line.classList.add('chat-line--system');
        line.textContent = message.texto;
        return;
      }
      const name = document.createElement('span');
      name.className = 'chat-line__name';
      name.style.color = cssColor(colorById(message.color)?.hex ?? 0xffffff);
      name.textContent = `${message.nombre}: `;
      const text = document.createElement('span');
      text.textContent = message.texto;
      line.append(name, text);
    });
  }

  // Aviso solo para ti (por ejemplo, "Espera un poco antes de enviar otro mensaje")
  const notice = (texto) => add({ texto, sistema: true });

  function setOpen(value) {
    open = value;
    root.classList.toggle('chat--open', open);
    if (open) {
      setTimeout(() => input.focus(), 0); // después de la tecla que lo ha abierto (no se escribe la T)
      log.scrollTop = log.scrollHeight;
    } else {
      input.blur();
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const texto = input.value.trim();
    input.value = '';
    if (mode === 'juego') close();
    if (!texto) return;
    const reply = await onSend(texto);
    if (reply && !reply.ok) notice(reply.error ?? 'No se ha podido enviar');
  });

  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (mode === 'juego') close();
    else input.blur();
  });

  function close() {
    if (!open) return;
    setOpen(false);
    onClose?.();
  }

  return {
    add,
    notice,
    // 'oculto' (pantalla de entrada), 'sala' o 'juego'
    setMode(newMode) {
      mode = newMode;
      root.hidden = mode === 'oculto';
      root.classList.toggle('chat--lobby', mode === 'sala');
      setOpen(false);
    },
    open() {
      if (mode === 'juego' && !open) setOpen(true);
      else if (mode === 'sala') input.focus();
    },
    close,
    get isOpen() {
      return open;
    },
  };
}
