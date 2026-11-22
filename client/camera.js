import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { preferences } from './preferences.js';
import { settings } from './settings.js';

const DEG = Math.PI / 180;

// Partes del recorrido que la cámara no debe atravesar (también las colinas de la isla)
const COLLISION_TAGS = ['suelo', 'pared', 'copa', 'base', 'terreno', 'soporte-roca', 'soporte-madera', 'soporte-muralla'];
// Material solo para el rayo de la cámara: con DoubleSide el rayo choca con las caras por los
// dos lados (por ejemplo, con el suelo de un nivel alto visto desde abajo)
const COLLISION_MATERIAL = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
// Por mucho que se acerque por una colisión, nunca más cerca que esto de la bola
const MIN_COLLISION_DISTANCE = 0.1;

// Fracción que hay que avanzar hacia el objetivo en este fotograma para un suavizado de
// "rapidez" k. Con 1 − e^(−k·dt) el resultado no depende de los FPS.
const smoothing = (k, dt) => 1 - Math.exp(-k * dt);

export function createCamera() {
  // Llega lejos (800 m) para ver el mar hasta el horizonte; la niebla oculta el final
  return new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 800);
}

// Cámara en tercera persona que orbita alrededor de la bola.
//   yaw: giro horizontal (0 = mirando al norte, −Z)
//   pitch: inclinación sobre el horizonte
//   distance: distancia a la bola
export function createFollowCamera(camera, course) {
  const colliders = course.parts
    // El arco y el túnel (paredes de estilo 'techo') no: si no, la cámara se quedaría encerrada
    // debajo; roofFade.js los vuelve transparentes cuando tapan la bola
    .filter((part) => COLLISION_TAGS.includes(part.tag) && part.style !== 'techo')
    .map((part) => new THREE.Mesh(part.geometry, COLLISION_MATERIAL));
  const raycaster = new THREE.Raycaster();
  const lookAt = new THREE.Vector3(); // punto al que mira (sigue a la bola con suavizado)
  const desiredLookAt = new THREE.Vector3();
  const offset = new THREE.Vector3();
  let hasTarget = false;
  // Prompt 21: temblor MUY leve en los golpes fuertes (solo se ve; se quita en Opciones)
  const shake = { time: 0, duration: 0.2, strength: 0 };

  const view = {
    yaw: 0,
    pitch: settings.CAMERA_PITCH_DEFAULT * DEG,
    distance: settings.CAMERA_DISTANCE_DEFAULT,
    targetDistance: settings.CAMERA_DISTANCE_DEFAULT,
    frozen: false, // mientras se apunta, el ratón no gira la cámara
  };

  // Empezamos mirando desde la salida hacia el hoyo
  if (course.spawn && course.hole) {
    const dx = course.hole.position.x - course.spawn.x;
    const dz = course.hole.position.z - course.spawn.z;
    view.yaw = Math.atan2(-dx, -dz);
  }

  function update(dt, input, ballPosition) {
    // Girar con el ratón (solo con el cursor bloqueado y sin estar apuntando)
    if (input.locked && !view.frozen) {
      // Prompt 19: sensibilidad y eje vertical invertido de las opciones del jugador
      const sensitivity = settings.MOUSE_SENSITIVITY * preferences.sensCamara;
      view.yaw -= input.mouseDelta.x * sensitivity;
      view.pitch += input.mouseDelta.y * sensitivity * (preferences.invertirY ? -1 : 1);
    }
    view.pitch = THREE.MathUtils.clamp(
      view.pitch,
      settings.CAMERA_PITCH_MIN * DEG,
      settings.CAMERA_PITCH_MAX * DEG,
    );

    // Rueda: cambia la distancia objetivo; la distancia real se acerca a ella suavemente
    if (input.wheelSteps !== 0) view.targetDistance *= (1 + settings.ZOOM_STEP) ** input.wheelSteps;
    view.targetDistance = THREE.MathUtils.clamp(
      view.targetDistance,
      settings.CAMERA_DISTANCE_MIN,
      settings.CAMERA_DISTANCE_MAX,
    );
    view.distance += (view.targetDistance - view.distance) * smoothing(settings.ZOOM_SMOOTHING, dt);

    // El punto que mira sigue a la bola con suavizado. Si no hay bola (por ejemplo, mientras
    // reaparece tras salir de límites), se queda donde estaba
    if (ballPosition) {
      desiredLookAt.copy(ballPosition).y += settings.CAMERA_LOOK_HEIGHT;
      if (hasTarget) lookAt.lerp(desiredLookAt, smoothing(settings.FOLLOW_SMOOTHING, dt));
      else lookAt.copy(desiredLookAt);
      hasTarget = true;
    }

    // Dirección desde el punto que mira hacia la cámara
    offset.set(
      Math.sin(view.yaw) * Math.cos(view.pitch),
      Math.sin(view.pitch),
      Math.cos(view.yaw) * Math.cos(view.pitch),
    );

    // Que no se meta dentro del suelo ni de las paredes: si el rayo choca, se acerca
    let distance = view.distance;
    raycaster.set(lookAt, offset);
    raycaster.far = distance;
    const hit = raycaster.intersectObjects(colliders, false)[0];
    if (hit) distance = Math.max(MIN_COLLISION_DISTANCE, hit.distance - settings.CAMERA_COLLISION_MARGIN);

    camera.position.copy(lookAt).addScaledVector(offset, distance);
    camera.lookAt(lookAt);

    // Temblor: unos milímetros arriba y abajo y un pelo de giro, que se apagan en 0,2 s
    if (shake.time > 0) {
      shake.time = Math.max(0, shake.time - dt);
      const k = shake.strength * (shake.time / shake.duration);
      const phase = shake.time * 90;
      camera.position.y += Math.sin(phase) * 0.015 * k;
      camera.position.x += Math.sin(phase * 1.3) * 0.008 * k;
      camera.rotateZ(Math.sin(phase * 0.7) * 0.0026 * k); // como mucho 0,15°
    }
  }

  // Hacia dónde mira la cámara, en horizontal: es la dirección del golpe
  function aimDirection() {
    return { x: -Math.sin(view.yaw), z: -Math.cos(view.yaw) };
  }

  return {
    update,
    aimDirection,
    // La próxima vez salta directamente a la bola, sin viaje suavizado (al reaparecer)
    snap() {
      hasTarget = false;
    },
    // strength 0..1 (1 = el golpe más fuerte)
    shake(strength) {
      shake.strength = Math.min(1, Math.max(0, strength));
      shake.time = shake.duration;
    },
    // Punto al que mira (la bola que sigue, un poco por encima), o null si aún no sigue nada
    get target() {
      return hasTarget ? lookAt : null;
    },
    get frozen() {
      return view.frozen;
    },
    set frozen(value) {
      view.frozen = value;
    },
  };
}

