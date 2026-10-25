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

// Sensor del hoyo: disco bajito en el fondo de la copa que detecta que la bola ha entrado
export const HOLE_SENSOR_RADIUS = CUP_RADIUS * 0.6;
export const HOLE_SENSOR_HEIGHT = 0.04;

// ---------------------------------------------------------------------------------------
// Física. Todos estos valores se pueden ajustar en vivo con el panel (F1) y copiar desde
// allí con el botón "Copiar constantes".
// ---------------------------------------------------------------------------------------

// Duración de cada paso de la simulación, en segundos (120 pasos por segundo)
export const PHYSICS_STEP = 1 / 120;

// Aceleración de la gravedad, en m/s² (hacia abajo)
export const GRAVITY = 9.81;

// Densidad de la bola. Solo influye en los choques entre bolas (su masa)
export const BALL_DENSITY = 1;

// Césped: rozamiento medio y casi sin rebote
export const FLOOR_FRICTION = 0.5;
export const FLOOR_RESTITUTION = 0.05;

// Paredes: poco rozamiento y rebote medio (0 = no rebota, 1 = rebota sin perder nada)
export const WALL_FRICTION = 0.1;
export const WALL_RESTITUTION = 0.45;

// Choques fuertes contra pared: si la bola llega a la pared a más de WALL_HARD_HIT_SPEED (m/s,
// contando solo la velocidad "de frente" contra la pared), pierde además un WALL_HARD_HIT_LOSS
// (fracción) de su velocidad por cada m/s de más, como mucho WALL_HARD_HIT_MAX_LOSS.
// Así un golpe a tope no se convierte en un pinball, y los toques suaves rebotan igual que antes.
export const WALL_HARD_HIT_SPEED = 4;
export const WALL_HARD_HIT_LOSS = 0.05;
export const WALL_HARD_HIT_MAX_LOSS = 0.4;

// Con la bola en el suelo, velocidad máxima (m/s) con la que puede separarse de él. Evita los
// botes al chocar con el canto de una pared, en las uniones o al pasar el borde de una rampa.
// (Las futuras rampas de salto tendrán que saltarse este límite.)
export const MAX_GROUND_BOUNCE_UP = 0.3;

// Copa: rebote bajo para que la bola se quede dentro (su rozamiento es el del césped)
export const CUP_RESTITUTION = 0.1;

// Frenado de la bola al rodar por el suelo, en m/s por segundo.
// Rapier no simula la resistencia a la rodadura, así que la aplicamos nosotros.
export const ROLLING_RESISTANCE = 1.0;

// Amortiguación: frena un poco la bola siempre, también en el aire (lineal = avance, angular = giro)
export const LINEAR_DAMPING = 0.2;
export const ANGULAR_DAMPING = 0.2;

// Parada: si la bola va más lenta que STOP_SPEED (m/s) durante STOP_TIME segundos seguidos
// estando en el suelo, se para del todo
export const STOP_SPEED = 0.08;
export const STOP_TIME = 0.3;

// Ajuste arcade: velocidad máxima hacia arriba (m/s) que puede tener la bola mientras toca el
// borde de la copa sin haber embocado. Sin él, una bola rápida que cruza el agujero choca con el
// borde del otro lado como si fuera una rampa y sale volando por encima de las paredes.
export const CUP_LIP_MAX_UP_SPEED = 0.5;

// Velocidad máxima de un golpe, en m/s
export const MAX_SHOT_SPEED = 10;

// Límite de seguridad: la bola nunca puede ir más rápida que esto (m/s)
export const MAX_BALL_SPEED = 20;

// Margen extra del rayo que detecta el suelo, por debajo de la bola
export const GROUND_RAY_MARGIN = 0.05;

// ---------------------------------------------------------------------------------------
// Golpe (modo alternativo): mantener clic y tirar del ratón hacia atrás.
// También se ajustan en vivo desde el panel (F1).
// ---------------------------------------------------------------------------------------

// Tirón máximo, en píxeles de ratón: tirar más allá no da más fuerza
export const PULL_MAX = 300;

// Tirón mínimo: si se suelta con menos, el golpe se cancela (evita golpes sin querer)
export const PULL_MIN = 10;

// Curva de fuerza: fuerza = (tirón / PULL_MAX) ^ POWER_CURVE.
// Con más de 1, los golpes suaves son más fáciles de controlar.
export const POWER_CURVE = 1.4;

// ---------------------------------------------------------------------------------------
// Reglas del hoyo
// ---------------------------------------------------------------------------------------

// Golpes máximos por hoyo si la sala no dice otra cosa
export const DEFAULT_MAX_STROKES = 15;

// Si la bola lleva más de estos segundos moviéndose sin pararse, cuenta como fuera de límites
// (seguridad por si se queda atrapada rodando o rebotando sin fin)
export const MAX_ROLL_TIME = 30;

// Segundos que tarda la bola en reaparecer tras salir de límites
export const REAPPEAR_DELAY = 0.8;

// Segundos mínimos entre dos reinicios con R (evita el spam)
export const RESET_COOLDOWN = 1;

// ---------------------------------------------------------------------------------------
// Red
// ---------------------------------------------------------------------------------------

// Instantáneas por segundo que el servidor envía a cada cliente (posición de todas las bolas)
export const SNAPSHOT_RATE = 60;

// Vueltas por segundo que se le piden al bucle del servidor. Es aproximado: los temporizadores
// de Node en Windows tienen ~15,6 ms de resolución, así que pedir 60 (16,7 ms) a menudo acaba en
// 31 ms y salen ~49 instantáneas/s. Pidiendo 120 el bucle va a cada "tic" de Windows (~64/s) y
// sí se alcanzan las 60 instantáneas/s. El bucle mide siempre el tiempo real transcurrido.
export const SERVER_LOOP_RATE = 120;

// Superficies que sacan la bola de límites en cuanto las toca: el terreno de la isla (fuera del
// recorrido) y, para piezas futuras, agua y zonas prohibidas
export const OUT_OF_BOUNDS_SURFACES = ['agua', 'zona-fuera', 'terreno'];
