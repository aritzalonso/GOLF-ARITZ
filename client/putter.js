// Golpe con el palo visible: modo ALTERNATIVO (tirar y soltar) y, desde el prompt 19, modo CLÁSICO
// (el palo sigue al ratón y la fuerza es su velocidad al cruzar la bola: client/classicStroke.js).
//
// Modo clásico: estados idle → classic → followThrough → idle. El golpe se decide con los eventos del
// ratón en bruto (input.onRawMove), no por fotogramas; el fotograma solo dibuja el palo (suavizado
// muy corto) y envía el golpe en cuanto hay resultado.
//
// Modo alternativo:
// Estados: idle → aiming → striking → followThrough → idle
// - idle: nada. Con clic izquierdo (cursor bloqueado y bola parada) se empieza a apuntar.
// - aiming: la cámara se congela; tirar del ratón hacia atrás aleja el palo y sube la fuerza.
//   Soltar el clic golpea (o cancela si el tirón es muy pequeño). Clic derecho cancela.
// - striking: el palo baja hacia la bola acelerando; al tocarla se envía el golpe.
// - followThrough: el palo sigue un poco por inercia y desaparece con un fundido.

import { BALL_RADIUS, PULL_MAX, PULL_MIN, POWER_CURVE } from '@shared/constants.js';
import { MOUSE_LEFT, MOUSE_RIGHT } from './input.js';
import { createPutterModel, HEAD_HEIGHT } from './putterModel.js';
import { createAimArrow } from './aimArrow.js';
import { sendShot } from './actions.js';
import { createClassicStroke, REST } from './classicStroke.js';
import { settings } from './settings.js';

// Parámetros del golpe, modificables en vivo desde el panel (F1)
export const shotParams = { PULL_MAX, PULL_MIN, POWER_CURVE };

const HEAD_MAX_BACK = 0.8; // distancia máxima a la que se aleja la cabeza con el tirón máximo
const HEAD_REST_GAP = 0.02; // hueco entre la cara y la bola con tirón 0
const HEAD_LIFT = 0.1; // cuánto sube la cabeza, en arco, al alejarse del todo
const STRIKE_TIME_MIN = 0.08; // segundos que tarda en bajar el palo (golpe suave)…
const STRIKE_TIME_MAX = 0.12; // …y con fuerza máxima
const FOLLOW_TIME = 0.15; // inercia después del golpe
const FOLLOW_MAX_DISTANCE = 0.15;
const FADE_TIME = 0.25; // fundido al desaparecer

// La cabeza es más baja que el centro de la bola, así que toca la esfera un poco antes de
// llegar a la vertical del borde: a esta distancia horizontal del centro
const CONTACT_DISTANCE = Math.sqrt(BALL_RADIUS ** 2 - (BALL_RADIUS - HEAD_HEIGHT) ** 2);

// fuerza = (tirón / PULL_MAX) ^ POWER_CURVE, entre 0 y 1
export function forceFromPull(pull) {
  return (pull / shotParams.PULL_MAX) ** shotParams.POWER_CURVE;
}

