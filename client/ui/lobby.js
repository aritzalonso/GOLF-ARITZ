// Pantalla de sala de espera (encima del recorrido, que se ve girando de fondo):
// - arriba: el recorrido elegido y, en grande, la dirección para que se unan los amigos;
// - a la izquierda: los jugadores (bola de color, nombre, corona del anfitrión, ping o
//   "desconectado (reconectando…)");
// - a la derecha: los ajustes (los cambia el anfitrión; los demás los ven en directo);
// - abajo: la fila de tarjetas de recorrido (courseCards.js) y "Empezar" (anfitrión) o
//   "Esperando al anfitrión…". El chat va abajo a la izquierda.
// Todo texto de otros jugadores va con textContent.

import './lobby.css';
import { LOBBY_SETTINGS, formatTime } from '@shared/lobbySettings.js';
import { getCourse } from '@shared/courses/index.js';
import { colorById } from '@shared/players.js';
import { createCourseCards } from './courseCards.js';
import { createCustomizer } from './customize.js';
import { hatIcon } from '../cosmetics/hatIcons.js';

const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l-1.6-10-4.9 4.2L12 5l-2.5 7.2L4.6 8z" fill="#ffd23f" stroke="#0f1d2b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
// Copiar al portapapeles. navigator.clipboard solo existe en páginas "seguras" (https o localhost): desde otro
// ordenador (http://192.168…) se usa el método antiguo, con un cuadro de texto escondido
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // sigue con el método antiguo
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

