// Contador de fotogramas por segundo hecho a mano.
// Cuenta los fotogramas y cada medio segundo calcula la media y la muestra, junto con las
// llamadas de dibujo (draw calls) del último fotograma: cuantas menos, más fluido en
// ordenadores modestos. Opcionalmente añade más datos (triángulos, texturas…).

const UPDATE_INTERVAL = 0.5; // segundos entre actualizaciones del texto

export function createFpsCounter() {
  const element = document.createElement('div');
  element.className = 'fps-counter';
  element.textContent = 'FPS: --';
  document.body.appendChild(element);

  let frames = 0;
  let elapsed = 0;

  let lastFps = null;

  // Hay que llamarla una vez por fotograma con el tiempo transcurrido (en segundos) y,
  // opcionalmente, las llamadas de dibujo del fotograma y una función que da más datos en texto
  // (solo se llama cuando se actualiza el texto, no en cada fotograma)
  function update(deltaSeconds, drawCalls, getDetails) {
    frames++;
    elapsed += deltaSeconds;
    if (elapsed >= UPDATE_INTERVAL) {
      lastFps = Math.round(frames / elapsed);
      const calls = drawCalls === undefined ? '' : ` · ${drawCalls} draw calls`;
      element.textContent = `FPS: ${lastFps}${calls}${getDetails ? ` · ${getDetails()}` : ''}`;
      frames = 0;
      elapsed = 0;
    }
  }

  return {
    update,
    setVisible(visible) {
      element.hidden = !visible;
    },
    get fps() {
      return lastFps;
    },
  };
}
