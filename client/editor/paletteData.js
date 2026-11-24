// Qué se puede colocar en el editor (prompt 26a): TODAS las piezas, obstáculos y decoración del juego, agrupados.
// Módulo PURO (sin DOM ni Three.js; solo los registros compartidos): `npm run test:editor` comprueba que no falta ninguno.
//
// Un elemento de la paleta: { kind: 'piezas' | 'obstaculos' | 'decoracion', tipo, nombre, ayuda, base }
//   base: los datos que lleva al colocarlo (aparte de x, z, rot y nivel, que da el cursor)

import { PIECE_TYPES } from '../../shared/course/pieces.js';
import { OBSTACLE_TYPES } from '../../shared/obstacles/index.js';
import { DECOR_TYPES } from '../../shared/holes/validateHole.js';

const piece = (tipo, nombre, ayuda, base = {}) => ({ kind: 'piezas', tipo, nombre, ayuda, base });
const obstacle = (tipo, nombre, ayuda, base = {}) => ({ kind: 'obstaculos', tipo, nombre, ayuda, base });
const decor = (tipo, nombre, ayuda, base = {}) => ({ kind: 'decoracion', tipo, nombre, ayuda, base });

export const PALETTE = [
  {
    id: 'suelos',
    nombre: 'Suelos',
    items: [
      piece('suelo', 'Suelo', 'Casilla llana de 2 × 2 m. Se une por los cuatro lados.'),
      piece('salida', 'Salida', 'Donde empieza la bola. Solo puede haber una.'),
      piece('hoyo', 'Hoyo', 'La copa con su bandera. Solo puede haber una.'),
      piece('sendero', 'Sendero', 'Camino de tierra entre trigo (el trigo es zona prohibida).'),
      piece('trigal', 'Trigal', 'Casilla de trigo: tocarla es "zona prohibida".'),
      piece('brasas', 'Brasas', 'Carbón al rojo: tocarlo es "zona prohibida".'),
    ],
  },
  {
    id: 'rampas',
    nombre: 'Rampas y saltos',
    items: [
      piece('rampa', 'Rampa', 'Sube un nivel (0,5 m) de sur a norte.'),
      piece('rampa-salto', 'Rampa de salto', 'Lanza la bola por los aires por su borde norte.'),
      piece('caida', 'Caída', 'Borde norte sin pared: la bola cae a la pieza de abajo.'),
      piece('joroba', 'Joroba', 'Un bache suave: a mucha velocidad la bola despega.'),
    ],
  },
  {
    id: 'curvas',
    nombre: 'Curvas',
    items: [
      piece('curva', 'Curva', 'Un cuarto de círculo (conecta por el sur y el este).'),
      piece('curva-peraltada', 'Curva peraltada', 'Curva inclinada hacia dentro: se toma rápido.'),
    ],
  },
  {
    id: 'agua',
    nombre: 'Agua y especiales',
    items: [
      piece('agua', 'Agua', 'Casilla de agua: la bola se hunde o rebota como una piedra.'),
      piece('hueco', 'Hueco', 'Casilla sin suelo (vacío o agua): para puentes y trampillas.'),
      piece('puente', 'Puente', 'Tablones sobre un hueco o un arroyo.'),
      piece('pasarela', 'Pasarela', 'Tablón estrecho sin paredes: si te sales, caes.'),
      piece('arco', 'Arco', 'Arco de piedra encima del camino (solo adorno).'),
      piece('tunel', 'Túnel', 'Tejado a dos aguas sobre el camino (solo adorno).'),
      piece('medio-tubo', 'Medio tubo', 'Canal en U; puede subir uno o dos niveles.'),
      piece('tubo', 'Tubo', 'Tubo cerrado: la bola va por dentro.'),
      piece('muralla', 'Muralla', 'Bloque macizo con almenas: no se puede jugar encima.'),
    ],
  },
  {
    id: 'moviles',
    nombre: 'Obstáculos móviles',
    items: [
      obstacle('molino', 'Molino', 'Aspas que giran: hay que pasar entre ellas.'),
      obstacle('barra', 'Barra giratoria', 'Una barra que gira con un poste.'),
      obstacle('plataforma', 'Plataforma', 'Sube, baja o se desliza entre dos puntos.'),
      obstacle('pendulo', 'Péndulo', 'Se balancea de lado a lado.'),
      obstacle('puerta', 'Puerta', 'Se abre y se cierra a ratos.'),
      obstacle('puente-levadizo', 'Puente levadizo', 'Se levanta y se baja sobre un hueco.'),
      obstacle('trampilla', 'Trampilla', 'Se abre un momento y deja caer la bola.'),
      obstacle('ariete', 'Ariete', 'Un tronco que embiste de lado a lado.'),
      obstacle('molino-grande', 'Molino grande', 'Aspas enormes, muy lentas.'),
      obstacle('noria-grande', 'Noria grande', 'Cangilones que suben la bola de nivel.'),
    ],
  },
  {
    id: 'actuan',
    nombre: 'Obstáculos que actúan',
    items: [
      obstacle('acelerador', 'Acelerador', 'Empuja la bola hacia delante.'),
      obstacle('seta', 'Seta', 'Rebota la bola con fuerza.'),
      obstacle('trampolin', 'Trampolín', 'Lanza la bola hacia arriba.'),
      obstacle('cinta', 'Cinta', 'Arrastra la bola en su sentido.'),
      obstacle('ventilador', 'Ventilador', 'Sopla y desvía la bola.'),
      obstacle('teletransporte', 'Teletransporte', 'Portal: lleva la bola a otro portal con su nombre.'),
      obstacle('canon', 'Cañón', 'Atrapa la bola y la dispara.'),
      obstacle('paja', 'Bala de paja', 'Un bloque que frena la bola.'),
    ],
  },
  {
    id: 'decoracion',
    nombre: 'Decoración',
    items: [
      decor('torre', 'Torre', 'Torre de adorno.'),
      decor('estandarte', 'Estandarte', 'Bandera colgante.', { color: 0 }),
      decor('antorcha', 'Antorcha', 'Llama que parpadea.'),
      decor('reja', 'Reja', 'Reja de adorno.'),
      decor('cadena', 'Cadena', 'Cadena colgante.', { alto: 3 }),
      decor('barril', 'Barril', 'Barril de adorno.'),
      decor('luz', 'Haz de luz', 'Luz cálida que baja desde arriba.', { alto: 4 }),
      decor('molino', 'Molino de fondo', 'Molino lejano con aspas.'),
      decor('oveja', 'Oveja', 'Una oveja.'),
      decor('vaca', 'Vaca', 'Una vaca.', { color: 0 }),
      decor('valla', 'Valla', 'Tramos de valla de madera.', { largo: 4 }),
      decor('campo', 'Campo de trigo', 'Trigo en hileras (solo se ve).', { ancho: 4, largo: 4 }),
      decor('camino', 'Camino', 'Cinta de tierra (solo junto al recorrido).', { ancho: 1 }),
      decor('granero', 'Granero', 'Paredes bajas alrededor de unas casillas.', {}),
      decor('roca', 'Roca', 'Roca musgosa.'),
      decor('helecho', 'Helecho', 'Planta.'),
      decor('nenufar', 'Nenúfar', 'Sobre el agua.'),
      decor('tronco', 'Tronco caído', 'Un tronco.'),
      decor('cascada', 'Cascada', 'Agua que cae.', { ancho: 2, alto: 4 }),
      decor('tienda', 'Tienda', 'Tienda de campaña.'),
      decor('puesto', 'Puesto', 'Puesto del torneo.'),
      decor('banderin', 'Banderines', 'Cuerda de banderines.'),
      decor('escudo', 'Escudo', 'Escudo de adorno.'),
      decor('lanza', 'Lanza', 'Lanza clavada.'),
      decor('gradas', 'Gradas', 'Gradas con público.'),
    ],
  },
];

