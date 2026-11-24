// Los campos que se pueden cambiar en el panel de propiedades del editor (prompt 26a). Módulo PURO.
//
// Cada campo: { name, label, type: 'number' | 'select' | 'bool' | 'sides' | 'text' | 'vector', min?, max?, step?, options?: [{ value, label }], keys? }
// - Las piezas: los campos comunes (material, paredes, soportes…) y los de su tipo (la tabla `PIECE_EXTRA`, mantenida a mano
//   porque cada tipo de pieza lee los suyos dentro de su `build`).
// - Los obstáculos: salen del esquema `params` de cada tipo (los mismos que usa resolveParams para validar).
// - La decoración: una tabla.

import { SURFACES } from '../../shared/constants.js';
import { WALL_STYLES } from '../../shared/course/wallStyles.js';
import { FLOOR_LOOKS } from '../../shared/course/buildCourse.js';
import { OBSTACLE_TYPES } from '../../shared/obstacles/index.js';

const opt = (value, label = value) => ({ value, label });
const MATERIAL_NAMES = {
  cesped: 'Césped',
  madera: 'Madera',
  piedra: 'Piedra',
  hielo: 'Hielo',
  nieve: 'Nieve',
  goma: 'Goma',
  arena: 'Arena',
  alfombra: 'Alfombra',
};
const MATERIALS = Object.keys(SURFACES)
  .filter((name) => !['copa', 'agua', 'tubo'].includes(name))
  .map((name) => opt(name, MATERIAL_NAMES[name] ?? name));
const LOOK_NAMES = { cesped: 'Césped', losas: 'Losas', adoquines: 'Adoquines', tablones: 'Tablones', alfombra: 'Alfombra', tierra: 'Tierra' };
const WALL_NAMES = { madera: 'Madera', piedra: 'Piedra', almena: 'Almenas' };
const AUTO = opt('', 'Automático');

export const SIDE_LABELS = { N: 'Norte', E: 'Este', S: 'Sur', O: 'Oeste' };

// Campos que tiene cualquier pieza (aparte del giro y el nivel, que tienen sus propios controles)
export const PIECE_COMMON = [
  { name: 'material', label: 'Suelo', type: 'select', options: [AUTO, ...MATERIALS] },
  { name: 'aspecto', label: 'Aspecto del suelo', type: 'select', options: [AUTO, ...FLOOR_LOOKS.map((v) => opt(v, LOOK_NAMES[v]))] },
  { name: 'estiloPared', label: 'Estilo de pared', type: 'select', options: [AUTO, ...WALL_STYLES.map((v) => opt(v, WALL_NAMES[v]))] },
  { name: 'materialPared', label: 'Material de pared', type: 'select', options: [AUTO, ...MATERIALS] },
  { name: 'soportes', label: 'Soportes', type: 'select', options: [AUTO, opt('roca', 'Roca'), opt('madera', 'Madera'), opt('muralla', 'Muralla'), opt('ninguno', 'Ninguno')] },
  { name: 'abierto', label: 'Lados sin pared', type: 'sides' },
  { name: 'pared', label: 'Pared aunque no encaje', type: 'sides' },
];

