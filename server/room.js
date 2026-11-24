// La sala con su partida: une los sockets (Socket.IO) con la sala (lobby.js), la partida
// (game.js) y el hoyo en juego (session.js).
//
// - Al conectarse, cualquier socket recibe el estado de la sala (la pantalla de entrada lo usa
//   para mostrar los colores ocupados y si la sala está llena).
// - Con 'unirse' pasa a ser un jugador: entra en el grupo "jugadores" de Socket.IO, que es el
//   que recibe el chat, el estado de la partida, las instantáneas y los eventos del hoyo.
// - El anfitrión cambia los ajustes (en la sala), empieza la partida, pasa al siguiente hoyo en
//   los resultados, juega otra vez en la pantalla final y puede devolver a todos a la sala.
// - Si un jugador se desconecta, su sitio (y su bola, con sus golpes) se guarda durante el tiempo
//   de reconexión; si vuelve con su llave, lo recupera todo.

import { performance } from 'node:perf_hooks';
import { C2S, S2C } from '../shared/protocol.js';
import { CHAT_MAX } from '../shared/players.js';
import { getHole } from '../shared/holes/index.js';
import { createLobby } from './lobby.js';
import { createSession } from './session.js';
import { createGame } from './game.js';
import { createCustomHoles } from './customHoles.js';
import { runBounceTable } from './bounceWorker.js';

const PLAYERS_ROOM = 'jugadores';
const EXPIRE_EVERY_MS = 250; // cada cuánto se mira si alguien ha superado el tiempo de reconexión
const LOBBY_EVERY_MS = 2000; // la sala se reenvía cada 2 s (para los pings)
const WARN_EVERY_MS = 5000; // avisos de mensajes que fallan: como mucho uno cada 5 s por cliente
const EDITOR_BURST = 6; // prompt 26a: mensajes del editor seguidos que se aceptan…
const EDITOR_PER_SECOND = 2; // …y luego, cuántos por segundo

