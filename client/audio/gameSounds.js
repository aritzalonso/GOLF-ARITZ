// Qué suena con cada evento del juego (prompt 21).
//
// soundsForEvent(evento, ctx) es PURA (se prueba en Node): devuelve [{ id, volume, rate, position, own }].
//   ctx: { myId, ballPosition(id), holePosition, obstacle(id) }
// createGameSounds({ engine, getContext }) la usa con el motor de verdad: onEvent(evento), shot(fuerza),
// ui(id).

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// Material del rebote → sonido. Pared y suelo suenan distinto
const WALL_SOUNDS = { madera: 'paredMadera', piedra: 'paredPiedra', goma: 'goma', nieve: 'paja', tubo: 'paredPiedra', hielo: 'sueloHielo' };
const FLOOR_SOUNDS = {
  cesped: 'sueloCesped',
  alfombra: 'sueloCesped',
  arena: 'sueloArena',
  piedra: 'sueloPiedra',
  madera: 'sueloPiedra',
  copa: 'sueloPiedra',
  tubo: 'sueloPiedra',
  hielo: 'sueloHielo',
  goma: 'goma',
  nieve: 'paja',
  agua: 'rasante',
};
export const bounceSoundId = (tipo, material) =>
  tipo === 'pared' ? (WALL_SOUNDS[material] ?? 'paredMadera') : (FLOOR_SOUNDS[material] ?? 'sueloCesped');

// Fuerza del golpe (0..1) → volumen y tono del putter: suave = bajito y grave, fuerte = alto y agudo
export const shotSound = (power) => ({ id: 'golpe', volume: 0.3 + 0.7 * clamp(power, 0, 1), rate: 0.85 + 0.35 * clamp(power, 0, 1) });

export function soundsForEvent(event, { myId = null, ballPosition = () => null, holePosition = null, obstacle = () => null } = {}) {
  const mine = event.id === myId;
  const at = event.position ?? ballPosition(event.id);
  switch (event.type) {
    case 'golpe':
      // El tuyo suena al momento en tu pantalla (shot); el de los demás llega con el evento
      return mine ? [] : [{ ...shotSound((event.velocidad ?? 5) / 10), position: ballPosition(event.id), own: false }];
    case 'rebote':
      return [{ id: bounceSoundId(event.tipo, event.superficie), volume: clamp((event.velocidad - 0.8) / 5 + 0.15, 0.15, 1), rate: 1, position: at, own: mine }];
    case 'choqueBolas':
      return [{ id: 'bolas', volume: clamp(event.fuerza / 4, 0.2, 1), rate: 1, position: event.position, own: event.ids.includes(myId) }];
    case 'embocada': {
      const list = [{ id: 'copa', volume: 1, rate: 1, position: holePosition, own: mine }];
      if (event.strokes === 1) list.push({ id: 'hoyoEnUno', volume: mine ? 1 : 0.6, rate: 1, position: holePosition, own: mine });
      return list;
    }
    case 'fuera':
      return mine ? [{ id: 'fuera', volume: 1, rate: 1, position: null, own: true }] : [];
    case 'reaparecida':
      return [{ id: 'reaparecer', volume: mine ? 1 : 0.6, rate: 1, position: ballPosition(event.id), own: mine }];
    case 'obstaculo':
      return obstacleSounds(event, mine, obstacle);
    default:
      return [];
  }
}

function obstacleSounds(event, mine, obstacle) {
  const one = (id, rate = 1, volume = 1) => [{ id, volume, rate, position: event.position, own: mine }];
  switch (event.tipo) {
    case 'agua':
      return event.accion === 'hundida' ? one('salpicadura') : one('rasante');
    case 'acelerador':
      return one('acelerador');
    case 'seta':
      return one('boing', 1.15);
    case 'trampolin':
      return one('boing', 0.8);
    case 'ventilador':
      return one('soplo', 1, 0.6);
    case 'teletransporte':
      return one('portal');
    case 'canon': {
      if (event.accion === 'captura') return one('canonCarga');
      const catapult = obstacle(event.obstaculo)?.params?.aspecto === 'catapulta';
      return one(catapult ? 'catapulta' : 'canonDisparo');
    }
    default:
      return [];
  }
}

export function createGameSounds({ engine, getContext }) {
  return {
    onEvent(event) {
      for (const s of soundsForEvent(event, getContext())) engine.play(s.id, s);
    },
    // Tu golpe: suena al soltar el palo, con la fuerza que has dado (0..1)
    shot(power) {
      engine.play('golpe', { ...shotSound(power), own: true });
    },
    ui(id) {
      engine.play(id, { own: true });
    },
  };
}
