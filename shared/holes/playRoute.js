// Jugar una ruta de golpes en un hoyo, con la física y las reglas de verdad (sin red ni navegador).
// Movido desde scripts/holeRoutes.js en el prompt 26a: lo usan las pruebas (npm run test:holes) Y el servidor, que
// comprueba la ruta de prueba que guarda el editor. RAPIER se pasa como parámetro (como en createPhysics).
//
// Un golpe es { angulo, velocidad }: el ángulo como en npm run sim (0 = norte, en sentido horario, 90 = este) y la
// velocidad en m/s. En vez del ángulo puede llevar objetivo: un punto { x, z } en casillas, o 'hoyo': se apunta hacia allí
// desde donde esté la bola, como haría un jugador. Con objetivo 'hoyo' y sin velocidad, la del putt: 2 × √distancia.
// Cada golpe sale cuando la bola está parada (y no reapareciendo). Con momento: { periodo, desde, hasta }, además se
// espera a que el tiempo del hoyo (módulo periodo) esté entre desde y hasta. Con `en` (solo lo graba el editor) se espera
// a ese instante exacto del hoyo: así una ruta jugada en vivo con obstáculos móviles se repite igual.

import { buildCourse } from '../course/buildCourse.js';
import { createPhysics } from '../physics/createPhysics.js';
import { createHoleRules } from '../rules/holeRules.js';
import { TILE_SIZE, MAX_SHOT_SPEED } from '../constants.js';

const WAIT_LIMIT = 40; // s: como mucho, lo que se espera a que la bola se pare
const PUTT_FACTOR = 2; // el que mejor entra en los putts de la prueba A

export const directionOf = (angle) => {
  const r = (angle * Math.PI) / 180;
  return { x: Math.sin(r), z: -Math.cos(r) };
};

// ¿Es buen momento para este golpe? t: tiempo del hoyo
export function inMoment(golpe, t) {
  if (!golpe.momento) return true;
  const { periodo, desde, hasta } = golpe.momento;
  const phase = ((t % periodo) + periodo) % periodo;
  return phase >= desde && phase < hasta;
}

// Ángulo y velocidad de un golpe desde la posición de la bola: { angulo, velocidad }
export function aimShot(golpe, ball, course) {
  if (!golpe.objetivo) return { angulo: golpe.angulo, velocidad: golpe.velocidad };
  const target =
    golpe.objetivo === 'hoyo' ? course.hole.position : { x: golpe.objetivo.x * TILE_SIZE, z: golpe.objetivo.z * TILE_SIZE };
  const dx = target.x - ball.x;
  const dz = target.z - ball.z;
  const angulo = Math.round((((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360) * 10) / 10;
  const velocidad = golpe.velocidad ?? Math.min(PUTT_FACTOR * Math.sqrt(Math.hypot(dx, dz)), MAX_SHOT_SPEED);
  return { angulo, velocidad: Math.round(velocidad * 100) / 100 };
}

// Juega estos golpes desde la salida. Devuelve { shots: [{ golpe, end, where, out, events }], status, strokes, holedAt }
// (holedAt: golpe en que embocó, o null). `course`: el recorrido ya construido (si no, se construye aquí).
// wait: segundos de más que se espera con la bola parada antes de cada golpe (una ruta buena tiene que funcionar igual
// esperando un poco más o un poco menos).
export function playShotsWith(RAPIER, holeData, shots, { wait = 0, course = null } = {}) {
  course ??= buildCourse(holeData);
  const physics = createPhysics(RAPIER, course);
  const rules = createHoleRules(physics, course, holeData, { maxStrokes: 99 });
  rules.addPlayer('p1');
  rules.drainEvents();
  const dt = physics.params.PHYSICS_STEP;
  const player = () => rules.getPlayers()[0];
  const ready = () => {
    const b = physics.getBallState('p1');
    return !player().respawning && Boolean(b?.stopped);
  };
  const result = { shots: [], status: 'jugando', strokes: 0, holedAt: null };

  for (const golpe of shots) {
    for (let i = 0; i < WAIT_LIMIT / dt && player().status === 'jugando' && !ready(); i++) {
      rules.step(dt);
      rules.drainEvents();
    }
    if (player().status !== 'jugando') break;
    for (let i = 0; i < wait / dt; i++) {
      rules.step(dt);
      rules.drainEvents();
    }
    // golpe.en (prompt 26a, lo graba el editor al probar): el instante exacto del hoyo en que se dio el golpe
    for (let i = 0; golpe.en !== undefined && physics.time < golpe.en && i < 3600 / dt; i++) {
      rules.step(dt);
      rules.drainEvents();
    }
    for (let i = 0; i < WAIT_LIMIT / dt && !inMoment(golpe, physics.time); i++) {
      rules.step(dt);
      rules.drainEvents();
    }
    const aimed = aimShot(golpe, physics.getBallState('p1').position, course);
    rules.hit('p1', directionOf(aimed.angulo), aimed.velocidad);
    const events = [];
    let lastPosition = physics.getBallState('p1').position;
    for (let i = 0; i < WAIT_LIMIT / dt; i++) {
      rules.step(dt);
      for (const e of rules.drainEvents()) if (e.id === 'p1' && e.type !== 'golpe') events.push(e);
      const b = physics.getBallState('p1');
      if (b) lastPosition = b.position;
      if (player().status !== 'jugando') break;
      if (i > 10 && ready()) break;
    }
    const out = events.find((e) => e.type === 'fuera');
    const b = physics.getBallState('p1');
    result.shots.push({
      golpe: { ...golpe, ...aimed },
      end: b ? { ...b.position } : null,
      // Dónde se quedó o por dónde salió (antes de reaparecer)
      where: out ? { ...lastPosition } : b ? { ...b.position } : null,
      out: out ? out.reason : null,
      events: events.map((e) => e.type + (e.reason ? `:${e.reason}` : '')),
    });
    if (player().status === 'embocado') result.holedAt = result.shots.length;
  }
  result.status = player().status;
  result.strokes = player().strokes;
  physics.dispose();
  return result;
}
