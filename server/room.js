// La sala con su partida: une los sockets (Socket.IO) con la lógica de la sala (lobby.js) y el hoyo
// en juego (session.js).
//
// - Al conectarse, cualquier socket recibe el estado de la sala (la pantalla de entrada lo usa
//   para mostrar los colores ocupados y si la sala está llena).
// - Con 'unirse' pasa a ser un jugador: entra en el grupo "jugadores" de Socket.IO, que es el
//   que recibe el chat, las instantáneas y los eventos del hoyo.
// - El anfitrión cambia los ajustes, pulsa "Empezar" (todos juegan el primer hoyo del recorrido)
//   y puede devolver a todos a la sala.
// - Si un jugador se desconecta, su sitio (y su bola, con sus golpes) se guarda durante el tiempo
//   de reconexión; si vuelve con su llave, lo recupera todo.

import { performance } from 'node:perf_hooks';
import { C2S, S2C } from '../shared/protocol.js';
import { CHAT_MAX } from '../shared/players.js';
import { getCourse } from '../shared/courses/index.js';
import { getHole } from '../shared/holes/index.js';
import { createLobby } from './lobby.js';
import { createSession } from './session.js';

const PLAYERS_ROOM = 'jugadores';
const EXPIRE_EVERY_MS = 250; // cada cuánto se mira si alguien ha superado el tiempo de reconexión
const LOBBY_EVERY_MS = 2000; // la sala se reenvía cada 2 s (para los pings)

// joinUrl: dirección que se enseña en la sala para que los amigos se unan
export function createRoom({ RAPIER, io, devMode, log = console.log, reconnectMs, joinUrl }) {
  const lobby = createLobby({ reconnectMs });
  const sockets = new Map(); // id del jugador → su socket (solo si está conectado)
  const session = createSession({
    RAPIER,
    devMode,
    log,
    emit: (type, data) => io.to(PLAYERS_ROOM).emit(type, data),
    emitVolatile: (type, data) => io.to(PLAYERS_ROOM).volatile.emit(type, data),
    sendTo: (id, type, data) => sockets.get(id)?.emit(type, data),
  });

  const lobbyState = () => ({ ...lobby.publicState(), direccion: joinUrl });
  const broadcastLobby = () => io.emit(S2C.LOBBY, lobbyState());
  const systemChat = (texto) => io.to(PLAYERS_ROOM).emit(S2C.CHAT, { id: null, nombre: null, color: null, texto, sistema: true });
  const gameConfig = () => ({ maxStrokes: lobby.settings.maxStrokes, resetPenalty: lobby.settings.resetPenalty });

  // Todos los conectados pasan a jugar ese hoyo
  function startHole(holeId) {
    const ids = lobby.connected().map((p) => p.id);
    session.start(holeId, ids, gameConfig());
    lobby.state = 'jugando';
    broadcastLobby();
    for (const id of ids) session.sendWelcome(id);
  }

  function backToLobby() {
    session.stop();
    lobby.state = 'sala';
    broadcastLobby();
  }

  function onConnection(socket) {
    let playerId = null; // hasta que se una, es solo un visitante de la pantalla de entrada
    socket.emit(S2C.LOBBY, lobbyState());
    const answer = (ack) => (typeof ack === 'function' ? ack : () => {});

    socket.on(C2S.JOIN, (data, ack) => {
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
      // Partida empezada: entra a jugar el hoyo actual (si volvía, recupera su bola y sus golpes)
      if (lobby.state === 'jugando' && session.active) {
        session.addPlayer(player.id);
        session.sendWelcome(player.id);
      }
    });

    socket.on(C2S.SETTINGS, (changes, ack) => {
      const reply = answer(ack);
      if (!playerId) return reply({ ok: false, error: 'No estás en la sala' });
      const result = lobby.setSettings(playerId, changes);
      reply(result);
      if (result.ok) broadcastLobby();
    });

    socket.on(C2S.START, () => {
      if (!playerId || !lobby.isHost(playerId) || lobby.state !== 'sala') return;
      startHole(getCourse(lobby.settings.course).hoyos[0]);
    });

    socket.on(C2S.BACK_TO_LOBBY, () => {
      if (playerId && lobby.isHost(playerId) && lobby.state === 'jugando') backToLobby();
    });

    socket.on(C2S.CHAT, (data, ack) => {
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

    // --- Juego (solo jugadores, con la partida empezada) ---
    const playing = () => playerId && lobby.state === 'jugando';
    socket.on(C2S.SHOT, (data) => playing() && session.shot(playerId, data));
    socket.on(C2S.RESET, () => playing() && session.reset(playerId));
    socket.on(C2S.REPLAY_HOLE, () => playing() && session.replay(playerId));

    // Reloj compartido: el cliente pregunta (y cuenta su último ping) y el servidor contesta con su hora
    socket.on(C2S.PING, (data, reply) => {
      if (playerId) lobby.setPing(playerId, data?.rtt);
      if (typeof reply === 'function') reply(performance.now());
    });

    // Herramientas de depuración: solo en desarrollo
    if (devMode) {
      socket.on(C2S.DEBUG_PLACE, (position) => playing() && session.debug.place(playerId, position));
      socket.on(C2S.DEBUG_DROP, (position) => playing() && session.debug.drop(playerId, position));
      socket.on(C2S.DEBUG_PHYSICS, (data) => playerId && session.debug.physics(data));
      socket.on(C2S.DEBUG_RULES, (data) => playerId && session.debug.rules(data));
      socket.on(C2S.DEBUG_LOAD_HOLE, (data) => {
        if (!playerId || !getHole(data?.holeId)) return;
        log(`Cambio de hoyo: "${data.holeId}" (lo ha pedido ${lobby.get(playerId).nombre}).`);
        startHole(data.holeId);
      });
    }

    socket.on('disconnect', () => {
      if (!playerId) return;
      const player = lobby.get(playerId);
      if (sockets.get(playerId) === socket) sockets.delete(playerId);
      lobby.disconnect(playerId);
      log(`${player?.nombre ?? playerId} se ha desconectado (tiene ${Math.round(reconnectMs / 1000)} s para volver).`);
      broadcastLobby();
    });
  }

  // Quien supera el tiempo de reconexión se va de verdad (y se lleva su bola)
  const expireTimer = setInterval(() => {
    const { removed, newHost } = lobby.expire();
    if (removed.length === 0) return;
    for (const player of removed) {
      session.removePlayer(player.id);
      systemChat(`${player.nombre} se ha ido`);
      log(`${player.nombre} se ha ido.`);
    }
    if (newHost) systemChat(`${newHost.nombre} es el nuevo anfitrión`);
    if (lobby.state === 'sala' && session.active) session.stop(); // la sala se ha quedado vacía
    broadcastLobby();
  }, EXPIRE_EVERY_MS);
  const lobbyTimer = setInterval(broadcastLobby, LOBBY_EVERY_MS);

  return {
    onConnection,
    close() {
      clearInterval(expireTimer);
      clearInterval(lobbyTimer);
      session.close();
    },
  };
}
