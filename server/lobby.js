// Sala: quién está, quién es el anfitrión y los ajustes. (El estado de la partida lo lleva
// game.js.)
//
// Aquí solo hay lógica: no sabe nada de sockets (eso es room.js). El reloj se pasa como "now",
// así las pruebas pueden acortar el tiempo de reconexión.
//
// Cada jugador tiene:
//   id      público y estable ('p1', 'p2'…): es también el id de su bola
//   llave   secreta (la genera cada pestaña y la guarda en sessionStorage). Sirve para recuperar
//           el jugador al reconectarse. NUNCA se envía a los demás
//   nombre, color, conectado, ping, desconectadoEn, orden (para saber quién es el más antiguo)
//   cosmeticos (prompt 25) { dibujo, gorro, estela }: solo visual; se conservan al reconectar

import { MAX_PLAYERS, RECONNECT_MS, CHAT_BURST, CHAT_PER_SECOND, COSMETICS_BURST, COSMETICS_PER_SECOND, cleanName, isValidName, colorById } from '../shared/players.js';
import { defaultCosmetics, validateCosmetics, missingAward, AWARD_NAMES } from '../shared/cosmetics.js';
import { defaultLobbySettings, validateLobbySettings } from '../shared/lobbySettings.js';

export function createLobby({ reconnectMs = RECONNECT_MS, now = () => Date.now() } = {}) {
  const players = new Map(); // id → jugador
  const settings = defaultLobbySettings();
  let hostId = null;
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
  function join(data) {
    // Prompt 24: cualquier cosa que no sea un objeto (null, un número…) cuenta como vacío
    const { llave, nombre, color, cosmeticos, desbloqueados } = data && typeof data === 'object' ? data : {};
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
    // Prompt 25: los cosméticos con los que entra (si no manda ninguno, los de siempre)
    const look = cosmeticos === undefined ? { ok: true, cosmeticos: defaultCosmetics() } : checkCosmetics(cosmeticos, desbloqueados);
    if (!look.ok) return { ok: false, error: 'cosmeticos', detail: look.error };

    const player = {
      id: `p${nextNumber++}`,
      llave,
      nombre: freeName(name),
      color,
      cosmeticos: look.cosmeticos,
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
    return { removed, newHost };
  }

  function setSettings(id, changes) {
    if (id !== hostId) return { ok: false, error: 'Solo el anfitrión puede cambiar los ajustes' };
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

  // Prompt 25: valida lo que lleva puesto (ids que existen) y que los premios estén desbloqueados según lo que
  // dice el cliente (sin más comprobación). Devuelve { ok, cosmeticos } o { ok: false, error }
  function checkCosmetics(data, unlocked) {
    const result = validateCosmetics(data);
    if (!result.ok) return result;
    const missing = missingAward(result.cosmeticos, unlocked);
    if (missing) return { ok: false, error: `Todavía no has ganado el premio "${AWARD_NAMES[missing]}"` };
    return result;
  }

  // Cambio de cosméticos (solo la sala lo permite: lo mira room.js). Mismo "cubo de fichas" que el chat
  function setCosmetics(id, data) {
    const player = players.get(id);
    if (!player) return { ok: false, error: 'No estás en la sala' };
    const t = now();
    player.cosTokens ??= COSMETICS_BURST;
    player.cosTime ??= t;
    player.cosTokens = Math.min(COSMETICS_BURST, player.cosTokens + ((t - player.cosTime) / 1000) * COSMETICS_PER_SECOND);
    player.cosTime = t;
    if (player.cosTokens < 1) return { ok: false, error: 'Vas muy rápido: espera un momento' };
    player.cosTokens -= 1;
    const result = checkCosmetics(data, typeof data === 'object' && data !== null ? data.desbloqueados : undefined);
    if (!result.ok) return result;
    // El color también se puede cambiar desde la sala (pestaña Color): tiene que existir y no tenerlo otro jugador
    const color = typeof data === 'object' && data !== null && Object.hasOwn(data, 'color') ? data.color : player.color;
    if (color !== player.color) {
      if (!colorById(color)) return { ok: false, error: 'Ese color no existe' };
      const owner = list().find((p) => p.color === color && p.id !== id);
      if (owner) return { ok: false, error: `Ese color ya lo tiene ${owner.nombre}` };
      player.color = color;
    }
    player.cosmeticos = result.cosmeticos;
    return { ok: true };
  }

  // Lo que ven todos (sin las llaves)
  function publicState() {
    return {
      anfitrion: hostId,
      ajustes: { ...settings },
      llena: players.size >= MAX_PLAYERS,
      jugadores: list().map((p) => ({
        id: p.id,
        nombre: p.nombre,
        color: p.color,
        cosmeticos: { ...p.cosmeticos },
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
    setCosmetics,
    publicState,
    get: (id) => players.get(id) ?? null,
    list,
    connected: () => list().filter((p) => p.conectado),
    isHost: (id) => id === hostId,
    settings,
    setPing(id, rtt) {
      const player = players.get(id);
      if (player && Number.isFinite(rtt) && rtt >= 0 && rtt < 10000) player.ping = rtt;
    },
  };
}
