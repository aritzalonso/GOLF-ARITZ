// Modo espectador: cuando has acabado el hoyo (embocado, máximo o tiempo) o no lo juegas (has
// entrado a mitad), la cámara sigue a otro jugador que siga jugando. Clic izquierdo: el siguiente.
// Abajo sale una banda "Viendo a NOMBRE" con tu resultado. Si ya no juega nadie, vista general.

import './ui/spectator.css';
import { scoreTerm } from '@shared/rules/scoreTerms.js';

const KEEP_OWN_BALL_MS = 1500; // al embocar, la cámara se queda un momento viendo tu bola caer

export function createSpectator() {
  const banner = document.createElement('div');
  banner.className = 'spectator ui-panel';
  banner.hidden = true;
  const watching = document.createElement('div');
  watching.className = 'spectator__watching';
  const result = document.createElement('div');
  result.className = 'spectator__result';
  banner.append(watching, result);
  document.body.appendChild(banner);

  let targetId = null;
  let finishedAt = null;

  // Tu resultado en el hoyo, en una frase
  function resultText(mine, par) {
    if (!mine) return 'Juegas desde el siguiente hoyo';
    const golpes = `${mine.strokes} ${mine.strokes === 1 ? 'golpe' : 'golpes'}`;
    if (mine.status === 'embocado') return `Has embocado: ${scoreTerm(mine.strokes, par)} (${golpes})`;
    if (mine.status === 'maximo') return `Golpes máximos (${golpes})`;
    if (mine.status === 'tiempo') return `Se acabó tu tiempo (${golpes})`;
    return '';
  }

  // Cada fotograma. mine: tú en el hoyo (o null si no lo juegas); candidates: [{ id, nombre }]
  // de los que siguen jugando con su bola visible; switchTarget: clic para cambiar.
  // Devuelve { active, targetId } (targetId null = vista general)
  function update({ mine, par, candidates, switchTarget, now }) {
    const done = !mine || mine.status !== 'jugando';
    if (!done) {
      finishedAt = null;
      targetId = null;
      banner.hidden = true;
      return { active: false, targetId: null };
    }
    finishedAt ??= now;
    // Un momento viendo tu propia bola (por ejemplo, caer en la copa)
    if (mine && now - finishedAt < KEEP_OWN_BALL_MS) {
      banner.hidden = true;
      return { active: false, targetId: null };
    }
    const ids = candidates.map((c) => c.id);
    if (!ids.includes(targetId)) targetId = ids[0] ?? null;
    if (switchTarget && ids.length > 1) targetId = ids[(ids.indexOf(targetId) + 1) % ids.length];

    const target = candidates.find((c) => c.id === targetId);
    watching.textContent = target ? `Viendo a ${target.nombre}${ids.length > 1 ? ' · clic para cambiar' : ''}` : 'Esperando a que termine el hoyo';
    result.textContent = resultText(mine, par);
    banner.hidden = false;
    return { active: true, targetId };
  }

  return {
    update,
    hide() {
      banner.hidden = true;
      targetId = null;
      finishedAt = null;
    },
  };
}
