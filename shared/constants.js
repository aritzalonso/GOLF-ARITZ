// Medidas del juego, compartidas por el cliente y el servidor.
// Convenio: 1 unidad = 1 metro, y el eje Y apunta hacia arriba.
// Son valores iniciales: se pueden ajustar aquí y se aplican en todas partes.

// Lado de una pieza de recorrido (cada pieza ocupa una casilla de PIECE_SIZE × PIECE_SIZE)
export const PIECE_SIZE = 2;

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
