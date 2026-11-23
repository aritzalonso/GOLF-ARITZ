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
// Borde fino bajo el suelo de las piezas y las paredes (prompt 13): por debajo van los soportes
// de roca o de madera (shared/course/supports.js), no un zócalo hasta el fondo
export const BASE_RIM = 0.2;

// La bola está fuera si cae más de esto por debajo del nivel más bajo del hoyo
export const KILL_MARGIN = 2;

// Sensor del hoyo: disco bajito en el fondo de la copa que detecta que la bola ha entrado
export const HOLE_SENSOR_RADIUS = CUP_RADIUS * 0.6;
export const HOLE_SENSOR_HEIGHT = 0.04;

// Material que llevan el suelo y las paredes de una pieza si el hoyo no dice otro
// (los materiales están en la tabla SURFACES, más abajo)
export const DEFAULT_FLOOR_MATERIAL = 'cesped';
export const DEFAULT_WALL_MATERIAL = 'madera';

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

// Umbral de rebote (como el "Bounce Threshold Velocity" de Unreal/PhysX, que en Golf It! es de
// 50 cm/s): la bola solo rebota si choca contra algo a más de esta velocidad (m/s, contando solo
// la parte de la velocidad que va contra la superficie). Por debajo, no rebota nada: así no
// tiembla al rodar y acaba quedándose quieta tras unos botes.
export const BOUNCE_THRESHOLD = 0.5;

// Prompt 20b (presets de rebote, F1 → Rebote; ver shared/physics/bouncePresets.js). Los valores de
// aquí son el preset "Actual" (prompt 20c: el de siempre + uniones limpias):
// - WALL_SPIN_ALIGN: cuánto se recoloca el giro al tocar una pared (1 = rueda ya en la nueva
//   dirección, el ajuste arcade del prompt 6b; 0 = física pura: efecto billar, la bola se curva).
// - WALL_JOINT_FIX: 1 = uniones de pared limpias (sin el empujón de los cantos entre dos tramos de
//   pared ni los contactos de arista de sus triángulos); 0 = como antes del prompt 20c.
//   Prompt 20c: activado por defecto. Una bola rasante que pasaba por la unión de dos tramos de pared
//   salía disparada (a 5° y 5 m/s, a 39° con 6 veces la velocidad hacia fuera) y el rebote iba del 59 %
//   al 141 % según el ángulo; ahora rebota igual en todas partes (59 %). Los 21 hoyos se revalidaron.
export const WALL_SPIN_ALIGN = 1;
export const WALL_JOINT_FIX = 1;
// - WALL_RESTITUTION / WALL_FRICTION: rebote y rozamiento de las paredes del recorrido, aparte de su
//   material (madera y piedra también son suelos: tablones y losas). −1 = el del material (como siempre)
export const WALL_RESTITUTION = -1;
export const WALL_FRICTION = -1;

// Prompt 21: evento 'rebote' para el sonido y los efectos (la física solo AVISA: no cambia nada).
// Solo si el choque pasa de BOUNCE_SOUND_SPEED (m/s); por bola, como mucho uno cada
// BOUNCE_EVENT_COOLDOWN s y BOUNCE_EVENT_MAX por segundo (que no sature la red)
export const BOUNCE_SOUND_SPEED = 0.8;
export const BOUNCE_EVENT_COOLDOWN = 0.08;
export const BOUNCE_EVENT_MAX = 8;

// Colisión entre bolas (prompt 20, ajuste de la sala). Rapier resuelve el choque con rebote 0 y
// ballCollisions.js le pone el rebote de verdad: masas iguales con este coeficiente (0 = se quedan
// juntas, 1 = rebote perfecto) y casi sin rozamiento (fracción de la diferencia tangencial que se pierde)
export const BALL_BALL_RESTITUTION = 0.8;
export const BALL_BALL_FRICTION = 0.05;
// Una bola que aparece (salida, reaparición, R) o sale de un cañón o de un portal es "fantasma" (no
// choca con otras bolas) hasta que se aleja esto de ese punto y no se solapa con ninguna (m)
export const GHOST_CLEAR_DISTANCE = 0.5;
// Dos bolas atascadas (una encima de otra o metidas una en otra) se separan con este empujón (m/s)
export const BALL_UNSTICK_SPEED = 0.4;

