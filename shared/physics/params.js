// Parámetros de la física que se pueden cambiar en vivo (panel F1).
// Tienen el mismo nombre que en constants.js para poder copiarlos de vuelta tal cual.
// Además de los valores sueltos, params.SURFACES es una copia de la tabla de materiales.

import * as constants from '../constants.js';

export const PHYSICS_PARAM_NAMES = [
  'PHYSICS_STEP',
  'GRAVITY',
  'BALL_DENSITY',
  'BOUNCE_THRESHOLD',
  'LINEAR_DAMPING',
  'ANGULAR_DAMPING',
  'STOP_SPEED',
  'STOP_TIME',
  'CUP_LIP_MAX_UP_SPEED',
  'MAX_SHOT_SPEED',
  'MAX_BALL_SPEED',
  'GROUND_RAY_MARGIN',
  'SKIM_SPEED',
  'SKIM_MAX_ANGLE',
  'SKIM_LOSS',
  'SKIM_MIN_UP',
  'SKIM_MAX',
  // Prompt 20: colisión entre bolas
  'BALL_BALL_RESTITUTION',
  'BALL_BALL_FRICTION',
  'GHOST_CLEAR_DISTANCE',
  'BALL_UNSTICK_SPEED',
  // Prompt 20b: presets de rebote
  'WALL_SPIN_ALIGN',
  'WALL_JOINT_FIX',
  'WALL_RESTITUTION',
  'WALL_FRICTION',
];

// Campos de cada material de SURFACES
export const SURFACE_FIELDS = ['friction', 'restitution', 'rolling'];

// Objeto nuevo con los valores de constants.js
export function defaultParams() {
  return {
    ...Object.fromEntries(PHYSICS_PARAM_NAMES.map((name) => [name, constants[name]])),
    SURFACES: structuredClone(constants.SURFACES),
  };
}
