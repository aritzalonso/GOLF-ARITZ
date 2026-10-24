// Parámetros de la física que se pueden cambiar en vivo (panel F1).
// Tienen el mismo nombre que en constants.js para poder copiarlos de vuelta tal cual.

import * as constants from '../constants.js';

export const PHYSICS_PARAM_NAMES = [
  'PHYSICS_STEP',
  'GRAVITY',
  'BALL_DENSITY',
  'FLOOR_FRICTION',
  'FLOOR_RESTITUTION',
  'WALL_FRICTION',
  'WALL_RESTITUTION',
  'WALL_HARD_HIT_SPEED',
  'WALL_HARD_HIT_LOSS',
  'WALL_HARD_HIT_MAX_LOSS',
  'MAX_GROUND_BOUNCE_UP',
  'CUP_RESTITUTION',
  'ROLLING_RESISTANCE',
  'LINEAR_DAMPING',
  'ANGULAR_DAMPING',
  'STOP_SPEED',
  'STOP_TIME',
  'CUP_LIP_MAX_UP_SPEED',
  'MAX_SHOT_SPEED',
  'MAX_BALL_SPEED',
  'GROUND_RAY_MARGIN',
];

// Objeto nuevo con los valores de constants.js
export function defaultParams() {
  return Object.fromEntries(PHYSICS_PARAM_NAMES.map((name) => [name, constants[name]]));
}