// Lo propio de cada tipo de pieza
const PIECE_EXTRA = {
  'rampa-salto': [{ name: 'inclinacion', label: 'Inclinación', type: 'select', options: [opt('suave', 'Suave (20°)'), opt('media', 'Media (30°)'), opt('fuerte', 'Fuerte (40°)')], default: 'media' }],
  joroba: [{ name: 'altura', label: 'Altura (m)', type: 'number', min: 0.03, max: 0.4, step: 0.01, default: 0.12 }],
  'curva-peraltada': [{ name: 'peralte', label: 'Peralte (m)', type: 'number', min: 0, max: 0.8, step: 0.05, default: 0.35 }],
  pasarela: [{ name: 'ancho', label: 'Ancho (de la casilla)', type: 'number', min: 0.1, max: 1, step: 0.05, default: 0.5 }],
  'medio-tubo': [{ name: 'sube', label: 'Altura', type: 'select', options: [opt('', 'Llano'), opt('1', 'Sube 1 nivel'), opt('2', 'Sube 2 niveles')], default: '' }],
  tubo: [{ name: 'sube', label: 'Altura', type: 'select', options: [opt('', 'Llano'), opt('1', 'Sube 1 nivel'), opt('2', 'Sube 2 niveles')], default: '' }],
  puente: [
    { name: 'ancho', label: 'Ancho (de la casilla)', type: 'number', min: 0.3, max: 1, step: 0.05, default: 0.8 },
    { name: 'baranda', label: 'Baranda', type: 'select', options: [AUTO, opt('cuerda', 'Cuerda'), opt('cadena', 'Cadena'), opt('baja', 'Baja'), opt('ninguna', 'Ninguna')] },
    { name: 'fondo', label: 'Debajo', type: 'select', options: [opt('vacio', 'Vacío'), opt('agua', 'Agua (un arroyo)')], default: 'vacio' },
  ],
  hueco: [
    { name: 'fondo', label: 'Fondo', type: 'select', options: [opt('vacio', 'Vacío'), opt('agua', 'Agua')], default: 'vacio' },
    { name: 'profundidad', label: 'Profundidad (m)', type: 'number', min: 0.1, max: 2, step: 0.1, default: 0.3 },
  ],
  sendero: [
    { name: 'ancho', label: 'Ancho (de la casilla)', type: 'number', min: 0.15, max: 0.9, step: 0.05, default: 0.5 },
    { name: 'forma', label: 'Forma', type: 'select', options: [opt('recto', 'Recto'), opt('curva', 'Curva')], default: 'recto' },
  ],
};

export function pieceFields(tipo) {
  return { extra: PIECE_EXTRA[tipo] ?? [], common: PIECE_COMMON };
}

// El valor del campo `sube` se guarda como true (1 nivel) o 2; en el panel se elige con un texto
export const riseToSelect = (value) => (value === 2 ? '2' : value ? '1' : '');
export const selectToRise = (text) => (text === '2' ? 2 : text === '1' ? true : undefined);

// --- Obstáculos: del esquema de cada tipo ---

const OBSTACLE_LABELS = {
  velocidad: 'Velocidad',
  aspas: 'Aspas',
  sentido: 'Sentido',
  aspecto: 'Aspecto',
  largo: 'Largo (m)',
  ancho: 'Ancho (m)',
  destino: 'Destino',
  duracion: 'Duración (s)',
  pausa: 'Pausa (s)',
  barandas: 'Barandas',
  material: 'Material',
  cadenas: 'Cadenas',
  amplitud: 'Amplitud (°)',
  periodo: 'Periodo (s)',
  cabeza: 'Cabeza',
  tiempoAbierta: 'Abierta (s)',
  tiempoCerrada: 'Cerrada (s)',
  enfriamiento: 'Espera (s)',
  radio: 'Radio (m)',
  altura: 'Altura (m)',
  rebote: 'Rebote',
  impulsoMinimo: 'Impulso mínimo',
  angulo: 'Ángulo (°)',
  fuerza: 'Fuerza',
  direccion: 'Dirección',
  velocidadCinta: 'Velocidad de la cinta',
  arrastre: 'Arrastre',
  alcance: 'Alcance (m)',
  encendido: 'Encendido (s)',
  apagado: 'Apagado (s)',
  velocidadSalida: 'Velocidad de salida',
  inclinacion: 'Inclinación (°)',
  espera: 'Espera (s)',
  boca: 'Boca (m)',
  tiempoAbajo: 'Abajo (s)',
  tiempoArriba: 'Arriba (s)',
  abierta: 'Abierta (s)',
  fondo: 'Fondo (m)',
  alto: 'Alto (m)',
  cangilones: 'Cangilones',
  desfase: 'Desfase (s)',
  nombre: 'Nombre',
};
const label = (name) => OBSTACLE_LABELS[name] ?? name;

