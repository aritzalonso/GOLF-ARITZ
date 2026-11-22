// Sonidos de los obstáculos que se calculan en el cliente con su pose(t) (prompt 21), sin red:
// - continuos (molino, molino grande, noria grande, cinta, ventilador encendido): un zumbido suave en
//   bucle, solo los 4 más cercanos a menos de 15 m;
// - con tiempos (puente levadizo, trampilla, puerta / rastrillo / compuerta, plataforma / esclusa):
//   traqueteo cuando EMPIEZA a moverse y golpe seco cuando SE PARA;
// - que oscilan (péndulo, ariete): un silbido cada vez que pasan por abajo (cuando van más rápido).
// Los que actúan sobre la bola (seta, cañón…) ya suenan con su evento 'obstaculo' (gameSounds.js).

import { fanIsOn } from '../../shared/obstacles/types/ventilador.js'; // ruta relativa: también se usa en Node (test:audio)

const AMBIENT = { molino: 'zumbido', 'molino-grande': 'zumbido', 'noria-grande': 'zumbido', cinta: 'cinta', ventilador: 'zumbido' };
const TIMED = new Set(['puente-levadizo', 'trampilla', 'puerta', 'plataforma']);
const SWINGING = new Set(['pendulo', 'ariete']);
const AMBIENT_RANGE = 15;
const MAX_AMBIENT = 4;
const START_SPEED = 0.05; // m/s (o rad/s × 0,5 m): empieza a moverse
const STOP_SPEED = 0.015;
const SWISH_SPEED = 0.15; // un péndulo que pasa por abajo más despacio que esto no silba

// Velocidad de un cuerpo entre dos poses (traslación + giro, el giro como si fuera a 0,5 m del eje)
function poseSpeed(a, b, dt) {
  const move = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y, b.position.z - a.position.z);
  const dot = Math.abs(a.rotation.x * b.rotation.x + a.rotation.y * b.rotation.y + a.rotation.z * b.rotation.z + a.rotation.w * b.rotation.w);
  const angle = 2 * Math.acos(Math.min(1, dot));
  return (move + angle * 0.5) / dt;
}

// Lógica pura (se prueba en Node): qué sonidos tocan entre dos instantes de un obstáculo
export function createMotionTracker(obstacle) {
  const body = obstacle.bodies.find((b) => b.movil)?.name;
  let moving = null;
  let previous = 0;
  let beforePrevious = 0;
  let fastest = 0; // lo más rápido que se le ha visto ir (para saber cuándo pasa por abajo)
  return function step(t0, t1) {
    if (!body || t1 <= t0) return null;
    const a = obstacle.poseAt(t0).get(body);
    const b = obstacle.poseAt(t1).get(body);
    const speed = poseSpeed(a, b, t1 - t0);
    let sound = null;
    if (SWINGING.has(obstacle.tipo)) {
      // Máximo de velocidad (cerca de lo más rápido que va) = pasa por abajo
      fastest = Math.max(fastest * 0.9995, speed);
      if (previous >= beforePrevious && previous > speed && previous > SWISH_SPEED && previous > fastest * 0.8) sound = 'silbido';
    } else if (TIMED.has(obstacle.tipo)) {
      if (moving === null) moving = speed > START_SPEED;
      else if (!moving && speed > START_SPEED) {
        moving = true;
        sound = 'mecanismo';
      } else if (moving && speed < STOP_SPEED) {
        moving = false;
        sound = 'golpeSeco';
      }
    }
    beforePrevious = previous;
    previous = speed;
    return sound ? { sound, position: b.position } : null;
  };
}

// extraSources (prompt 22a): otros sonidos continuos que no son obstáculos, en un sitio fijo
// [{ position, sound }] (las cascadas de la decoración)
export function createObstacleSounds({ engine, obstacles, extraSources = [] }) {
  const trackers = obstacles.filter((o) => TIMED.has(o.tipo) || SWINGING.has(o.tipo)).map((o) => createMotionTracker(o));
  const ambient = [
    ...obstacles.filter((o) => AMBIENT[o.tipo]).map((o) => ({ obstacle: o, sound: AMBIENT[o.tipo], handle: null })),
    ...extraSources.map((source) => ({ obstacle: null, position: source.position, sound: source.sound, handle: null, range: 20 })),
  ];
  let lastT = null;

  const centerOf = (o, t) => {
    const first = o.bodies[0]?.name;
    return o.poseAt(t).get(first)?.position ?? { x: 0, y: 0, z: 0 };
  };

  function update(t, listener) {
    if (t === null) {
      // Sin hoyo en juego (sala, resultados): callados
      for (const a of ambient) a.handle?.stop();
      for (const a of ambient) a.handle = null;
      lastT = null;
      return;
    }
    // Saltos grandes de tiempo (cambio de hoyo, pestaña oculta): se reinicia sin sonar
    if (lastT !== null && t > lastT && t - lastT < 0.5) {
      for (const step of trackers) {
        const hit = step(lastT, t);
        if (hit) engine.play(hit.sound, { position: hit.position });
      }
    }
    lastT = t;
    // Continuos: los más cercanos
    const near = ambient
      .map((a) => {
        const p = a.obstacle ? centerOf(a.obstacle, t) : a.position;
        const on = !a.obstacle || a.obstacle.tipo !== 'ventilador' || fanIsOn(a.obstacle.params, t);
        return { a, p, d: Math.hypot(p.x - listener.x, p.y - listener.y, p.z - listener.z), on };
      })
      .filter((x) => x.on && x.d < (x.a.range ?? AMBIENT_RANGE))
      .sort((x, y) => x.d - y.d)
      .slice(0, MAX_AMBIENT);
    const keep = new Set(near.map((x) => x.a));
    for (const a of ambient) {
      if (!keep.has(a) && a.handle) {
        a.handle.stop();
        a.handle = null;
      }
    }
    for (const { a, p } of near) {
      a.handle ??= engine.loop(a.sound);
      a.handle.set({ volume: 1, rate: 1, position: p });
    }
  }

  function dispose() {
    for (const a of ambient) a.handle?.stop();
  }

  return { update, dispose };
}
