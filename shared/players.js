// Jugadores: límites, colores y nombres. Lo usan el servidor (valida) y el cliente (pantalla de
// entrada), así los dos aplican exactamente las mismas reglas.

export const MAX_PLAYERS = 8;
export const NAME_MIN = 2;
export const NAME_MAX = 16;

// Si alguien se desconecta y vuelve con su llave antes de este tiempo, recupera su jugador
export const RECONNECT_MS = 2 * 60 * 1000;

// Chat: largo máximo y límite de mensajes ("cubo de fichas": se pueden mandar CHAT_BURST seguidos
// y luego se recupera una ficha cada 1 / CHAT_PER_SECOND segundos)
export const CHAT_MAX = 120;
export const CHAT_BURST = 3;
export const CHAT_PER_SECOND = 2;

// Cambios de cosméticos (prompt 25): mismo "cubo de fichas" que el chat
export const COSMETICS_BURST = 4;
export const COSMETICS_PER_SECOND = 2;

// Paleta de colores de las bolas: 8 bien distintos entre sí
export const PLAYER_COLORS = [
  { id: 'rojo', nombre: 'Rojo', hex: 0xff4d4d },
  { id: 'naranja', nombre: 'Naranja', hex: 0xff9a1f },
  { id: 'amarillo', nombre: 'Amarillo', hex: 0xffd93d },
  { id: 'verde', nombre: 'Verde', hex: 0x4cd964 },
  { id: 'cian', nombre: 'Cian', hex: 0x3fd6e0 },
  { id: 'azul', nombre: 'Azul', hex: 0x4a6cff },
  { id: 'morado', nombre: 'Morado', hex: 0xa66cff },
  { id: 'rosa', nombre: 'Rosa', hex: 0xff6bc8 },
];

export const colorById = (id) => PLAYER_COLORS.find((c) => c.id === id) ?? null;

// Nombre limpio: sin caracteres de control y sin espacios al principio ni al final.
// Los espacios repetidos por dentro se dejan en uno.
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidName(name) {
  return name.length >= NAME_MIN && name.length <= NAME_MAX;
}
