// Pruebas de la colisión entre bolas (prompt 20), en Node (sin navegador).
// Uso: npm run test:collision   → OK o FALLO en cada prueba (código de salida 1 si falla alguna)
//
// Casi todas pasan en el laboratorio de física (hoyo 'lab'): pista de césped, carril de agua, cinta,
// cañón, portal y ascensor. En varias pruebas GHOST_CLEAR_DISTANCE se pone a 0 para colocar las bolas
// a mano: una bola colocada es fantasma hasta alejarse de donde aparece, y aquí interesa que ya sea
// sólida. Las pruebas 2 y 5 usan el valor de verdad (0,5 m).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { BALL_RADIUS, TILE_SIZE, MAX_SHOT_SPEED } from '../shared/constants.js';
import { createRandom } from '../shared/course/random.js';

await RAPIER.init();
const DT = 1 / 120;
const R = BALL_RADIUS;
const NORTH = { x: 0, z: -1 };
const courses = new Map();
const courseOf = (id) => {
  if (!courses.has(id)) courses.set(id, buildCourse(getHole(id)));
  return courses.get(id);
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dirTo = (a, b) => {
  const d = flat(a, b);
  return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
};
const at = (x, z, y = 0) => ({ x, y: y + R, z }); // centro de una bola apoyada (en metros)

// Un hoyo con jugadores (sin quitar las bolas de quien acaba) y la colisión como se pida
function scenario(holeId, ids, { collision = true, clear = null, resetPenalty = true } = {}) {
  const course = courseOf(holeId);
  const physics = createPhysics(RAPIER, course);
  if (clear !== null) physics.params.GHOST_CLEAR_DISTANCE = clear;
  const rules = createHoleRules(physics, course, getHole(holeId), { maxStrokes: 30, resetPenalty });
  for (const id of ids) rules.addPlayer(id);
  physics.setBallCollision(collision);
  const events = [];
  const ball = (id) => physics.getBallState(id);
  const player = (id) => rules.getPlayers().find((p) => p.id === id);
  // Avanza hasta `seconds` o hasta que until() sea true (se mira tras cada paso)
  function run(seconds, until = () => false, each = () => {}) {
    for (let t = 0; t < seconds; t += DT) {
      rules.step(DT);
      for (const event of rules.drainEvents()) events.push({ ...event, time: physics.time });
      each();
      if (until()) return true;
    }
    return false;
  }
  const stopped = (...list) => list.every((id) => ball(id)?.stopped);
  // Coloca la bola y da unos pasos para que se asiente (y, con clear 0, se vuelva sólida)
  function place(id, position) {
    physics.placeBall(id, position);
    run(0.05);
  }
  return { course, physics, rules, events, ball, player, run, stopped, place };
}

const results = [];
function check(name, problems, info = '') {
  results.push(problems.length === 0);
  console.log(`${problems.length === 0 ? 'OK   ' : 'FALLO'}  ${name}${info ? `\n       ${info}` : ''}`);
  for (const p of problems) console.log(`       - ${p}`);
}
const f2 = (v) => v.toFixed(2);

// --- 1. Una bola lanzada contra otra parada la mueve; sin colisión, la atraviesa ---
{
  const problems = [];
  const outcome = {};
  for (const collision of [true, false]) {
    const s = scenario('lab', ['a', 'b'], { collision, clear: 0 });
    s.place('b', at(0, -6));
    s.place('a', at(0, -1));
    const start = { ...s.ball('b').position };
    if (collision && s.ball('b').ghost) problems.push('la bola b debería ser sólida (GHOST_CLEAR_DISTANCE 0)');
    s.rules.hit('a', NORTH, 5);
    let aSpeedAfter = null;
    s.run(15, () => s.stopped('a', 'b'), () => {
      if (aSpeedAfter === null && s.events.some((e) => e.type === 'choqueBolas')) aSpeedAfter = s.ball('a').speed;
    });
    outcome[collision] = { moved: dist(start, s.ball('b').position), a: s.ball('a').position, aSpeedAfter, events: s.events };
    s.physics.dispose();
  }
  const on = outcome[true];
  const off = outcome[false];
  if (on.moved < 1) problems.push(`con colisión la bola parada se ha movido ${f2(on.moved)} m (debería > 1 m)`);
  if (!on.events.some((e) => e.type === 'choqueBolas')) problems.push('con colisión no ha llegado el evento choqueBolas');
  if (!on.events.some((e) => e.type === 'empujada' && e.id === 'b' && e.por === 'a')) problems.push('falta el evento empujada (b por a)');
  if (on.aSpeedAfter === null || on.aSpeedAfter > 1.5) problems.push(`la lanzada debería frenar casi en seco (va a ${on.aSpeedAfter} m/s tras el choque)`);
  if (off.moved !== 0) problems.push(`sin colisión la bola parada se ha movido ${off.moved} m`);
  if (off.a.z > -6.5) problems.push(`sin colisión la lanzada debería pasar de largo (acaba en z = ${f2(off.a.z)})`);
  if (off.events.some((e) => e.type === 'choqueBolas' || e.type === 'empujada')) problems.push('sin colisión no debería haber choques');
  const hitEvent = on.events.find((e) => e.type === 'choqueBolas');
  check('1. Una bola lanzada contra otra parada la mueve (y frena); sin colisión, la atraviesa', problems,
    `con colisión: la parada se mueve ${f2(on.moved)} m, choque a ${hitEvent?.fuerza} m/s, la lanzada sale a ${f2(on.aSpeedAfter ?? NaN)} m/s; sin colisión la lanzada llega a z = ${f2(off.a.z)}`);
}

// --- 2. Dos bolas en la salida: no salen disparadas y se vuelven sólidas al separarse ---
{
  const problems = [];
  const s = scenario('lab', ['a', 'b'], { collision: true }); // las dos en el mismo punto
  let maxSpeed = 0;
  s.run(1, () => false, () => (maxSpeed = Math.max(maxSpeed, s.ball('a').speed, s.ball('b').speed)));
  if (maxSpeed > 0.5) problems.push(`en la salida han llegado a ${f2(maxSpeed)} m/s`);
  if (!s.ball('a').ghost || !s.ball('b').ghost) problems.push('en la salida, una encima de otra, tienen que ser fantasma');
  s.rules.hit('a', NORTH, 6);
  s.rules.hit('b', NORTH, 3);
  s.run(15, () => s.stopped('a', 'b'), () => (maxSpeed = Math.max(maxSpeed, s.ball('b').speed)));
  if (maxSpeed > 3.05) problems.push(`la bola b ha llegado a ${f2(maxSpeed)} m/s (golpeada a 3)`);
  if (s.ball('a').ghost || s.ball('b').ghost) problems.push(`al separarse tienen que ser sólidas (a: ${s.ball('a').ghost}, b: ${s.ball('b').ghost})`);
  if (s.events.some((e) => e.type === 'choqueBolas')) problems.push('no deberían chocar al salir juntas');
  check('2. Dos bolas en la salida: no salen disparadas y se vuelven sólidas al separarse', problems,
    `separadas ${f2(flat(s.ball('a').position, s.ball('b').position))} m, las dos sólidas`);
  s.physics.dispose();
}

// --- 3. Una bola parada tirada al agua por otra vuelve a donde estaba, sin penalización ---
{
  const problems = [];
  const X = 40 * TILE_SIZE; // carril del agua: suelo, suelo, agua, agua…
  const s = scenario('lab', ['a', 'b'], { collision: true, clear: 0, resetPenalty: true });
  s.place('b', at(X, -2.65));
  s.place('a', at(X, -0.4));
  const rest = { ...s.ball('b').position };
  s.rules.hit('a', NORTH, 3.5);
  s.run(8, () => s.events.some((e) => e.type === 'reaparecida' && e.id === 'b') && s.stopped('b'));
  const out = s.events.find((e) => e.type === 'fuera' && e.id === 'b');
  const back = s.events.find((e) => e.type === 'reaparecida' && e.id === 'b');
  if (!out) problems.push('la bola parada no ha acabado en el agua');
  else {
    if (!out.empujada) problems.push('el "fuera" de la empujada tiene que llevar empujada: true');
    if (out.penalty) problems.push('la empujada no tiene penalización aunque esté activada');
  }
  if (!back) problems.push('la bola empujada no ha reaparecido');
  else if (dist(s.ball('b').position, rest) > 0.01) problems.push(`reaparece a ${f2(dist(s.ball('b').position, rest))} m de donde estaba parada`);
  if (s.player('b').strokes !== 0) problems.push(`la empujada tiene ${s.player('b').strokes} golpes (debería 0)`);
  if (s.player('a').strokes < 1) problems.push('el golpe del que tira tiene que contar');
  check('3. Una bola parada tirada al agua por otra vuelve a donde estaba, sin penalización', problems,
    `motivo: ${out?.reason}; golpes: a ${s.player('a').strokes} (su golpe${s.player('a').strokes > 1 ? ' y su caída al agua' : ''}), b ${s.player('b').strokes}`);
  s.physics.dispose();
}

// --- 4. Una bola embocada, o dentro de un cañón, no choca ---
{
  const problems = [];
  // Embocada: b en la copa del laboratorio; a entra después por el mismo sitio
  const s = scenario('lab', ['a', 'b'], { collision: true, clear: 0 });
  const hole = s.course.hole.position;
  s.physics.dropBall('b', { x: hole.x, y: hole.y + 0.3, z: hole.z });
  s.run(3, () => s.ball('b').holed);
  if (!s.ball('b').holed) problems.push('no se ha podido embocar la bola b');
  if (!s.ball('b').ghost) problems.push('la embocada tiene que ser fantasma');
  s.physics.dropBall('a', { x: hole.x, y: hole.y + 0.3, z: hole.z });
  s.run(3, () => s.ball('a').holed);
  if (!s.ball('a').holed) problems.push('la segunda bola no ha embocado (¿ha chocado con la embocada?)');
  if (s.events.some((e) => e.type === 'choqueBolas')) problems.push('ha habido un choque con la embocada');
  s.physics.dispose();
  // Cañón: a entra en el cañón; mientras está dentro, b llega a la boca
  const X = 38 * TILE_SIZE;
  const c = scenario('lab', ['a', 'b'], { collision: true, clear: 0 });
  c.place('a', at(X, -0.2));
  c.rules.hit('a', NORTH, 3);
  const captured = c.run(4, () => c.ball('a').hidden);
  if (!captured) problems.push('la bola a no ha entrado en el cañón');
  c.place('b', at(X + 0.05, 0.6));
  c.rules.hit('b', NORTH, 3);
  c.run(2);
  if (c.events.some((e) => e.type === 'choqueBolas')) problems.push('ha habido un choque con la bola de dentro del cañón');
  check('4. Una bola embocada, o dentro de un cañón, no choca con otra', problems);
  c.physics.dispose();
}

// --- 5. Al salir de un portal o de un cañón, la bola empieza fantasma ---
{
  const problems = [];
  const info = [];
  for (const [name, x, speed] of [['portal', 36, 5], ['cañón', 38, 3]]) {
    const s = scenario('lab', ['a'], { collision: true });
    s.place('a', at(x * TILE_SIZE, 0.6));
    s.rules.hit('a', NORTH, speed);
    let solidBefore = false;
    let ghostAfter = null;
    let lastTp = s.ball('a').teleports;
    let wasHidden = false;
    s.run(6, () => ghostAfter !== null, () => {
      const b = s.ball('a');
      if (!b) return;
      const exited = name === 'portal' ? b.teleports !== lastTp : wasHidden && !b.hidden;
      if (!exited && !b.hidden && !b.ghost) solidBefore = true;
      if (exited) ghostAfter = b.ghost;
      lastTp = b.teleports;
      wasHidden = b.hidden;
    });
    if (!solidBefore) problems.push(`${name}: antes de entrar la bola tenía que ser ya sólida`);
    if (ghostAfter !== true) problems.push(`${name}: al salir tiene que ser fantasma (es ${ghostAfter})`);
    // Y se vuelve sólida al alejarse
    s.run(6, () => !s.ball('a')?.ghost);
    if (s.ball('a')?.ghost) problems.push(`${name}: tras salir no ha vuelto a ser sólida`);
    info.push(`${name}: fantasma al salir y sólida a los ${f2(GHOST(s))} m`);
    s.physics.dispose();
  }
  check('5. Al salir de un portal o de un cañón, la bola empieza fantasma', problems, info.join('; '));
}
function GHOST(s) {
  return s.physics.params.GHOST_CLEAR_DISTANCE;
}

// --- 6. Determinismo: 8 bolas, mismos golpes, mismo resultado exacto ---
{
  const problems = [];
  const ids = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
  function play() {
    const s = scenario('lab', ids, { collision: true, clear: 0 });
    ids.forEach((id, k) => s.place(id, at(-0.7 + 0.2 * k, -2 - 0.9 * k)));
    const random = createRandom(2020);
    let choques = 0;
    for (let round = 0; round < 3; round++) {
      for (const id of ids) {
        const angle = (random() - 0.5) * 0.5;
        s.rules.hit(id, { x: Math.sin(angle), z: -Math.cos(angle) }, 2 + random() * 5);
        s.run(0.25);
      }
      s.run(20, () => s.stopped(...ids));
    }
    choques = s.events.filter((e) => e.type === 'choqueBolas').length;
    const state = JSON.stringify(s.physics.getState().map((b) => [b.id, b.position, b.rotation, b.stopped]));
    s.physics.dispose();
    return { state, choques };
  }
  const one = play();
  const two = play();
  if (one.state !== two.state) problems.push('las dos partidas acaban distintas');
  if (one.choques === 0) problems.push('no ha habido ningún choque (la prueba no comprueba nada)');
  check('6. Determinismo: 8 bolas con los mismos golpes acaban exactamente igual', problems, `${one.choques} choques en cada partida`);
}

// --- 7. Dos bolas una encima de otra se separan solas ---
{
  const problems = [];
  const s = scenario('lab', ['a', 'b'], { collision: true, clear: 0 });
  s.place('b', at(0, -4));
  const below = s.ball('b').position;
  s.physics.dropBall('a', { x: below.x, y: below.y + 2 * R + 0.01, z: below.z });
  const done = s.run(10, () => s.stopped('a', 'b'));
  const a = s.ball('a').position;
  const b = s.ball('b').position;
  if (!done) problems.push('no se han parado las dos en 10 s');
  if (Math.abs(a.y - b.y) > 0.01) problems.push(`no han quedado las dos en el suelo (diferencia de altura ${f2(a.y - b.y)} m)`);
  if (flat(a, b) < 2 * R - 0.005) problems.push(`siguen metidas una en otra (${f2(flat(a, b))} m)`);
  check('7. Dos bolas una encima de otra se separan solas y se paran', problems, `separadas ${f2(flat(a, b))} m`);
  s.physics.dispose();
}

// --- 8. Plataforma (ascensor) y cinta ---
{
  const problems = [];
  // Ascensor del laboratorio: b parada encima cuando está abajo; a le da desde el suelo de al lado
  const s = scenario('lab', ['a', 'b'], { collision: true, clear: 0 });
  const lift = s.course.obstacles.find((o) => o.tipo === 'plataforma' && o.params.destino?.nivel === 2);
  const body = lift.bodies.find((b) => b.movil).name;
  const liftY = (t) => lift.poseAt(t).get(body).position.y;
  // b cae sobre la losa abajo (de 0 a 2 s está quieto abajo), sube y baja con él; en la siguiente
  // parada abajo (t = 10 s), a le da desde el suelo de al lado
  const top = lift.poseAt(0).get(body).position;
  s.physics.dropBall('b', { x: top.x, y: top.y + 0.4, z: top.z });
  s.run(2, () => s.ball('b').stopped);
  s.run(12, () => s.physics.time >= 10);
  if (Math.abs(liftY(s.physics.time) - top.y) > 1e-3) problems.push('el ascensor no está abajo');
  s.place('a', at(top.x, top.z + 1.4));
  const anchored = s.physics.anchorOf('b') !== null;
  if (!anchored) problems.push('la bola b no ha quedado apoyada en el ascensor');
  s.rules.hit('a', NORTH, 2.5);
  const ok = s.run(15, () => s.stopped('a') && s.ball('b')?.stopped && s.events.some((e) => e.type === 'empujada'));
  if (!s.events.some((e) => e.type === 'empujada' && e.id === 'b')) problems.push('la bola del ascensor no se ha enterado del golpe');
  if (!ok) problems.push('no se han vuelto a parar');
  // Si sigue en el ascensor, tiene que subir con él
  const onLift = s.physics.anchorOf('b') !== null;
  const yBefore = s.ball('b').position.y;
  s.run(10, () => s.ball('b').position.y > yBefore + 0.5);
  const rose = s.ball('b').position.y - yBefore;
  if (onLift && rose < 0.5) problems.push(`sigue en el ascensor pero no sube con él (${f2(rose)} m)`);
  s.physics.dispose();
  // Cinta del laboratorio: a encima de la cinta, b parada justo a la salida
  const X = 32 * TILE_SIZE;
  const c = scenario('lab', ['a', 'b'], { collision: true, clear: 0 });
  c.place('b', at(X, -7.4));
  c.place('a', at(X, -3.6));
  const bStart = { ...c.ball('b').position };
  const free = c.run(12, () => c.stopped('a', 'b'));
  if (!free) problems.push(`con la cinta las bolas no se paran (a: ${c.ball('a').stopped}, b: ${c.ball('b').stopped})`);
  if (dist(bStart, c.ball('b').position) < 0.05) problems.push('la bola de la cinta no ha movido a la de la salida');
  check('8. Ascensor y cinta siguen funcionando con dos bolas', problems,
    `ascensor: ${onLift ? `b sigue encima y sube ${f2(rose)} m` : 'b se ha bajado del ascensor'}; cinta: b se mueve ${f2(dist(bStart, c.ball('b').position))} m`);
  c.physics.dispose();
}

// --- 9. Coste de la física por paso (información) ---
{
  const ids8 = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
  function measure(ids, collision) {
    const s = scenario('hole01', ids, { collision });
    const random = createRandom(7);
    let steps = 0;
    let ms = 0;
    for (let i = 0; i < 2400; i++) {
      for (const id of ids) {
        if (s.ball(id)?.stopped && s.player(id).status === 'jugando') {
          const a = random() * Math.PI * 2;
          s.rules.hit(id, { x: Math.sin(a), z: -Math.cos(a) }, 2 + random() * (MAX_SHOT_SPEED - 2));
        }
      }
      const t0 = performance.now();
      s.rules.step(DT);
      ms += performance.now() - t0;
      steps++;
      s.rules.drainEvents();
    }
    s.physics.dispose();
    return ms / steps;
  }
  measure(['p1'], false); // calentamiento
  const one = measure(['p1'], false);
  const eightOff = measure(ids8, false);
  const eightOn = measure(ids8, true);
  check('9. Coste de la física por paso (hole01, 20 s de juego)', [],
    `1 bola: ${one.toFixed(3)} ms · 8 sin colisión: ${eightOff.toFixed(3)} ms · 8 con colisión: ${eightOn.toFixed(3)} ms (presupuesto: 8,3 ms por paso a 120/s)`);
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} de ${results.length} pruebas OK`);
process.exit(failed ? 1 : 0);
