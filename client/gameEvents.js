// Reacción a los eventos de las reglas que llegan del servidor: avisos grandes (los tuyos),
// avisos laterales (los de los demás, con su nombre) y efectos de los obstáculos.

import { showBigNotice, showSideNotice, scoreTone } from './ui/notices.js';

const OUT_REASONS = {
  caida: 'La bola se ha caído',
  pared: 'Se ha quedado sobre una pared',
  agua: '¡Al agua!',
  'zona-fuera': 'Zona prohibida',
  terreno: 'Fuera del recorrido',
  atascada: 'La bola no se paraba',
};
const strokesText = (n) => `${n} ${n === 1 ? 'golpe' : 'golpes'}`;
// Con exclamación si es hoyo en uno o va a par o mejor: "¡Birdie!", pero "Bogey"
const termText = (event) => (event.strokes === 1 || event.strokes <= event.par ? `¡${event.term}!` : event.term);

// ctx: { world, myId, nameOf(id), scheduleScorecard(resultado) }
export function handleGameEvent(event, { world, myId, nameOf, scheduleScorecard }) {
  // Un obstáculo ha actuado sobre una bola (o salpicadura en el agua): efecto visual y, en
  // desarrollo, una línea en la consola (más adelante, sonidos y partículas)
  if (event.type === 'obstaculo') {
    if (import.meta.env.DEV) {
      const p = event.position;
      console.log(`[obstáculo] ${event.tipo} · ${event.accion} · ${nameOf(event.id)} en (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
    world?.onObstacleEvent(event);
    return;
  }
  if (!world) return;

  // Eventos de otros jugadores: un aviso lateral pequeño cuando embocan
  if (event.id !== myId) {
    if (event.type === 'embocada') {
      showSideNotice(`${nameOf(event.id)} ha embocado: ${termText(event)}`, { icon: 'flag', tone: scoreTone(event.term) });
    }
    return;
  }

  switch (event.type) {
    case 'golpe':
      break; // la bola empezará a moverse en las próximas instantáneas

    case 'fuera':
      world.putter.cancel();
      showBigNotice('Fuera de límites', OUT_REASONS[event.reason] ?? '', 'red');
      if (event.penalty) showSideNotice('+1 golpe de penalización', { icon: 'warning', tone: 'red' });
      break;

    case 'reaparecida':
      world.putter.cancel();
      if (event.cause === 'reinicio') {
        showSideNotice(event.penalty ? 'Bola reiniciada (+1 golpe)' : 'Bola reiniciada', {
          icon: 'reset',
          tone: event.penalty ? 'orange' : 'blue',
        });
      }
      break;

    case 'embocada': {
      const tone = scoreTone(event.term);
      showBigNotice(termText(event), strokesText(event.strokes), tone);
      scheduleScorecard({ strokes: event.strokes, term: event.term, tone });
      break;
    }

    case 'maximo':
      showBigNotice('Golpes máximos', strokesText(event.strokes), 'red');
      scheduleScorecard({ strokes: event.strokes, term: 'Máximo', tone: 'red' });
      break;
  }
}
