// Nombres de todos los mensajes entre cliente y servidor (Socket.IO).
// Usar siempre estas constantes, nunca el texto a mano, para no equivocarse al escribirlos.

// --- Cliente → servidor ---
export const C2S = {
  // Sala (prompt 9)
  JOIN: 'unirse', // { nombre, color, llave, cosmeticos?, desbloqueados? } → respuesta { ok, you, nombre, color } o { ok: false, error, detail }
  SETTINGS: 'ajustes', // (anfitrión) cambio parcial de ajustes → respuesta { ok, error? }
  START: 'empezar', // (anfitrión) empieza la partida con el recorrido elegido
  BACK_TO_LOBBY: 'volverASala', // (anfitrión) todos vuelven a la sala
  NEXT: 'siguiente', // (anfitrión) en los resultados del hoyo, pasar ya al siguiente
  END_HOLE: 'terminarHoyo', // (anfitrión) terminar el hoyo ya: los que no han acabado, como si se acabara el tiempo
  PLAY_AGAIN: 'otraVez', // (anfitrión) en la pantalla final, jugar otra vez el mismo recorrido
  READY: 'listo', // el cliente ha construido el hoyo (en 'cargando')
  CHAT: 'chat', // { texto } → respuesta { ok, error? }
  COSMETICS: 'cosmeticos', // (prompt 25, solo en la sala) { color?, dibujo, gorro, estela, desbloqueados: [premios] } → { ok, error? }

  // Editor de hoyos (prompt 26a; solo el anfitrión, y solo con la sala en 'editor' o 'prueba'). Todos con respuesta (ack)
  EDITOR_OPEN: 'editorAbrir', // (desde la sala) → { ok, error? }: la sala pasa a 'editor'
  EDITOR_CLOSE: 'editorCerrar', // (desde 'editor' o 'prueba') vuelve a la sala
  EDITOR_TEST: 'editorProbar', // { hoyo } → { ok, errores?, avisos? }: valida el hoyo y lo juega solo el anfitrión ('prueba')
  EDITOR_BACK: 'editorVolver', // (desde 'prueba') vuelve al editor
  HOLES_LIST: 'hoyosLista', // → { ok, hoyos: [{ id, nombre, par, tema, piezas, completado, modificado }] }
  HOLE_LOAD: 'hoyoCargar', // { id } → { ok, hoyo }
  HOLE_SAVE: 'hoyoGuardar', // { hoyo } → { ok, id, completado, jugable, avisos } o { ok: false, errores }
  HOLE_DUPLICATE: 'hoyoDuplicar', // { id } → igual que guardar
  HOLE_RENAME: 'hoyoRenombrar', // { id, nombre } → igual que guardar
  HOLE_DELETE: 'hoyoBorrar', // { id } → { ok, errores? }
  HOLE_IMPORT: 'hoyoImportar', // { texto } (el JSON de un archivo) → igual que guardar, con un id nuevo

  // Juego
  SHOT: 'golpe', // { dir: { x, z }, velocidad }
  RESET: 'reiniciar', // R: la bola vuelve al sitio del último golpe
  PING: 'ping', // { rtt } (el último ping medido) con respuesta (ack): la hora del servidor

  // Solo en desarrollo (el servidor los ignora en modo partida)
  DEBUG_PLACE: 'debug:colocar', // { x, y, z }: coloca tu bola ahí
  DEBUG_PHYSICS: 'debug:fisica', // { name, value } o { surface, field, value } (material)
  DEBUG_RULES: 'debug:reglas', // { maxStrokes?, resetPenalty? }
  DEBUG_LOAD_HOLE: 'debug:cargarHoyo', // { holeId }: todos pasan a jugar ese hoyo (p. ej. 'lab')
  DEBUG_DROP: 'debug:soltar', // { x, y, z }: deja caer tu bola desde ahí
  DEBUG_SKIP_HOLE: 'debug:saltarHoyo', // termina el hoyo ya (en juego libre, lo vuelve a empezar)
  DEBUG_SET_TIME: 'debug:tiempo', // { segundos }: tiempo que le queda al hoyo
  DEBUG_END_GAME: 'debug:terminarPartida', // pasar ya a la clasificación final
  DEBUG_BOUNCE_PRESET: 'debug:rebote', // { preset }: preset de rebote para todos (prompt 20b)
  DEBUG_BOUNCE_TABLE: 'debug:tablaRebote', // (con respuesta) tabla de medidas del rebote actual
};

// --- Servidor → cliente ---
export const S2C = {
  // Sala: { estado (el de la partida: 'sala', 'cargando', 'jugando'…), anfitrion, ajustes, jugadores: [{ id, nombre, color,
  //   conectado, ping, anfitrion }], llena, direccion }. Llega al conectar (también antes de
  //   unirse, para la pantalla de entrada), en cada cambio y cada 2 s
  LOBBY: 'sala',
  CHAT: 'chat', // { id, nombre, color, texto, sistema }
  // Partida (server/game.js): { estado, recorrido, hoyo, holeId, totalHoyos, pares,
  //   finPresentacion, finHoyo, finResultados (hora del servidor, ms), motivoFin, marcador,
  //   espectadores, clasificacion }. En cada cambio y al unirse. Prompt 26a: estados nuevos 'editor' y 'prueba'
  GAME: 'partida',

  WELCOME: 'bienvenida', // { you, holeId, holeData? (solo hoyos propios), config, players, snapshot, tick, devParams? }
  SNAPSHOT: 'instantanea', // { t, tick, ht, bolas: [{ id, p, q, parada, embocada, oculta, tp }] }
  EVENT: 'evento', // eventos de las reglas: { type, id, tick, … }
  PLAYERS: 'jugadores', // jugadores del hoyo: [{ id, strokes, maxStrokes, status, respawning }]
  // Prompt 26a: los datos de los hoyos PROPIOS (los del juego vienen en el paquete): { hoyos: [hoyo] }. Se mandan antes
  // de empezar una partida con ellos, al probar y a quien entra o vuelve a mitad de partida
  CUSTOM_HOLES: 'hoyosPropios',
  EDITOR_TEST_RESULT: 'editorResultado', // (al anfitrión, al probar) { ok, rutaPrueba?, golpes, motivo? }: ¿embocó de verdad?

  // Solo en desarrollo
  DEBUG_SHOT_STATS: 'debug:datosGolpe', // medidas de tu último golpe al acabar (shotStats.js)
  DEBUG_PARAMS: 'debug:parametros', // parámetros de la física tras un cambio de preset (a todos)
};