// Amortiguación: frena un poco la bola siempre, también en el aire (lineal = avance, angular = giro)
export const LINEAR_DAMPING = 0.2;
export const ANGULAR_DAMPING = 0.2;

// Parada: si la bola va más lenta que STOP_SPEED (m/s) durante STOP_TIME segundos seguidos
// estando en el suelo, se para del todo
export const STOP_SPEED = 0.08;
export const STOP_TIME = 0.3;

// Ajuste arcade en el borde del agujero: velocidad máxima hacia arriba (m/s) de la bola mientras
// pasa a ras de suelo sobre el agujero sin embocar. Hace falta (npm run check:bounce, apartado 5):
// una bola rápida se hunde un poco en el agujero y choca con el canto del otro lado, que es una
// arista viva y la lanza hacia arriba como una rampa (a 8 m/s, ¡52 cm!, más que una pared).
// Con el límite pasa de largo con un saltito, como en Golf It!
export const CUP_LIP_MAX_UP_SPEED = 0.5;

// Velocidad máxima de un golpe, en m/s
export const MAX_SHOT_SPEED = 10;

// Límite de seguridad: la bola nunca puede ir más rápida que esto (m/s)
export const MAX_BALL_SPEED = 20;

// Margen extra del rayo que detecta el suelo, por debajo de la bola
export const GROUND_RAY_MARGIN = 0.05;

// Materiales físicos de cada superficie (como los "Physical Materials" de Unreal):
// - friction: rozamiento (0 = jabón, 1 = mucho agarre)
// - restitution: rebote (0 = no rebota, 1 = rebota sin perder nada)
// - rolling: frenado al rodar por encima, en m/s por segundo (Rapier no lo simula)
// 'copa' es interno: el vaso del hoyo, con poco rebote para que la bola se quede dentro.
export const SURFACES = {
  cesped: { friction: 0.5, restitution: 0.45, rolling: 1.0 },
  madera: { friction: 0.1, restitution: 0.6, rolling: 1.0 },
  piedra: { friction: 0.6, restitution: 0.55, rolling: 0.8 },
  hielo: { friction: 0.02, restitution: 0.2, rolling: 0.12 },
  nieve: { friction: 0.8, restitution: 0.05, rolling: 3.0 },
  goma: { friction: 0.9, restitution: 0.85, rolling: 1.2 },
  arena: { friction: 0.9, restitution: 0.0, rolling: 5.0 },
  // Prompt 15: alfombra del castillo. Frena un poco más que el césped y rebota poco (tela)
  alfombra: { friction: 0.7, restitution: 0.25, rolling: 1.6 },
  copa: { friction: 0.5, restitution: 0.1, rolling: 1.0 },
  // Interno: el plástico liso de los tubos (pieza 'tubo')
  tubo: { friction: 0.3, restitution: 0.25, rolling: 0.6 },
  // Interno: en el agua la bola no rueda (rebota o se hunde, lo deciden los SKIM_*). Sin
  // rodadura, porque entre rebote y rebote va tan bajita que el rayo la ve "apoyada"
  agua: { friction: 0, restitution: 0, rolling: 0 },
};

// Agua (pieza 'agua'): su superficie está WATER_DROP metros por debajo del suelo.
// Al tocarla, la bola rebota como una piedra si va rápida y rasante; si no, se hunde (fuera).
export const WATER_DROP = 0.06;
export const SKIM_SPEED = 3.5; // velocidad horizontal mínima (m/s) para rebotar
export const SKIM_MAX_ANGLE = 20; // ángulo máximo de caída sobre el agua (grados) para rebotar
export const SKIM_LOSS = 0.25; // fracción de la velocidad horizontal que pierde en cada rebote
export const SKIM_MIN_UP = 1.2; // velocidad mínima hacia arriba (m/s) al rebotar (saltitos de ~7 cm)
export const SKIM_MAX = 3; // rebotes como mucho antes de hundirse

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
// recorrido) y las zonas prohibidas. El agua no está aquí: la física decide si la bola rebota
// sobre ella o se hunde (y entonces avisa a las reglas con el evento 'hundida').
export const OUT_OF_BOUNDS_SURFACES = ['zona-fuera', 'brasas', 'terreno', 'soporte-roca', 'soporte-madera', 'soporte-muralla'];