// Todos los elementos en una lista
export const PALETTE_ITEMS = PALETTE.flatMap((group) => group.items);
export const paletteItem = (kind, tipo) => PALETTE_ITEMS.find((item) => item.kind === kind && item.tipo === tipo) ?? null;

// Los registros del juego que NO están en la paleta (la prueba tiene que dar una lista vacía)
export function missingFromPalette() {
  const missing = [];
  for (const tipo of Object.keys(PIECE_TYPES)) if (!paletteItem('piezas', tipo)) missing.push(`pieza ${tipo}`);
  for (const tipo of Object.keys(OBSTACLE_TYPES)) if (!paletteItem('obstaculos', tipo)) missing.push(`obstáculo ${tipo}`);
  for (const tipo of DECOR_TYPES) if (!paletteItem('decoracion', tipo)) missing.push(`decoración ${tipo}`);
  return missing;
}

// Los datos que lleva un elemento nuevo en la casilla (cx, cz) del nivel `nivel` y girado `rot`
export function newItemAt(item, { x, z, nivel, rot }) {
  if (item.kind === 'piezas') return { tipo: item.tipo, x, z, rot, nivel, ...structuredClone(item.base) };
  if (item.kind === 'obstaculos') return { tipo: item.tipo, x, z, nivel, rot, ...structuredClone(item.base) };
  // Decoración: algunos tipos necesitan más datos para existir (un camino, un granero…)
  const base = { tipo: item.tipo, x, z, nivel, rot, ...structuredClone(item.base) };
  if (item.tipo === 'camino') base.puntos = [{ x, z }, { x, z: z - 3 }];
  if (item.tipo === 'granero') Object.assign(base, { x0: x, x1: x + 2, z0: z, z1: z + 2, margen: 0.5, alto: 1 });
  return base;
}

// Piezas que se pueden hacer subir (`sube`)
export const RISING_PIECES = ['medio-tubo', 'tubo'];
