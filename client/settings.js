// Ajustes del cliente (cámara y ratón). Es un objeto modificable para poder cambiarlos en
// vivo desde el panel (F1) y copiarlos de vuelta con "Copiar constantes".

export const settings = {
  // Calidad gráfica: 'baja', 'media' o 'alta' (ver client/quality.js)
  QUALITY: 'media',

  // Giro de la cámara por cada píxel de ratón, en radianes
  MOUSE_SENSITIVITY: 0.003,

  // Inclinación de la cámara sobre el horizonte, en grados
  CAMERA_PITCH_MIN: 5,
  CAMERA_PITCH_MAX: 75,
  CAMERA_PITCH_DEFAULT: 25,

  // Distancia de la cámara a la bola, en metros
  CAMERA_DISTANCE_MIN: 0.8,
  CAMERA_DISTANCE_MAX: 8,
  CAMERA_DISTANCE_DEFAULT: 3,

  // Cuánto cambia la distancia con cada paso de la rueda (0.12 = un 12 %)
  ZOOM_STEP: 0.12,

  // Suavizado (más alto = más rápido): del zoom y del seguimiento de la bola
  ZOOM_SMOOTHING: 10,
  FOLLOW_SMOOTHING: 8,

  // Hueco que se deja entre la cámara y una pared o el suelo cuando se acerca para no atravesarlos
  CAMERA_COLLISION_MARGIN: 0.15,

  // La cámara mira a este punto por encima del centro de la bola, en metros
  CAMERA_LOOK_HEIGHT: 0.15,

  // Las bolas se dibujan este tiempo "en el pasado" (ms) para poder interpolar entre dos
  // instantáneas del servidor. Más alto = más suave con mala red, pero con más retraso
  INTERP_DELAY: 50,

  // Golpe CLÁSICO (prompt 19, client/classicStroke.js): el ratón mueve el palo y la fuerza es la
  // velocidad del palo al cruzar la bola
  CLASSIC_MAX_BACK: 0.6, // lo más atrás que puede ir el palo (m)
  CLASSIC_METERS_PER_PIXEL: 0.0012, // metros de palo por píxel de ratón (500 px = 0,6 m)
  CLASSIC_SPEED_FACTOR: 1.25, // velocidad de la bola = velocidad del palo × esto (hasta MAX_SHOT_SPEED)
  CLASSIC_MIN_SPEED: 0.25, // por debajo (m/s de bola), el palo solo toca la bola: no hay golpe
  CLASSIC_WINDOW_MS: 40, // ventana para medir la velocidad del palo (ms, hacia atrás desde el cruce)
  CLASSIC_SMOOTHING_MS: 15, // suavizado del dibujo del palo (no afecta a la fuerza)
};
