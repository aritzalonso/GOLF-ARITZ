// Contador de fotogramas por segundo hecho a mano.
// Cuenta los fotogramas y cada medio segundo calcula la media y la muestra.

const UPDATE_INTERVAL = 0.5; // segundos entre actualizaciones del texto

export function createFpsCounter() {
  const element = document.createElement('div');
  element.className = 'fps-counter';
  element.textContent = 'FPS: --';
  document.body.appendChild(element);

  let frames = 0;
  let elapsed = 0;

  // Hay que llamarla una vez por fotograma con el tiempo transcurrido (en segundos)
  function update(deltaSeconds) {
    frames++;
    elapsed += deltaSeconds;
    if (elapsed >= UPDATE_INTERVAL) {
      element.textContent = `FPS: ${Math.round(frames / elapsed)}`;
      frames = 0;
      elapsed = 0;
    }
  }

  return { update };
}