// onChange(cambios): el anfitrión cambia un ajuste (promesa con la respuesta del servidor)
// onStart(): el anfitrión pulsa "Empezar"
// onOptions(): abrir el menú de opciones (prompt 19)
// Prompt 25: onLook(look) → promesa con la respuesta del servidor (el jugador cambia su bola); getUnlocked(): premios
// ganados; getLook(): lo que lleva puesto ahora (para abrir el panel de personalizar)
// Prompt 26a: onEditor(): el anfitrión abre el editor de hoyos
export function createLobbyScreen({ onChange, onStart, onOptions = () => {}, onEditor = () => {}, onLook = async () => ({ ok: true }), getUnlocked = () => [] }) {
  const root = document.createElement('div');
  root.className = 'lobby';
  root.hidden = true;
  root.innerHTML = `
    <div class="lobby__top">
      <div class="lobby__title outlined">Sala de espera</div>
      <div class="lobby__course outlined"></div>
    </div>
    <div class="lobby__join ui-panel">
      <div class="lobby__join-label">Para unirse, escribid en el navegador:</div>
      <div class="lobby__join-url outlined"></div>
      <div class="lobby__join-row">
        <div class="lobby__join-full"></div>
        <button class="lobby__copy" type="button">Copiar</button>
        <button class="lobby__help-open" type="button">No puedo conectarme</button>
      </div>
      <div class="lobby__join-others" hidden></div>
    </div>
    <div class="lobby__help" hidden>
      <div class="lobby__help-card ui-panel" role="dialog" aria-label="Ayuda de conexión">
        <div class="lobby__help-title">¿Un amigo no puede conectarse?</div>
        <ol class="lobby__help-steps">
          <li><b>La misma Wi-Fi.</b> Su ordenador y este tienen que estar en la misma red Wi-Fi (no en la de invitados ni con datos del móvil).</li>
          <li><b>Que escriba la dirección entera</b>, con los números y el <b>:3000</b> del final (sin <i>https</i>). Para comprobar solo la conexión, que abra la <a class="lobby__help-test" target="_blank">página de prueba</a>: tiene que ver <b>Conectado ✓</b>.</li>
          <li><b>Cortafuegos de Windows</b> (en ESTE ordenador): Inicio → "Permitir una aplicación a través del Firewall de Windows" → Cambiar la configuración → marcar <b>Node.js</b> en <b>Privada</b>.</li>
          <li><b>La Wi-Fi tiene que ser red privada</b> (en este ordenador): Configuración → Red e Internet → Wi-Fi → la red → Tipo de perfil de red: <b>Privada</b>.</li>
          <li><b>Si la red del instituto aísla los equipos</b> (nadie puede entrar aunque todo esté bien): compartid datos desde un móvil (zona Wi-Fi) y conectaos todos, también este ordenador, a esa red. La dirección cambiará: mirad la nueva aquí.</li>
        </ol>
        <div class="lobby__help-foot">Instrucciones del juego para imprimir: <a class="lobby__help-sheet" target="_blank">hoja de ayuda</a></div>
        <button class="menu__lobby lobby__help-close" type="button">Cerrar</button>
      </div>
    </div>
    <div class="lobby__players ui-panel">
      <div class="lobby__panel-title">JUGADORES <span class="lobby__count"></span></div>
      <div class="lobby__list"></div>
      <button class="menu__lobby lobby__customize" type="button">Personalizar mi bola</button>
    </div>
    <div class="lobby__help lobby__custom-overlay" hidden>
      <div class="lobby__help-card ui-panel lobby__custom-card" role="dialog" aria-label="Personalizar la bola">
        <div class="lobby__help-title">Tu bola</div>
        <div class="lobby__custom-host"></div>
        <div class="lobby__error lobby__custom-error" hidden></div>
        <button class="menu__lobby lobby__custom-close" type="button">Listo</button>
      </div>
    </div>
    <div class="lobby__settings ui-panel">
      <div class="lobby__panel-title lobby__settings-title">
        <span>AJUSTES <span class="lobby__who"></span></span>
        <button class="menu__lobby lobby__options" type="button">Opciones</button>
      </div>
      <div class="lobby__rows"></div>
      <div class="lobby__error" hidden></div>
    </div>
    <div class="lobby__bottom">
      <div class="lobby__courses"></div>
      <button class="menu__lobby lobby__editor" type="button" hidden>Editor de hoyos</button>
      <button class="menu__play lobby__start" type="button" hidden><span>Empezar</span></button>
      <div class="lobby__waiting outlined" hidden>Esperando al anfitrión…</div>
    </div>`;
  document.body.appendChild(root);

  const courseBox = root.querySelector('.lobby__course');
  const joinUrl = root.querySelector('.lobby__join-url');
  const joinFull = root.querySelector('.lobby__join-full');
  const joinOthers = root.querySelector('.lobby__join-others');
  const copyButton = root.querySelector('.lobby__copy');
  const editorButton = root.querySelector('.lobby__editor');
  editorButton.addEventListener('click', () => onEditor());
  const help = root.querySelector('.lobby__help');
  copyButton.addEventListener('click', async () => {
    const ok = await copyText(current?.direccion ?? '');
    copyButton.textContent = ok ? '¡Copiada!' : 'Selecciónala y copia';
    setTimeout(() => (copyButton.textContent = 'Copiar'), 1800);
  });
  root.querySelector('.lobby__help-open').addEventListener('click', () => (help.hidden = false));
  root.querySelector('.lobby__help-close').addEventListener('click', () => (help.hidden = true));
  help.addEventListener('click', (event) => event.target === help && (help.hidden = true));
  // Prompt 25: personalizar la bola desde la sala (se ve al momento en los demás)
  const customOverlay = root.querySelector('.lobby__custom-overlay');
  const customError = root.querySelector('.lobby__custom-error');
  let myLook = null; // lo que el servidor dice que llevo puesto
  const customizer = createCustomizer({
    initial: { color: 'rojo', dibujo: 'lisa', gorro: 'ninguno', estela: 'normal' },
    getUnlocked,
    onChange: async (look) => {
      customError.hidden = true;
      const reply = await onLook(look);
      if (reply && !reply.ok) {
        customError.textContent = reply.error ?? 'No se ha podido cambiar';
        customError.hidden = false;
        if (myLook) customizer.setLook(myLook); // vuelve a lo que vale
      }
    },
  });
  root.querySelector('.lobby__custom-host').appendChild(customizer.element);
  root.querySelector('.lobby__customize').addEventListener('click', () => {
    customError.hidden = true;
    if (myLook) customizer.setLook(myLook);
    customizer.refreshLocks();
    customOverlay.hidden = false;
    customizer.start();
  });
  const closeCustom = () => {
    customOverlay.hidden = true;
    customizer.stop();
  };
  root.querySelector('.lobby__custom-close').addEventListener('click', closeCustom);
  customOverlay.addEventListener('click', (event) => event.target === customOverlay && closeCustom());
  const list = root.querySelector('.lobby__list');
  const count = root.querySelector('.lobby__count');
  const who = root.querySelector('.lobby__who');
  const errorBox = root.querySelector('.lobby__error');
  const startButton = root.querySelector('.lobby__start');
  const cards = createCourseCards({ onSelect: (id) => change('course', id) });
  root.querySelector('.lobby__courses').appendChild(cards.element);
  const waiting = root.querySelector('.lobby__waiting');
  startButton.addEventListener('click', () => onStart());
  root.querySelector('.lobby__options').addEventListener('click', () => onOptions());

  let current = null; // último estado de la sala
  let amHost = false;

  async function change(name, value) {
    errorBox.hidden = true;
    const reply = await onChange({ [name]: value });
    if (reply && !reply.ok) {
      errorBox.textContent = reply.error;
      errorBox.hidden = false;
    }
  }

  // --- Filas de ajustes (se crean una vez y se actualizan) ---
  const rows = root.querySelector('.lobby__rows');
  const controls = {};
  for (const [name, spec] of Object.entries(LOBBY_SETTINGS)) {
    if (spec.type === 'course') continue; // el recorrido se elige con las tarjetas
    const row = document.createElement('div');
    row.className = 'setting';
    const label = document.createElement('div');
    label.className = 'setting__label';
    label.textContent = spec.label;
    if (spec.soon) {
      const soon = document.createElement('span');
      soon.className = 'setting__soon';
      soon.textContent = 'próximamente';
      label.appendChild(soon);
    }
    const control = document.createElement('div');
    control.className = 'setting__control';
    row.append(label, control);
    rows.appendChild(row);

    if (spec.type === 'number') {
      const minus = button('−', () => change(name, Math.max(spec.min, current.ajustes[name] - spec.step)));
      const value = document.createElement('span');
      value.className = 'setting__value';
      const plus = button('+', () => change(name, Math.min(spec.max, current.ajustes[name] + spec.step)));
      control.append(minus, value, plus);
      controls[name] = (v, editable) => {
        value.textContent = name === 'holeTime' ? formatTime(v) : String(v);
        minus.disabled = !editable || v <= spec.min;
        plus.disabled = !editable || v >= spec.max;
      };
    } else if (spec.type === 'boolean') {
      const toggle = button('', () => change(name, !current.ajustes[name]));
      toggle.classList.add('setting__toggle');
      control.append(toggle);
      controls[name] = (v, editable) => {
        toggle.textContent = v ? 'Sí' : 'No';
        toggle.classList.toggle('is-on', v);
        toggle.disabled = !editable;
      };
    }
  }

  function button(text, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'setting__button';
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  // state: estado de la sala (S2C.LOBBY); myId: tu id
  function update(state, myId) {
    current = state;
    amHost = state.anfitrion === myId;
    const course = getCourse(state.ajustes.course);
    courseBox.textContent = course ? `Recorrido: ${course.nombre} — ${course.descripcion}` : '';
    // La dirección en grande, sin "http://" (los navegadores la entienden igual), y entera debajo
    joinUrl.textContent = String(state.direccion ?? '').replace(/^https?:\/\//, '');
    joinFull.textContent = state.direccion ?? '';
    const others = state.otrasDirecciones ?? [];
    joinOthers.hidden = others.length === 0;
    joinOthers.textContent = others.length ? `Si no funciona, prueba: ${others.join(' · ')}` : '';
    // Los enlaces de la ayuda, en el mismo servidor desde el que se juega
    root.querySelector('.lobby__help-test').href = `${location.origin}/prueba`;
    root.querySelector('.lobby__help-sheet').href = `${location.origin}/ayuda`;

    // Jugadores
    list.replaceChildren();
    for (const player of state.jugadores) {
      const row = document.createElement('div');
      row.className = `player${player.conectado ? '' : ' is-away'}`;
      const dot = document.createElement('span');
      dot.className = 'player__ball';
      dot.style.background = cssColor(colorById(player.color)?.hex ?? 0xffffff);
      const name = document.createElement('span');
      name.className = 'player__name';
      name.textContent = player.nombre + (player.id === myId ? ' (tú)' : '');
      row.append(dot, name);
      // Prompt 25: el icono del gorro que lleva puesto
      const icon = hatIcon(player.cosmeticos?.gorro);
      if (icon) {
        const img = document.createElement('img');
        img.className = 'player__hat';
        img.src = icon;
        img.alt = '';
        row.append(img);
      }
      if (player.anfitrion) row.insertAdjacentHTML('beforeend', CROWN); // icono fijo, sin datos
      const info = document.createElement('span');
      info.className = 'player__info';
      info.textContent = player.conectado ? (player.ping === null ? '' : `${player.ping} ms`) : 'desconectado (reconectando…)';
      row.append(info);
      list.appendChild(row);
    }
    count.textContent = `${state.jugadores.length}/8`;

    // Prompt 25: lo mío (para el panel de personalizar) y los colores de los demás (bloqueados)
    const mine = state.jugadores.find((p) => p.id === myId);
    if (mine) {
      myLook = { color: mine.color, ...mine.cosmeticos };
      if (customOverlay.hidden) customizer.setLook(myLook);
    }
    customizer.setTaken(new Map(state.jugadores.filter((p) => p.id !== myId).map((p) => [p.color, p.nombre])));

    // Ajustes
    // Prompt 26a: con el anfitrión en el editor (o probando un hoyo) no se cambia nada ni se empieza
    const inEditor = state.estado === 'editor' || state.estado === 'prueba';
    const canEdit = amHost && !inEditor;
    for (const [name, render] of Object.entries(controls)) render(state.ajustes[name], canEdit);
    cards.update(state.ajustes.course, canEdit);
    who.textContent = amHost ? '(los eliges tú)' : '(los elige el anfitrión)';
    startButton.hidden = !canEdit;
    editorButton.hidden = !canEdit;
    waiting.hidden = canEdit;
    waiting.textContent = inEditor ? (amHost ? 'Abriendo el editor…' : 'El anfitrión está creando un hoyo en el editor…') : 'Esperando al anfitrión…';
  }

  return {
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      closeCustom();
    },
    get visible() {
      return !root.hidden;
    },
    update,
  };
}
