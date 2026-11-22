// F1 → "Sonido" (prompt 21, solo desarrollo): un botón por sonido para escucharlo y deslizadores de
// volumen, tono y duración de cada uno (al soltarlos se vuelve a generar y suena), y "Copiar
// constantes" con la tabla SOUND_SETTINGS lista para pegar en client/audio/sounds.js.

import { SOUND_IDS, SOUND_SETTINGS, soundInfo } from './sounds.js';

export function createSoundFolder(gui, { audio, copyText }) {
  const folder = gui.addFolder('Sonido');
  const state = { estado: '' };
  const status = folder.add(state, 'estado').name('Motor').disable();
  const refresh = () => {
    status.setValue(!audio.available ? 'sin Web Audio' : audio.running ? `en marcha · ${audio.voices} voces` : 'esperando un clic');
  };
  setInterval(refresh, 1000);

  for (const id of SOUND_IDS) {
    const info = soundInfo(id);
    const sub = folder.addFolder(info.label);
    const listen = () => {
      audio.unlock();
      if (info.loop) {
        // Los continuos: suenan 1,5 s
        const h = audio.loop(id);
        h.set({ volume: 1, own: true, filter: { type: 'lowpass', freq: 1500, q: 0.7 } });
        setTimeout(() => h.stop(), 1500);
      } else audio.play(id, { own: true });
    };
    sub.add({ listen }, 'listen').name('▶ Escuchar');
    const settings = SOUND_SETTINGS[id];
    const regenerate = () => {
      audio.regenerate(id);
      listen();
    };
    sub.add(settings, 'volumen', 0, 1, 0.05).onFinishChange(listen);
    sub.add(settings, 'tono', 0.5, 2, 0.05).onFinishChange(regenerate);
    sub.add(settings, 'duracion', 0.5, 2, 0.05).name('duración').onFinishChange(regenerate);
    sub.close();
  }

  folder
    .add(
      {
        copy: () => {
          const lines = Object.entries(SOUND_SETTINGS).map(
            ([id, s]) => `  ${id}: { volumen: ${s.volumen}, tono: ${s.tono}, duracion: ${s.duracion} },`,
          );
          copyText(`// --- client/audio/sounds.js ---\nexport const SOUND_SETTINGS = {\n${lines.join('\n')}\n};`, 'sonidos');
        },
      },
      'copy',
    )
    .name('Copiar constantes');
  folder.close();
}
