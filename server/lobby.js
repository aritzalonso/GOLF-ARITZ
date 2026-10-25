// Sala: quién está, quién es el anfitrión, los ajustes y el estado ('sala' o 'jugando').
//
// Aquí solo hay lógica: no sabe nada de sockets (eso es room.js). El reloj se pasa como "now",
// así las pruebas pueden acortar el tiempo de reconexión.
//
// Cada jugador tiene:
//   id      público y estable ('p1', 'p2'…): es también el id de su bola
//   llave   secreta (la genera cada pestaña y la guarda en sessionStorage). Sirve para recuperar
//           el jugador al reconectarse. NUNCA se envía a los demás
//   nombre, color, conectado, ping, desconectadoEn, orden (para saber quién es el más antiguo)

import { MAX_PLAYERS, RECONNECT_MS, CHAT_BURST, CHAT_PER_SECOND, cleanName, isValidName, colorById } from '../shared/players.js';
import { defaultLobbySettings, validateLobbySettings } from '../shared/lobbySettings.js';

export function createLobby({ reconnectMs = RECONNECT_MS, now = () => Date.now() } = {}) {
  const players = new Map(); // id → jugador
  const settings = defaultLobbySettings();
  let hostId = null;
  let state = 'sala';
  let nextNumber = 1;
  let nextOrder = 1;

  const list = () => [...players.values()].sort((a, b) => a.orden - b.orden);
  const findByKey = (key) => list().find((p) => p.llave === key) ?? null;

  // Nombre libre: si ya existe (sin distinguir mayúsculas), "Nombre (2)", "Nombre (3)"…
  function freeName(name, exceptId) {
    const taken = new Set(list().filter((p) => p.id !== exceptId).map((p) => p.nombre.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let n = 2; ; n++) {
      const candidate = `${name} (${n})`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  // Devuelve { ok: true, player, resumed } o { ok: false, error, detail }
  function join({ llave, nombre, color } = {}) {
    if (typeof llave !== 'string' || llave.length < 8 || llave.length > 64) return { ok: false, error: 'llave', detail: 'Llave no válida' };

    // ¿Vuelve alguien que se había desconectado?
    const existing = findByKey(llave);
    if (existing) {
      if (existing.conectado) return { ok: false, error: 'llave', detail: 'Esa llave ya está en uso' };
      existing.conectado = true;
      existing.desconectadoEn = null;
      return { ok: true, player: existing, resumed: true };
    }

    if (players.size >= MAX_PLAYERS) return { ok: false, error: 'llena', detail: 'La sala está llena' };
    const name = cleanName(nombre);
    if (!isValidName(name)) return { ok: false, error: 'nombre', detail: 'El nombre tiene que tener entre 2 y 16 caracteres' };
    if (!colorById(color)) return { ok: false, error: 'color', detail: 'Ese color no existe' };
    const owner = list().find((p) => p.color === color);
    if (owner) return { ok: false, error: 'color', detail: `Ese color ya lo tiene ${owner.nombre}` };

    const player = {
      id: `p${nextNumber++}`,
      llave,
      nombre: freeName(name),
      color,
      conectado: true,
      ping: null,
      desconectadoEn: null,
      orden: nextOrder++,
    };
    players.set(player.id, player);
    if (!hostId) hostId = player.id;
    return { ok: true, player, resumed: false };
  }

  function disconnect(id) {
    const player = players.get(id);
    if (!player) return;
    player.conectado = false;
    player.desconectadoEn = now();
    player.ping = null;
  }

  // Quita a los que llevan desconectados más que el tiempo de reconexión.
  // Devuelve { removed: [jugadores], newHost: jugador | null }
  function expire() {
    const removed = [];
    for (const player of list()) {
      if (!player.conectado && now() - player.desconectadoEn >= reconnectMs) {
        players.delete(player.id);
        removed.push(player);
      }
    }
    let newHost = null;
    if (removed.some((p) => p.id === hostId)) {
      // El nuevo anfitrión: el jugador conectado más antiguo (si no hay, el más antiguo que quede)
      const next = list().find((p) => p.conectado) ?? list()[0] ?? null;
      hostId = next?.id ?? null;
      newHost = next;
    }
    if (players.size === 0) state = 'sala'; // sala vacía: se empieza de cero
    return { removed, newHost };
  }

  function setSettings(id, changes) {
    if (id !== hostId) return { ok: false, error: 'Solo el anfitrión puede cambiar los ajustes' };
    if (state !== 'sala') return { ok: false, error: 'Los ajustes se cambian en la sala' };
    const result = validateLobbySettings(changes);
    if (!result.ok) return result;
    Object.assign(settings, result.settings);
    return { ok: true };
  }

  // Chat: cada jugador tiene un "cubo" de CHAT_BURST fichas que se rellena a CHAT_PER_SECOND por
  // segundo; cada mensaje gasta una. Sin fichas, el mensaje se rechaza
  function allowChat(id) {
    const player = players.get(id);
    if (!player) return false;
    const t = now();
    player.chatTokens ??= CHAT_BURST;
    player.chatTime ??= t;
    player.chatTokens = Math.min(CHAT_BURST, player.chatTokens + ((t - player.chatTime) / 1000) * CHAT_PER_SECOND);
    player.chatTime = t;
    if (player.chatTokens < 1) return false;
    player.chatTokens -= 1;
    return true;
  }

  // Lo que ven todos (sin las llaves)
  function publicState() {
    return {
      estado: state,
      anfitrion: hostId,
      ajustes: { ...settings },
      llena: players.size >= MAX_PLAYERS,
      jugadores: list().map((p) => ({
        id: p.id,
        nombre: p.nombre,
        color: p.color,
        conectado: p.conectado,
        ping: p.ping === null ? null : Math.round(p.ping),
        anfitrion: p.id === hostId,
      })),
    };
  }

  return {
    join,
    disconnect,
    expire,
    setSettings,
    allowChat,
    publicState,
    get: (id) => players.get(id) ?? null,
    list,
    connected: () => list().filter((p) => p.conectado),
    isHost: (id) => id === hostId,
    settings,
    get state() {
      return state;
    },
    set state(value) {
      state = value;
    },
    setPing(id, rtt) {
      const player = players.get(id);
      if (player && Number.isFinite(rtt) && rtt >= 0 && rtt < 10000) player.ping = rtt;
    },
  };
}
