// Vigilante de FPS (prompt 24): si el juego va por debajo de LOW_FPS durante LOW_SECONDS seguidos (jugando, no en
// la sala ni en la presentación) y la calidad no es ya "baja", avisa UNA vez para sugerir bajarla. Sin navegador:
// se le pasa el tiempo de cada fotograma (así se puede probar en Node).
//
//   const watch = createFpsWatch({ onSlow: () => … });
//   watch.update(delta, activo)   // en cada fotograma; activo = se está jugando y la calidad no es "baja"
//   watch.dismiss()               // "No, gracias": no vuelve a avisar en esta visita

export const LOW_FPS = 45;
export const LOW_SECONDS = 10;
const MAX_FRAME = 0.5; // s: un fotograma más largo (pestaña oculta, cambio de hoyo) no cuenta

export function createFpsWatch({ onSlow, threshold = LOW_FPS, seconds = LOW_SECONDS } = {}) {
  let frames = 0;
  let time = 0; // tiempo del segundo que se está midiendo
  let slowFor = 0; // segundos seguidos por debajo del umbral
  let done = false; // ya ha avisado (o se ha descartado)

  return {
    update(delta, active) {
      if (done) return;
      if (!active || !(delta > 0) || delta > MAX_FRAME) {
        frames = 0;
        time = 0;
        if (!active) slowFor = 0;
        return;
      }
      frames++;
      time += delta;
      if (time < 1) return;
      // Un segundo medido: ¿cuántos fotogramas por segundo?
      const fps = frames / time;
      slowFor = fps < threshold ? slowFor + time : 0;
      frames = 0;
      time = 0;
      if (slowFor >= seconds) {
        done = true;
        onSlow?.(Math.round(fps));
      }
    },
    dismiss() {
      done = true;
    },
    // Para probar (golf.lento()): vuelve a empezar, con otro umbral
    reset(newThreshold = threshold) {
      threshold = newThreshold;
      done = false;
      slowFor = 0;
      frames = 0;
      time = 0;
    },
    get slowFor() {
      return slowFor;
    },
  };
}