export function obstacleFields(tipo) {
  const type = Object.hasOwn(OBSTACLE_TYPES, tipo) ? OBSTACLE_TYPES[tipo] : null;
  if (!type) return [];
  const fields = [];
  for (const [name, spec] of Object.entries(type.params)) {
    if (spec.string) fields.push({ name, label: label(name), type: 'text', default: spec.default });
    else if (spec.options) fields.push({ name, label: label(name), type: 'select', options: spec.options.map((v) => opt(typeof v === 'number' ? String(v) : v, String(v))), numeric: spec.options.some((v) => typeof v === 'number'), default: spec.default });
    else if (spec.sides) fields.push({ name, label: label(name), type: 'sides', default: spec.default });
    else if (spec.vector) fields.push({ name, label: label(name), type: 'vector', keys: Object.keys(spec.default), default: spec.default });
    else {
      const range = (spec.max ?? 10) - (spec.min ?? 0);
      const step = spec.integer ? 1 : range > 50 ? 1 : range > 5 ? 0.1 : 0.01;
      fields.push({ name, label: label(name), type: 'number', min: spec.min, max: spec.max, step, integer: Boolean(spec.integer), default: spec.default });
    }
  }
  fields.push({ name: 'desfase', label: label('desfase'), type: 'number', min: -1000, max: 1000, step: 0.1, default: 0 });
  return fields;
}

// --- Decoración ---

const DECOR_FIELDS = {
  estandarte: [{ name: 'color', label: 'Color (0-5)', type: 'number', min: 0, max: 5, step: 1 }],
  cadena: [{ name: 'alto', label: 'Alto (m)', type: 'number', min: 0.5, max: 10, step: 0.5 }],
  luz: [{ name: 'alto', label: 'Alto (m)', type: 'number', min: 1, max: 10, step: 0.5 }],
  vaca: [{ name: 'color', label: 'Color (0 blanca, 1 marrón, 2 negra)', type: 'number', min: 0, max: 2, step: 1 }],
  oveja: [],
  valla: [{ name: 'largo', label: 'Largo (m)', type: 'number', min: 2, max: 40, step: 2 }],
  campo: [
    { name: 'ancho', label: 'Ancho (m)', type: 'number', min: 1, max: 40, step: 1 },
    { name: 'largo', label: 'Largo (m)', type: 'number', min: 1, max: 40, step: 1 },
  ],
  camino: [{ name: 'ancho', label: 'Ancho (m)', type: 'number', min: 0.5, max: 5, step: 0.5 }],
  cascada: [
    { name: 'ancho', label: 'Ancho (m)', type: 'number', min: 0.5, max: 10, step: 0.5 },
    { name: 'alto', label: 'Alto (m)', type: 'number', min: 1, max: 20, step: 0.5 },
  ],
  granero: [
    { name: 'x0', label: 'Casilla x desde', type: 'number', min: -100, max: 100, step: 1 },
    { name: 'x1', label: 'Casilla x hasta', type: 'number', min: -100, max: 100, step: 1 },
    { name: 'z0', label: 'Casilla z desde', type: 'number', min: -100, max: 100, step: 1 },
    { name: 'z1', label: 'Casilla z hasta', type: 'number', min: -100, max: 100, step: 1 },
    { name: 'margen', label: 'Margen (m)', type: 'number', min: 0, max: 3, step: 0.5 },
  ],
};
const SCALABLE = ['torre', 'estandarte', 'antorcha', 'molino', 'oveja', 'vaca', 'roca', 'helecho', 'nenufar', 'tronco', 'tienda', 'puesto', 'banderin', 'escudo', 'lanza', 'gradas', 'barril', 'reja'];

export function decorFields(tipo) {
  const own = DECOR_FIELDS[tipo] ?? [];
  const scale = SCALABLE.includes(tipo) ? [{ name: 'escala', label: 'Tamaño', type: 'number', min: 0.2, max: 4, step: 0.1 }] : [];
  return [...own, ...scale];
}