// joinUrl: dirección que se enseña en la sala para que los amigos se unan
// timeScale: (solo pruebas) multiplica los tiempos de la partida
// otherUrls (prompt 24): las demás direcciones de red reales, por si la primera no sirve
// holesDir (prompt 26a): carpeta de los hoyos propios (por defecto, hoyos-propios/ junto al proyecto)
export function createRoom({ RAPIER, io, devMode, log = console.log, reconnectMs, joinUrl, otherUrls = [], timeScale = 1, holesDir, editorFast = false }) {
  const lobby = createLobby({ reconnectMs });
  const holes = createCustomHoles({ RAPIER, dir: holesDir, log });
  holes.load();
  const sockets = new Map(); // id del jugador → su socket (solo si está conectado)
  const session = createSession({
    RAPIER,
    devMode,
    log,
    emit: (type, data) => io.to(PLAYERS_ROOM).emit(type, data),
    emitVolatile: (type, data) => io.to(PLAYERS_ROOM).volatile.emit(type, data),
    sendTo: (id, type, data) => sockets.get(id)?.emit(type, data),
    sendToVolatile: (id, type, data) => sockets.get(id)?.volatile.emit(type, data),
  });
  // Los datos de los hoyos PROPIOS (los del juego vienen en el paquete de cada navegador): a todos o a uno
  const sendCustomHoles = (ids, toId) => {
    const list = ids.map((id) => getHole(id)).filter(Boolean);
    if (list.length === 0) return;
    if (toId) sockets.get(toId)?.emit(S2C.CUSTOM_HOLES, { hoyos: list });
    else io.to(PLAYERS_ROOM).emit(S2C.CUSTOM_HOLES, { hoyos: list });
  };
  const game = createGame({
    session,
    lobby,
    log,
    timeScale,
    broadcast: () => broadcastAll(),
    holes,
    sendCustomHoles,
    sendTo: (id, type, data) => sockets.get(id)?.emit(type, data),
  });

  // `propios`: los hoyos propios completados (recorrido "Hoyos propios" de la sala; el cliente sabe así su par)
  const lobbyState = () => ({ ...lobby.publicState(), estado: game.state, direccion: joinUrl, otrasDirecciones: otherUrls, propios: holes.completed() });
  const broadcastLobby = () => io.emit(S2C.LOBBY, lobbyState());
  // Al cambiar la partida: primero la sala (con el estado nuevo) y luego la partida
  function broadcastAll() {
    broadcastLobby();
    io.to(PLAYERS_ROOM).emit(S2C.GAME, game.publicState());
  }
  const systemChat = (texto) => io.to(PLAYERS_ROOM).emit(S2C.CHAT, { id: null, nombre: null, color: null, texto, sistema: true });

  function onConnection(socket) {
    let playerId = null; // hasta que se una, es solo un visitante de la pantalla de entrada
    socket.emit(S2C.LOBBY, lobbyState());
    const answer = (ack) => (typeof ack === 'function' ? ack : () => {});
    const isHost = () => playerId && lobby.isHost(playerId);

    // Robustez (prompt 24): cada mensaje del cliente se atiende dentro de un try/catch. Si llega algo raro o algo
    // falla, se apunta en la consola (como mucho una línea cada 5 s por cliente) y el servidor sigue
    const address = String(socket.handshake.address ?? '?').replace(/^::ffff:/, '');
    let lastWarning = 0;
    let silenced = 0;
    const report = (event, error) => {
      const now = Date.now();
      if (now - lastWarning < WARN_EVERY_MS) return void silenced++;
      const who = playerId ? (lobby.get(playerId)?.nombre ?? playerId) : address;
      const extra = silenced ? ` (y ${silenced} aviso(s) más callados)` : '';
      log(`[aviso] El mensaje '${event}' de ${who} ha fallado: ${error?.message ?? error}${extra}`);
      if (devMode && error?.stack) log(error.stack);
      lastWarning = now;
      silenced = 0;
    };
    const on = (event, handler) =>
      socket.on(event, (...args) => {
        try {
          const result = handler(...args);
          if (result && typeof result.catch === 'function') result.catch((error) => report(event, error));
        } catch (error) {
          report(event, error);
        }
      });

    on(C2S.JOIN, (data, ack) => {
      const reply = answer(ack);
      if (playerId) return reply({ ok: false, error: 'ya', detail: 'Ya estás en la sala' });
      const result = lobby.join(data);
      if (!result.ok) return reply({ ok: false, error: result.error, detail: result.detail });
      const player = result.player;
      playerId = player.id;
      sockets.set(player.id, socket);
      socket.join(PLAYERS_ROOM);
      reply({ ok: true, you: player.id, nombre: player.nombre, color: player.color, resumed: result.resumed });
      log(`${player.nombre} ${result.resumed ? 'ha vuelto' : 'se ha unido'} (${socket.handshake.address}).`);
      systemChat(result.resumed ? `${player.nombre} ha vuelto` : `${player.nombre} se ha unido`);
      broadcastLobby();
      socket.emit(S2C.GAME, game.publicState()); // el estado completo de la partida
      game.onJoin(player, result.resumed); // si hay partida: espectador, o vuelve a su bola
    });

    on(C2S.SETTINGS, (changes, ack) => {
      const reply = answer(ack);
      if (!playerId) return reply({ ok: false, error: 'No estás en la sala' });
      if (game.state !== 'sala') return reply({ ok: false, error: 'Los ajustes se cambian en la sala' });
      const result = lobby.setSettings(playerId, changes);
      reply(result);
      if (result.ok) broadcastLobby();
    });

    // --- Órdenes del anfitrión ---
    on(C2S.START, () => {
      if (isHost() && game.state === 'sala' && !game.startCourse()) systemChat('Ese recorrido aún no está disponible');
    });
    on(C2S.NEXT, () => isHost() && game.state === 'resultados' && game.next());
    on(C2S.END_HOLE, () => isHost() && game.endHoleByHost());
    on(C2S.PLAY_AGAIN, () => isHost() && game.state === 'final' && game.startCourse());
    on(C2S.BACK_TO_LOBBY, () => isHost() && game.state !== 'sala' && game.backToLobby());

    on(C2S.READY, () => playerId && game.markReady(playerId));

    // Prompt 25: cosméticos de la bola (solo visual). Se cambian en la sala, no durante un hoyo
    on(C2S.COSMETICS, (data, ack) => {
      const reply = answer(ack);
      if (!playerId) return reply({ ok: false, error: 'No estás en la sala' });
      if (game.state !== 'sala') return reply({ ok: false, error: 'Los cosméticos se cambian en la sala' });
      const result = lobby.setCosmetics(playerId, data);
      reply(result);
      if (result.ok) broadcastLobby();
    });

    on(C2S.CHAT, (data, ack) => {
      const reply = answer(ack);
      if (!playerId) return reply({ ok: false, error: 'No estás en la sala' });
      // Sin caracteres de control y como mucho CHAT_MAX caracteres (Array.from: no parte emojis)
      const raw = typeof data?.texto === 'string' ? data.texto : '';
      const texto = Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).slice(0, CHAT_MAX).join('');
      if (!texto) return reply({ ok: false, error: 'Mensaje vacío' });
      if (!lobby.allowChat(playerId)) return reply({ ok: false, error: 'Espera un poco antes de enviar otro mensaje' });
      const player = lobby.get(playerId);
      io.to(PLAYERS_ROOM).emit(S2C.CHAT, { id: player.id, nombre: player.nombre, color: player.color, texto, sistema: false });
      reply({ ok: true });
    });

    // --- Editor de hoyos (prompt 26a): solo el anfitrión, y con la sala en 'editor' o 'prueba' ---
    let editorTokens = EDITOR_BURST;
    let editorTime = Date.now();
    const editorAllowed = () => {
      if (editorFast) return true; // solo pruebas (--editor-rapido): sin límite, para mandar mucha basura
      const t = Date.now();
      editorTokens = Math.min(EDITOR_BURST, editorTokens + ((t - editorTime) / 1000) * EDITOR_PER_SECOND);
      editorTime = t;
      if (editorTokens < 1) return false;
      editorTokens -= 1;
      return true;
    };
    // Ejecuta `work` (con la respuesta ya preparada) si es el anfitrión, con el editor abierto y sin pasarse de ritmo
    const editorCommand = (event, work, { states = ['editor', 'prueba'] } = {}) =>
      on(event, (data, ack) => {
        const reply = answer(ack);
        if (!playerId) return reply({ ok: false, errores: ['No estás en la sala'] });
        if (!isHost()) return reply({ ok: false, errores: ['Solo el anfitrión puede usar el editor'] });
        if (!states.includes(game.state)) return reply({ ok: false, errores: ['El editor no está abierto'] });
        if (!editorAllowed()) return reply({ ok: false, errores: ['Más despacio: espera un momento'] });
        reply(work(data) ?? { ok: false, errores: ['No se ha podido'] });
      });
    editorCommand(C2S.EDITOR_OPEN, () => {
      if (!game.openEditor(playerId)) return { ok: false, errores: ['El editor solo se abre desde la sala'] };
      log(`${lobby.get(playerId).nombre} ha abierto el editor de hoyos.`);
      systemChat('El anfitrión está en el editor de hoyos');
      return { ok: true };
    }, { states: ['sala'] });
    editorCommand(C2S.EDITOR_CLOSE, () => (game.closeEditor() ? { ok: true } : { ok: false, errores: ['El editor no está abierto'] }));
    editorCommand(C2S.EDITOR_BACK, () => (game.backToEditor() ? { ok: true } : { ok: false, errores: ['No estás probando un hoyo'] }), { states: ['prueba'] });
    editorCommand(C2S.EDITOR_TEST, (data) => {
      const prepared = holes.prepareTest(data?.hoyo);
      if (!prepared.ok) return prepared;
      return game.startTest(prepared.hole) ? { ok: true, avisos: [] } : { ok: false, errores: ['No se puede probar ahora'] };
    });
    editorCommand(C2S.HOLES_LIST, () => ({ ok: true, hoyos: holes.list() }));
    editorCommand(C2S.HOLE_LOAD, (data) => {
      const hoyo = holes.get(data?.id);
      return hoyo ? { ok: true, hoyo } : { ok: false, errores: ['Ese hoyo no existe'] };
    });
    // Cada cambio de los guardados avisa a todos (el recorrido "Hoyos propios" cambia)
    const changed = (result) => {
      if (result.ok) broadcastLobby();
      return result;
    };
    editorCommand(C2S.HOLE_SAVE, (data) => changed(holes.save(data?.hoyo)), { states: ['editor'] });
    editorCommand(C2S.HOLE_DUPLICATE, (data) => changed(holes.duplicate(data?.id)), { states: ['editor'] });
    editorCommand(C2S.HOLE_RENAME, (data) => changed(holes.rename(data?.id, data?.nombre)), { states: ['editor'] });
    editorCommand(C2S.HOLE_DELETE, (data) => changed(holes.remove(data?.id)), { states: ['editor'] });
    editorCommand(C2S.HOLE_IMPORT, (data) => changed(holes.importHole(data?.texto)), { states: ['editor'] });

    // --- Juego (solo jugadores, y solo mientras se puede jugar) ---
    const playing = () => playerId && game.canPlay();
    on(C2S.SHOT, (data) => playing() && session.shot(playerId, data));
    on(C2S.RESET, () => playing() && session.reset(playerId));

    // Reloj compartido: el cliente pregunta (y cuenta su último ping) y el servidor contesta con su hora
    on(C2S.PING, (data, reply) => {
      if (playerId) lobby.setPing(playerId, data?.rtt);
      if (typeof reply === 'function') reply(performance.now());
    });

    // Herramientas de depuración: solo en desarrollo
    if (devMode) {
      on(C2S.DEBUG_PLACE, (position) => playing() && session.debug.place(playerId, position));
      on(C2S.DEBUG_DROP, (position) => playing() && session.debug.drop(playerId, position));
      on(C2S.DEBUG_PHYSICS, (data) => playerId && session.debug.physics(data));
      on(C2S.DEBUG_RULES, (data) => playerId && session.debug.rules(data));
      // Prompt 20b: presets de rebote y su tabla de medidas (en un hilo aparte: no para el juego)
      on(C2S.DEBUG_BOUNCE_PRESET, (data) => {
        if (playerId && session.debug.bouncePreset(data?.preset)) log(`Preset de rebote "${data.preset}" (lo ha pedido ${lobby.get(playerId).nombre}).`);
      });
      on(C2S.DEBUG_BOUNCE_TABLE, async (_data, reply) => {
        if (!playerId || typeof reply !== 'function') return;
        const params = session.debug.params();
        if (!params) return reply({ ok: false, error: 'No hay ningún hoyo en juego' });
        try {
          reply({ ok: true, ...(await runBounceTable(params)) });
        } catch (error) {
          reply({ ok: false, error: String(error?.message ?? error) });
        }
      });
      on(C2S.DEBUG_LOAD_HOLE, (data) => {
        if (!playerId || !getHole(data?.holeId)) return;
        log(`Juego libre: "${data.holeId}" (lo ha pedido ${lobby.get(playerId).nombre}).`);
        game.startFree(data.holeId);
      });
      on(C2S.DEBUG_SKIP_HOLE, () => playerId && game.debug.skipHole());
      on(C2S.DEBUG_SET_TIME, (data) => playerId && game.debug.setTime(data?.segundos));
      on(C2S.DEBUG_END_GAME, () => playerId && game.debug.endGame());
    }

    on('disconnect', () => {
      if (!playerId) return;
      const player = lobby.get(playerId);
      if (sockets.get(playerId) === socket) sockets.delete(playerId);
      lobby.disconnect(playerId);
      log(`${player?.nombre ?? playerId} se ha desconectado (tiene ${Math.round(reconnectMs / 1000)} s para volver).`);
      broadcastLobby();
    });
  }

  // Quien supera el tiempo de reconexión se va de verdad (y se lleva su bola y su fila del marcador)
  const expireTimer = setInterval(() => {
    const { removed, newHost } = lobby.expire();
    if (removed.length === 0) return;
    for (const player of removed) {
      game.onLeave(player.id);
      systemChat(`${player.nombre} se ha ido`);
      log(`${player.nombre} se ha ido.`);
    }
    if (newHost) systemChat(`${newHost.nombre} es el nuevo anfitrión`);
    broadcastLobby();
  }, EXPIRE_EVERY_MS);
  const lobbyTimer = setInterval(broadcastLobby, LOBBY_EVERY_MS);

  return {
    onConnection,
    close() {
      clearInterval(expireTimer);
      clearInterval(lobbyTimer);
      game.close();
      session.close();
    },
  };
}
