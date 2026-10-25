// Nombres de todos los mensajes entre cliente y servidor (Socket.IO).
// Usar siempre estas constantes, nunca el texto a mano, para no equivocarse al escribirlos.

// --- Cliente → servidor ---
export const C2S = {
  SHOT: 'golpe', // { dir: { x, z }, velocidad }
  RESET: 'reiniciar', // R: la bola vuelve al sitio del último golpe
  REPLAY_HOLE: 'repetirHoyo', // (temporal) ese jugador vuelve a la salida con 0 golpes
  PING: 'ping', // con respuesta (ack): el servidor contesta con su hora

  // Solo en desarrollo (el servidor los ignora en modo partida)
  DEBUG_PLACE: 'debug:colocar', // { x, y, z }: coloca tu bola ahí
  DEBUG_PHYSICS: 'debug:fisica', // { name, value } o { surface, field, value } (material)
  DEBUG_RULES: 'debug:reglas', // { maxStrokes?, resetPenalty? }
  DEBUG_LOAD_HOLE: 'debug:cargarHoyo', // { holeId }: todos pasan a jugar ese hoyo (p. ej. 'lab')
  DEBUG_DROP: 'debug:soltar', // { x, y, z }: deja caer tu bola desde ahí
};

// --- Servidor → cliente ---
export const S2C = {
  WELCOME: 'bienvenida', // { you, holeId, config, players, snapshot, tick, devParams? }
  SNAPSHOT: 'instantanea', // { t, tick, bolas: [{ id, p, q, parada, embocada, oculta, tp }] }
  EVENT: 'evento', // eventos de las reglas: { type, id, tick, … }
  PLAYERS: 'jugadores', // [{ id, number, strokes, maxStrokes, status, respawning }]

  // Solo en desarrollo
  DEBUG_SHOT_STATS: 'debug:datosGolpe', // medidas de tu último golpe al acabar (shotStats.js)
};
