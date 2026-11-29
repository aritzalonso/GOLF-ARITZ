// Pruebas del golpe CLÁSICO (prompt 19) en Node: client/classicStroke.js no usa el navegador.
// Uso: npm run test:stroke
//
// Un "gesto" es la posición vertical del ratón en el tiempo (píxeles acumulados; + = hacia ti). Se
// convierte en eventos de ratón en bruto (como los que da getCoalescedEvents) a una frecuencia de
// ratón (125 o 1000 Hz) y se entregan al módulo en tandas, una por fotograma, como hace el navegador
// a 30, 60 o 144 FPS. En cada fotograma, además, se "dibuja" (se lee la posición del palo).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { createClassicStroke } from '../client/classicStroke.js';
import { settings } from '../client/settings.js';
import { MAX_SHOT_SPEED } from '../shared/constants.js';

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// Gesto: tirar hacia ti `pull` px en `backMs`, quieto `holdMs` y empujar `push` px en `forwardMs`
function gesture({ pull, backMs, holdMs = 80, push, forwardMs }) {
  const end = backMs + holdMs + forwardMs;
  const position = (t) => {
    if (t <= backMs) return pull * smooth(t / backMs);
    if (t <= backMs + holdMs) return pull;
    return pull - push * smooth((t - backMs - holdMs) / forwardMs);
  };
  return { position, end };
}

// Juega un gesto: eventos del ratón a `mouseHz`, entregados por fotogramas a `fps`
function play(g, { mouseHz = 1000, fps = 60, start = 1000 } = {}) {
  const stroke = createClassicStroke({ params: settings, getMaxSpeed: () => MAX_SHOT_SPEED });
  stroke.begin(start);
  const step = 1000 / mouseHz;
  const events = [];
  let last = 0;
  for (let t = step; t <= g.end + 50; t += step) {
    const p = g.position(Math.min(t, g.end));
    events.push({ dy: p - last, t: start + t });
    last = p;
  }
  const frame = 1000 / fps;
  let drawn = 0;
  let i = 0;
  for (let ft = start + frame; i < events.length; ft += frame) {
    while (i < events.length && events[i].t <= ft) {
      stroke.move(events[i].dy, events[i].t);
      i++;
    }
    drawn = stroke.back; // "dibujar" no cambia nada
  }
  return { result: stroke.result, back: stroke.back, drawn };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const fast = gesture({ pull: 450, backMs: 350, push: 1100, forwardMs: 150 });
const gentle = gesture({ pull: 120, backMs: 300, push: 160, forwardMs: 320 });
const medium = gesture({ pull: 300, backMs: 350, push: 500, forwardMs: 260 }); // sin llegar al máximo

test('1. El mismo gesto a 30, 60 y 144 FPS da EXACTAMENTE la misma velocidad', () => {
  const problems = [];
  const info = [];
  for (const g of [fast, medium, gentle]) {
    const speeds = [30, 60, 144].map((fps) => play(g, { fps }).result?.speed);
    if (speeds.some((s) => s === undefined)) problems.push(`no golpea en algún caso: ${speeds}`);
    else if (new Set(speeds).size !== 1) problems.push(`velocidades distintas: ${speeds.join(' / ')}`);
    info.push(speeds[0]?.toFixed(4));
  }
  return { problems, info: `rápido ${info[0]}, medio ${info[1]} y suave ${info[2]} m/s, iguales a los tres FPS` };
});

test('2. Un gesto rápido llega al máximo; uno suave da un putt corto', () => {
  const a = play(fast).result;
  const b = play(gentle).result;
  const problems = [];
  if (!a || a.speed < MAX_SHOT_SPEED - 1e-9) problems.push(`rápido: ${a ? a.speed.toFixed(2) : 'no golpea'} m/s`);
  if (!b || b.speed > 2.5 || b.speed < 0.4) problems.push(`suave: ${b ? b.speed.toFixed(2) : 'no golpea'} m/s (se espera un putt de 0,4–2,5)`);
  return { problems, info: `rápido ${a?.percent} %, suave ${b?.speed.toFixed(2)} m/s (${b?.percent} %)` };
});

test('3. Soltar antes del contacto o el clic derecho cancelan (no hay golpe)', () => {
  const stroke = createClassicStroke({ params: settings, getMaxSpeed: () => MAX_SHOT_SPEED });
  stroke.begin(0);
  for (let t = 1; t <= 200; t++) stroke.move(2, t); // solo hacia atrás
  stroke.cancel();
  stroke.move(-500, 210); // aunque luego se empuje
  const problems = [];
  if (stroke.result) problems.push('golpea después de cancelar');
  if (stroke.active) problems.push('sigue activo');
  return { problems, info: 'cancelado' };
});

test('4. El palo no pasa del máximo hacia atrás', () => {
  const stroke = createClassicStroke({ params: settings, getMaxSpeed: () => MAX_SHOT_SPEED });
  stroke.begin(0);
  for (let t = 1; t <= 300; t++) stroke.move(20, t);
  const problems = [];
  if (stroke.back > settings.CLASSIC_MAX_BACK + 1e-9) problems.push(`llega a ${stroke.back.toFixed(3)} m`);
  return { problems, info: `${stroke.back.toFixed(2)} m (máximo ${settings.CLASSIC_MAX_BACK})` };
});

test('5. Un toque más lento que el mínimo no golpea (el palo se queda en la bola)', () => {
  const crawl = gesture({ pull: 10, backMs: 300, push: 40, forwardMs: 2000 });
  const r = play(crawl);
  const problems = [];
  if (r.result) problems.push(`golpea a ${r.result.speed.toFixed(3)} m/s`);
  if (r.back !== 0) problems.push(`el palo queda en ${r.back}`);
  return { problems, info: 'sin golpe' };
});

test('6. Ratón a 1000 Hz y a 125 Hz: la misma fuerza (±1 %)', () => {
  const problems = [];
  const info = [];
  for (const g of [fast, medium, gentle]) {
    const a = play(g, { mouseHz: 1000 }).result.speed;
    const b = play(g, { mouseHz: 125 }).result.speed;
    if (Math.abs(a - b) > 0.01 * a) problems.push(`${a.toFixed(3)} frente a ${b.toFixed(3)} m/s`);
    info.push(`${a.toFixed(3)} / ${b.toFixed(3)}`);
  }
  return { problems, info: info.join('; ') };
});

let failures = 0;
console.log();
for (const { name, fn } of tests) {
  let result;
  try {
    result = fn();
  } catch (error) {
    result = { problems: [`error: ${error.stack}`] };
  }
  const ok = result.problems.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${result.info ? `  (${result.info})` : ''}`);
  for (const problem of result.problems) console.log(`         - ${problem}`);
}
console.log(`\n${tests.length - failures} de ${tests.length} pruebas OK\n`);
process.exit(failures ? 1 : 0);
