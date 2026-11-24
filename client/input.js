// Entrada de ratón y teclado, en un único sitio.
//
// Los eventos del navegador llegan en cualquier momento; aquí se van acumulando y, al principio
// de cada fotograma, input.beginFrame() los "congela" para que todo el fotograma vea lo mismo:
//   input.mouseDelta        movimiento del ratón desde el fotograma anterior (píxeles)
//   input.wheelSteps        pasos de rueda (+ alejar, − acercar)
//   input.isDown(botón)     botón mantenido;  pressed / released: pulsado / soltado en este fotograma
//   input.keyDown(código)   tecla mantenida;  keyPressed: pulsada en este fotograma
//
// Los botones del ratón solo cuentan con el cursor bloqueado (Pointer Lock). Así el clic que
// bloquea el cursor no golpea, y los clics en el panel de ajustes no afectan al juego.

export const MOUSE_LEFT = 0;
export const MOUSE_RIGHT = 2;

export function createInput(canvas) {
  const buttonsDown = new Set();
  const keysDown = new Set();
  let lockAllowed = true;

  // Lo que llega entre fotogramas
  const pending = emptyFrame();
  // Lo del fotograma actual
  let frame = emptyFrame();

  const isLocked = () => document.pointerLockElement === canvas;

  document.addEventListener('mousemove', (event) => {
    if (!isLocked()) return;
    pending.dx += event.movementX;
    pending.dy += event.movementY;
  });

  // Prompt 19 (golpe clásico): los movimientos del ratón EN BRUTO, cada uno con su instante, en cuanto
  // llegan (no por fotogramas). Chrome junta en un solo evento los de cada fotograma; los de verdad
  // se recuperan con getCoalescedEvents(). Así la fuerza del golpe no depende de los FPS
  const rawMoveListeners = new Set();
  const rawButtonListeners = new Set();
  document.addEventListener('pointermove', (event) => {
    if (!isLocked() || rawMoveListeners.size === 0) return;
    const list = event.getCoalescedEvents?.() ?? [];
    for (const raw of list.length ? list : [event]) {
      for (const listener of rawMoveListeners) listener(raw.movementY, raw.timeStamp);
    }
  });

  document.addEventListener('mousedown', (event) => {
    if (!isLocked()) return;
    buttonsDown.add(event.button);
    pending.pressedButtons.add(event.button);
    for (const listener of rawButtonListeners) listener(event.button, true, event.timeStamp);
  });

  document.addEventListener('mouseup', (event) => {
    if (!buttonsDown.delete(event.button)) return;
    pending.releasedButtons.add(event.button);
    for (const listener of rawButtonListeners) listener(event.button, false, event.timeStamp);
  });

  // La rueda funciona siempre, salvo encima del panel de ajustes
  window.addEventListener(
    'wheel',
    (event) => {
      if (event.target.closest?.('.lil-gui, .menu, .ed__palette, .ed__side, .ed__dialog')) return; // ahí la rueda sirve para desplazarse (y en el editor, prompt 26a)
      event.preventDefault();
      pending.wheel += Math.sign(event.deltaY);
    },
    { passive: false },
  );

  // Al perder el bloqueo (Esc) se sueltan todos los botones
  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) return;
    for (const button of buttonsDown) pending.releasedButtons.add(button);
    buttonsDown.clear();
  });

  window.addEventListener('keydown', (event) => {
    // Escribiendo en un campo del panel (por ejemplo, un número), las teclas no son del juego
    if (event.target.closest?.('input, textarea, select')) return;
    if (!keysDown.has(event.code)) pending.pressedKeys.add(event.code);
    keysDown.add(event.code);
  });
  window.addEventListener('keyup', (event) => keysDown.delete(event.code));
  window.addEventListener('blur', () => keysDown.clear());

  // Sin menú contextual con el clic derecho (sirve para cancelar el golpe)
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('contextmenu', (event) => {
    if (isLocked()) event.preventDefault();
  });

  // Bloquea el cursor. unadjustedMovement pide el movimiento "en bruto" del ratón, sin la
  // aceleración de Windows, para que el tirón del golpe sea siempre igual. Si el navegador no
  // lo soporta, se pide el bloqueo normal.
  // Devuelve una promesa: true si el cursor ha quedado bloqueado. Puede ser false, por ejemplo,
  // si se pide justo después de pulsar Esc (Chrome obliga a esperar un momento).
  async function requestLock() {
    if (!lockAllowed) return false;
    if (isLocked()) return true;
    try {
      // Esta llamada tiene que ir antes de cualquier "await": el navegador solo deja bloquear
      // el cursor como respuesta directa a un clic
      await canvas.requestPointerLock({ unadjustedMovement: true });
    } catch (error) {
      if (error?.name !== 'NotSupportedError') return false;
      try {
        await canvas.requestPointerLock();
      } catch {
        return false; // sin Pointer Lock: el juego sigue funcionando, pero sin bloquear el cursor
      }
    }
    return isLocked() || waitForLock(500);
  }

  // Algunos navegadores no devuelven promesa: esperamos al evento de bloqueo un ratito
  function waitForLock(ms) {
    return new Promise((resolve) => {
      const done = () => {
        document.removeEventListener('pointerlockchange', done);
        resolve(isLocked());
      };
      document.addEventListener('pointerlockchange', done);
      setTimeout(done, ms);
    });
  }

  function beginFrame() {
    frame = { ...pending }; // se queda con lo acumulado…
    Object.assign(pending, emptyFrame()); // …y se empieza a acumular de cero
  }

  return {
    get locked() {
      return isLocked();
    },
    requestLock,
    // La cámara de depuración lo desactiva: suelta el cursor y no deja volver a bloquearlo
    setLockAllowed(allowed) {
      lockAllowed = allowed;
      if (!allowed && isLocked()) document.exitPointerLock();
    },
    beginFrame,
    get mouseDelta() {
      return { x: frame.dx, y: frame.dy };
    },
    get wheelSteps() {
      return frame.wheel;
    },
    // Prompt 19: avisos en bruto. onRawMove(fn(dy, t)) y onRawButton(fn(botón, pulsado, t)); devuelven
    // una función para darse de baja
    onRawMove(listener) {
      rawMoveListeners.add(listener);
      return () => rawMoveListeners.delete(listener);
    },
    onRawButton(listener) {
      rawButtonListeners.add(listener);
      return () => rawButtonListeners.delete(listener);
    },
    isDown: (button) => buttonsDown.has(button),
    pressed: (button) => frame.pressedButtons.has(button),
    released: (button) => frame.releasedButtons.has(button),
    keyDown: (code) => keysDown.has(code),
    keyPressed: (code) => frame.pressedKeys.has(code),
  };
}

function emptyFrame() {
  return { dx: 0, dy: 0, wheel: 0, pressedButtons: new Set(), releasedButtons: new Set(), pressedKeys: new Set() };
}
