// Herramientas para validar un hoyo jugándolo en Node (física + reglas, como el servidor).
// Las usa scripts/testHoles.js (npm run test:holes).
//
// Un golpe es { angulo, velocidad }: el ángulo como en npm run sim (0 = norte, en sentido
// horario, 90 = este) y la velocidad en m/s. En vez del ángulo puede llevar objetivo: un punto
// { x, z } en casillas, o 'hoyo': se apunta hacia allí desde donde esté la bola, como haría un
// jugador (así la ruta no depende de que la bola quede en el milímetro exacto). Con objetivo
// 'hoyo' y sin velocidad, la del putt: PUTT_FACTOR × √distancia.
// Cada golpe sale cuando la bola está parada (y no reapareciendo), igual que haría un jugador.
// Los obstáculos se mueven con el tiempo del hoyo. Con momento: { periodo, desde, hasta }, además
// se espera a que el tiempo del hoyo (módulo periodo) esté entre desde y hasta: el jugador espera
// a que el molino, la puerta o el ascensor estén como quiere.

import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { createRandom } from '../shared/course/random.js';
import { TILE_SIZE, RAMP_RISE, MAX_SHOT_SPEED, CUP_RADIUS, CUP_DEPTH } from '../shared/constants.js';

await RAPIER.init();

const WAIT_LIMIT = 40; // s: como mucho, lo que se espera a que la bola se pare
const courses = new Map(); // los recorridos construidos, uno por hoyo (construirlos tarda)
const courseOf = (holeData) => {
  if (!courses.has(holeData.id)) courses.set(holeData.id, buildCourse(holeData));
  return courses.get(holeData.id);
};

export const directionOf = (angle) => {
  const r = (angle * Math.PI) / 180;
  return { x: Math.sin(r), z: -Math.cos(r) };
};
export const percentOf = (speed) => Math.round((speed / MAX_SHOT_SPEED) * 100);

// ¿Tiene el hoyo obstáculos que se mueven? (entonces el momento del golpe importa)
export const hasMovingObstacles = (holeData) => courseOf(holeData).obstacles.some((o) => o.bodies.some((b) => b.movil));

// ¿Es buen momento para este golpe? t: tiempo del hoyo
export function inMoment(golpe, t) {
  if (!golpe.momento) return true;
  const { periodo, desde, hasta } = golpe.momento;
  const phase = ((t % periodo) + periodo) % periodo;
  return phase >= desde && phase < hasta;
}

const PUTT_FACTOR = 2; // el que mejor entra en los putts de la prueba A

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

// Casilla de un punto del mundo: { x, z, nivel }
export function tileOf(p) {
  return { x: Math.round(p.x / TILE_SIZE), z: Math.round(p.z / TILE_SIZE), nivel: Math.round((p.y - 0.1) / RAMP_RISE) };
}
const inZone = (p, zone) => {
  const t = tileOf(p);
  const [x0, x1] = [Math.min(zone.x0, zone.x1), Math.max(zone.x0, zone.x1)];
  const [z0, z1] = [Math.min(zone.z0, zone.z1), Math.max(zone.z0, zone.z1)];
  return t.x >= x0 && t.x <= x1 && t.z >= z0 && t.z <= z1 && (zone.nivel === undefined || t.nivel === zone.nivel);
};