// Cámara de depuración (F4) con OrbitControls, para revisar los hoyos con el ratón libre:
// arrastrar con el botón izquierdo gira, con el derecho desplaza, y la rueda acerca/aleja.
export function createDebugCamera(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.enabled = false;

  return {
    get active() {
      return controls.enabled;
    },
    activate(target) {
      controls.target.copy(target);
      controls.enabled = true;
      controls.update();
    },
    deactivate() {
      controls.enabled = false;
    },
    // Coloca la cámara en position mirando a target (puntos { x, y, z }), para hacer capturas
    place(position, target) {
      camera.position.set(position.x, position.y, position.z);
      controls.target.set(target.x, target.y, target.z);
      controls.update();
    },
    update() {
      if (controls.enabled) controls.update();
    },
  };
}

// Sala de espera: la cámara da vueltas despacio alrededor del recorrido (bounds: su caja)
const orbitCenter = new THREE.Vector3();
const orbitSize = new THREE.Vector3();
export function orbitCamera(camera, bounds, time) {
  bounds.getCenter(orbitCenter);
  bounds.getSize(orbitSize);
  const radius = Math.max(orbitSize.x, orbitSize.z) * 0.75 + 6;
  const angle = time * 0.08; // una vuelta cada ~80 s
  camera.position.set(orbitCenter.x + Math.cos(angle) * radius, orbitCenter.y + radius * 0.5, orbitCenter.z + Math.sin(angle) * radius);
  camera.lookAt(orbitCenter);
}
