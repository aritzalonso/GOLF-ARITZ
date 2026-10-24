// Medidas del juego, compartidas por el cliente y el servidor.
// Convenio: 1 unidad = 1 metro, y el eje Y apunta hacia arriba.
// Son valores iniciales: se pueden ajustar aquí y se aplican en todas partes.

// Lado de una casilla de la cuadrícula (cada pieza ocupa TILE_SIZE × TILE_SIZE)
export const TILE_SIZE = 2;

// Radio de la bola
export const BALL_RADIUS = 0.1;

// Copa del hoyo: radio del agujero y lo que se hunde por debajo del suelo
export const CUP_RADIUS = 0.2;
export const CUP_DEPTH = 0.3;

// Paredes de los bordes del recorrido: altura sobre el suelo y grosor
export const WALL_HEIGHT = 0.3;
export const WALL_THICKNESS = 0.15;

// Cuánto sube (o baja) una rampa a lo largo de una pieza.
// También es la diferencia de altura entre un "nivel" y el siguiente.
export const RAMP_RISE = 0.5;

// Cuánto baja el zócalo decorativo por debajo del suelo más bajo del hoyo.
// Tiene que ser mayor que CUP_DEPTH para que la copa quede escondida dentro.
export const BASE_DEPTH = 0.5;

// La bola está fuera si cae más de esto por debajo del nivel más bajo del hoyo
export const KILL_MARGIN = 2;