// Juega estos golpes desde la salida. Devuelve { shots: [{ golpe, end, events, out }], status,
// strokes, holedAt (golpe en que embocó, o null) }
// wait: segundos de más que se espera con la bola ya parada antes de cada golpe. Un jugador nunca
// golpea en el mismo instante, y una bola que lleva un rato quieta no arranca EXACTAMENTE igual
// (Rapier recuerda las fuerzas de contacto de los pasos anteriores): una ruta buena tiene que
// funcionar igual esperando un poco más o un poco menos.
export function playShots(holeData, shots, { wait = 0 } = {}) {
  const course = courseOf(holeData);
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

// Texto de un golpe jugado, para las trazas: "0° 6.5 m/s (65 %) → casilla (0, -3) n2"
export function describeShot({ golpe, end, where, out, events }) {
  const p = out ? where : end;
  const t = p ? tileOf(p) : null;
  const place = t ? `casilla (${t.x}, ${t.z}) nivel ${t.nivel}` : '—';
  const extra = out ? `FUERA (${out}) desde ${place}` : events.includes('embocada') ? '¡EMBOCADA!' : place;
  const aim = golpe.objetivo === 'hoyo' ? ' (al hoyo)' : golpe.objetivo ? ` (hacia la casilla ${golpe.objetivo.x}, ${golpe.objetivo.z})` : '';
  return `${golpe.angulo}°${aim} ${golpe.velocidad} m/s (${percentOf(golpe.velocidad)} %) → ${extra}`;
}

// Ventana de fuerza de un salto: se juegan los golpes anteriores y luego ese golpe con cada fuerza
// del 1 al 100 %. "Funciona" si la bola se para dentro de la zona sin salir fuera. Devuelve el
// tramo seguido de fuerzas que funcionan alrededor de la de la ruta: { from, to, width, ok[] }
export function jumpWindow(holeData, shots, index) {
  const shot = shots[index];
  // La fuerza "de la ruta" del salto (si apunta a un objetivo, la velocidad es la suya igualmente)
  const ok = [];
  for (let f = 1; f <= 100; f++) {
    const trial = [...shots.slice(0, index), { ...shot, velocidad: (f / 100) * MAX_SHOT_SPEED }];
    const played = playShots(holeData, trial);
    const last = played.shots[index];
    // Vale si se para en la zona… o si emboca con ese mismo golpe (prompt 16b: un salto que cae en
    // el verde y entra en la copa no es un fallo)
    ok[f] = Boolean(last && !last.out && ((last.end && inZone(last.end, shot.salto.zona)) || played.holedAt === index + 1));
  }
  const center = percentOf(shot.velocidad);
  if (!ok[center]) return { from: null, to: null, width: 0, center, ok };
  let from = center;
  let to = center;
  while (from > 1 && ok[from - 1]) from--;
  while (to < 100 && ok[to + 1]) to++;
  return { from, to, width: to - from + 1, center, ok };
}

// Atajos: muchos golpes al azar desde la salida (siempre los mismos: semilla fija). Devuelve los
// que embocan de un golpe y no están en ningún atajo declarado en el hoyo
export function randomHoleInOnes(holeData, count = 400) {
  const random = createRandom(0x5a1d);
  const found = [];
  for (let k = 0; k < count; k++) {
    const angulo = Math.round(random() * 3600) / 10;
    const fuerza = Math.round(5 + random() * 95);
    const golpe = { angulo, velocidad: (fuerza / 100) * MAX_SHOT_SPEED };
    if (playShots(holeData, [golpe]).holedAt !== 1) continue;
    const intended = (holeData.atajos ?? []).some(
      (a) => angulo >= a.angulo[0] && angulo <= a.angulo[1] && fuerza >= a.fuerza[0] && fuerza <= a.fuerza[1],
    );
    if (!intended) found.push({ angulo, fuerza });
  }
  return found;
}

// Botes de una bola que rueda: se coloca en start (punto del suelo), se golpea en la dirección
// dir ({ x, z }) a esa velocidad y se cuentan sus botes hasta que se para (shotStats: despegues de
// al menos 25 ms tras un toque breve). Una bola que rueda por piezas bien unidas no bota nunca.
export function rollingBounces(holeData, start, dir, speed) {
  const course = courseOf(holeData);
  const physics = createPhysics(RAPIER, course);
  const dt = physics.params.PHYSICS_STEP;
  physics.addBall('b', { x: start.x, y: start.y + 0.1, z: start.z });
  for (let i = 0; i < 30; i++) physics.step(dt);
  physics.hit('b', dir, speed);
  for (let i = 0; i < WAIT_LIMIT / dt; i++) {
    physics.step(dt);
    if (physics.getBallState('b')?.stopped) break;
  }
  const bounces = physics.getShotStats('b')?.bounces ?? 0;
  physics.dispose();
  return bounces;
}

// --- B. ¿Se puede embocar? (la usa test:holes y test:shift) ---
const TERRAIN_GAP = 0.05; // el terreno, al menos 5 cm por debajo del fondo de la copa
export function cupReachable(holeData) {
  const course = courseOf(holeData);
  const physics = createPhysics(RAPIER, course);
  const cup = course.hole.position;
  const bottom = cup.y - CUP_DEPTH;
  const problems = [];
  const dt = physics.params.PHYSICS_STEP;
  physics.step(dt); // Rapier prepara las consultas (rayos, formas) en el primer paso
  // Los obstáculos se mueven: se mira en varios momentos (cada medio segundo durante 8 s)
  for (let sample = 0; sample < 16; sample++) {
    // Rayos verticales dentro del agujero: lo primero que tocan tiene que ser la copa
    for (const r of [0, 0.08, CUP_RADIUS - 0.03]) {
      for (let k = 0; k < (r ? 8 : 1); k++) {
        const angle = (k / 8) * Math.PI * 2;
        const x = cup.x + Math.cos(angle) * r;
        const z = cup.z + Math.sin(angle) * r;
        const hit = physics.query.ray({ x, y: cup.y + 2, z }, { x: 0, y: -1, z: 0 }, 3);
        if (!hit || hit.tag !== 'copa' || hit.obstacle) {
          problems.push(`t=${(sample * 0.5).toFixed(1)} s: un rayo en (${x.toFixed(2)}, ${z.toFixed(2)}) toca ${hit ? `'${hit.tag}'${hit.obstacle ? ' (obstáculo)' : ''}` : 'nada'} en vez de la copa`);
        }
        // Debajo del fondo de la copa: el terreno, a una distancia prudente
        const below = physics.query.ray({ x, y: bottom - 0.001, z }, { x: 0, y: -1, z: 0 }, TERRAIN_GAP);
        if (below) problems.push(`'${below.tag}' a menos de ${TERRAIN_GAP * 100} cm por debajo del fondo de la copa (en (${x.toFixed(2)}, ${z.toFixed(2)}))`);
      }
    }
    // Nada se mete en el agujero ni justo encima (hasta 40 cm), salvo la propia copa
    const intruders = physics.query
      .inCylinder({ x: cup.x, y: cup.y + 0.2, z: cup.z }, CUP_RADIUS - 0.01, 0.19)
      .filter((c) => c.tag !== 'copa' && c.tag !== 'suelo');
    const intrudersBelow = physics.query
      .inCylinder({ x: cup.x, y: bottom + CUP_DEPTH / 2, z: cup.z }, CUP_RADIUS - 0.01, CUP_DEPTH / 2 - 0.01)
      .filter((c) => c.tag !== 'copa');
    for (const c of [...intruders, ...intrudersBelow]) problems.push(`t=${(sample * 0.5).toFixed(1)} s: '${c.tag}'${c.obstacle ? ' (obstáculo)' : ''} se mete en el agujero`);
    for (let i = 0; i < 60; i++) physics.step(dt);
  }
  // El sensor tiene que estar en el fondo: una bola dejada caer en el centro se emboca
  physics.addBall('b', { x: cup.x, y: cup.y + 0.3, z: cup.z });
  physics.dropBall('b', { x: cup.x, y: cup.y + 0.3, z: cup.z });
  let holed = false;
  for (let i = 0; i < 240 && !holed; i++) {
    physics.step(dt);
    holed = physics.drainEvents().some((e) => e.type === 'embocada');
  }
  if (!holed) problems.push('una bola dejada caer en el centro de la copa no se emboca (¿sensor?)');
  physics.dispose();
  return { problems: [...new Set(problems)].slice(0, 6), info: holed ? 'copa despejada, sensor en el fondo' : '' };
}