// getBall() → { position, stopped, holed } de la bola propia (posición tal y como se dibuja)
// canAim() → false si ahora no se puede apuntar (por ejemplo, con la cámara de depuración)
// envMap: mapa de entorno para los reflejos del metal (opcional)
// arrowGlow (prompt 17a): theme.visibility.arrowGlow, la flecha más visible en temas oscuros
// getMode() → 'clasico' | 'alternativo'; getClubSensitivity() → multiplicador del palo (opciones);
// onShot(percent): tras cada golpe (para enseñar la fuerza dada)
export function createPutter({ scene, input, followCamera, getBall, getMaxShotSpeed, canAim, envMap = null, arrowGlow = 0, getMode = () => 'alternativo', getClubSensitivity = () => 1, onShot = () => {} }) {
  const model = createPutterModel({ envMap });
  model.object.visible = false;
  scene.add(model.object);
  const arrow = createAimArrow(scene, { glow: arrowGlow });

  let state = 'idle';
  let pull = 0;
  let time = 0;
  let direction = { x: 0, z: -1 };
  let origin = null; // posición de la bola al empezar a apuntar
  let strike = null; // datos del golpe en curso: { force, speed, duration, startBack, follow }
  let drawnBack = REST; // modo clásico: dónde se dibuja el palo (sigue al de verdad con un suavizado)

  // --- Modo clásico: el golpe se calcula con los eventos en bruto, en cuanto llegan ---
  const stroke = createClassicStroke({ params: settings, getMaxSpeed: getMaxShotSpeed, getSensitivity: () => getClubSensitivity() });
  input.onRawButton((button, down, t) => {
    if (button === MOUSE_LEFT && down && state === 'idle' && getMode() === 'clasico') {
      const ball = getBall();
      if (!canStartAiming(ball)) return;
      startAiming(ball);
      state = 'classic';
      stroke.begin(t);
      drawnBack = REST;
    } else if (state === 'classic' && !stroke.result && ((button === MOUSE_LEFT && !down) || (button === MOUSE_RIGHT && down))) {
      cancel(); // soltar antes de tocar la bola, o clic derecho
    }
  });
  input.onRawMove((dy, t) => {
    if (state === 'classic') stroke.move(dy, t);
  });

  function canStartAiming(ball) {
    return input.locked && ball && ball.stopped && !ball.holed && canAim();
  }

  function startAiming(ball) {
    state = 'aiming';
    pull = 0;
    direction = followCamera.aimDirection();
    origin = ball.position.clone();
    followCamera.frozen = true;
    model.setOpacity(1);
    model.object.visible = true;
  }

  function cancel() {
    stroke.cancel();
    state = 'idle';
    followCamera.frozen = false;
    model.object.visible = false;
    arrow.hide();
  }

  function startStrike() {
    const force = forceFromPull(pull);
    const speed = force * getMaxShotSpeed();
    strike = {
      force,
      speed,
      duration: STRIKE_TIME_MIN + (STRIKE_TIME_MAX - STRIKE_TIME_MIN) * force,
      startBack: headBack(),
      // Tras golpear, el palo sigue un poco, pero sin alcanzar a una bola lenta
      follow: Math.min(FOLLOW_MAX_DISTANCE, speed * FOLLOW_TIME * 0.5),
    };
    state = 'striking';
    time = 0;
    arrow.hide();
  }

  // Distancia extra a la que está la cabeza por el tirón
  function headBack() {
    return HEAD_MAX_BACK * (pull / shotParams.PULL_MAX);
  }

  // Coloca el palo: "back" es cuánto está la cara por detrás de su punto de contacto con la bola
  function placeModel(back) {
    const lift = HEAD_LIFT * Math.max(0, back / HEAD_MAX_BACK) ** 2;
    const faceDistance = CONTACT_DISTANCE + back;
    model.object.position.set(
      origin.x - direction.x * faceDistance,
      origin.y - BALL_RADIUS + lift,
      origin.z - direction.z * faceDistance,
    );
    model.object.rotation.y = Math.atan2(-direction.z, direction.x); // +X del palo → dirección
  }

  function update(dt) {
    const ball = getBall();

    switch (state) {
      case 'classic': {
        const lostControl = !input.locked || !ball || !ball.stopped || ball.holed || !canAim();
        if (lostControl && !stroke.result) {
          cancel();
          break;
        }
        if (stroke.result) {
          // Ya ha golpeado (lo decidió el evento del ratón): se envía y el palo sigue de largo
          const { speed, percent } = stroke.result;
          sendShot(direction, speed);
          onShot(percent);
          strike = { follow: Math.min(FOLLOW_MAX_DISTANCE, speed * FOLLOW_TIME * 0.5) };
          followCamera.frozen = false;
          arrow.hide();
          state = 'followThrough';
          time = 0;
          stroke.cancel();
          break;
        }
        // Dibujo: el palo sigue al de verdad con un suavizado muy corto (no cambia la fuerza)
        const k = 1 - Math.exp((-dt * 1000) / settings.CLASSIC_SMOOTHING_MS);
        drawnBack += (stroke.back - drawnBack) * k;
        placeModel(drawnBack);
        arrow.update(origin, direction, 0.25); // solo la dirección (sin barra de fuerza)
        break;
      }

      case 'idle':
        if (getMode() === 'clasico') break; // en clásico se empieza con el evento en bruto
        if (input.pressed(MOUSE_LEFT) && canStartAiming(ball)) startAiming(ball);
        if (state !== 'aiming') break;
      // Si acabamos de empezar a apuntar, seguimos en este mismo fotograma
      // falls through
      case 'aiming': {
        const lostControl = !input.locked || !ball || !ball.stopped || ball.holed || !canAim();
        if (lostControl || input.pressed(MOUSE_RIGHT)) {
          cancel();
          break;
        }
        // Ratón hacia atrás (hacia ti) = movementY positivo = más tirón
        pull = Math.min(Math.max(pull + input.mouseDelta.y, 0), shotParams.PULL_MAX);
        if (input.released(MOUSE_LEFT)) {
          if (pull < shotParams.PULL_MIN) cancel();
          else startStrike();
          break;
        }
        // (modo alternativo)
        placeModel(HEAD_REST_GAP + headBack());
        arrow.update(origin, direction, forceFromPull(pull));
        break;
      }

      case 'striking': {
        time += dt;
        const progress = Math.min(1, time / strike.duration);
        // progress² empieza despacio y acelera, como un palo que coge velocidad
        placeModel((HEAD_REST_GAP + strike.startBack) * (1 - progress * progress));
        if (progress >= 1) {
          sendShot(direction, strike.speed); // justo cuando la cabeza toca la bola
          onShot(Math.round(strike.force * 100));
          followCamera.frozen = false;
          state = 'followThrough';
          time = 0;
        }
        break;
      }

      case 'followThrough': {
        time += dt;
        const t = Math.min(1, time / FOLLOW_TIME);
        placeModel(-strike.follow * (1 - (1 - t) ** 2)); // sigue de largo, frenando
        model.setOpacity(Math.max(0, 1 - time / FADE_TIME));
        if (time >= FADE_TIME) {
          model.object.visible = false;
          state = 'idle';
        }
        break;
      }
    }
  }

  return {
    update,
    cancel,
    // true mientras se apunta, golpea o el palo sigue visible
    get busy() {
      return state !== 'idle';
    },
    // Fuerza actual (0..1) mientras se apunta; null si no se está apuntando
    get power() {
      return state === 'aiming' ? forceFromPull(pull) : null;
    },
  };
}
