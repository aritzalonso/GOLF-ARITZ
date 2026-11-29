// Pruebas del sonido (prompt 21), en Node (sin navegador ni altavoces). Uso: npm run test:audio
// 1. Cada evento del servidor dispara su sonido (tabla de client/audio/gameSounds.js), con eventos de
//    verdad sacados de partidas simuladas.
// 2. Todos los sonidos del catálogo se generan sin NaN, con pico ≤ 1 y su duración.
// 3. El límite de voces (24) se respeta y corta las que menos importan.
// 4. Sin Web Audio (como en Node), el motor no da errores; con un Web Audio falso, nunca pasa de 24 voces.
// 5. El evento 'rebote' se limita: por bola, nunca dos en menos de 80 ms ni más de 8 en un segundo.
// 6. Escuchar los eventos no cambia la simulación: el mismo golpe acaba en el mismo sitio bit a bit.
// 7. La música de cada tema se compone (notas dentro del rango y bucle de 16 compases).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import RAPIER from '@dimforge/rapier3d-compat';
import { buildCourse } from '../shared/course/buildCourse.js';
import { createPhysics } from '../shared/physics/createPhysics.js';
import { createHoleRules } from '../shared/rules/holeRules.js';
import { getHole } from '../shared/holes/index.js';
import { BALL_RADIUS, TILE_SIZE, BOUNCE_EVENT_COOLDOWN, BOUNCE_EVENT_MAX } from '../shared/constants.js';
import { soundsForEvent } from '../client/audio/gameSounds.js';
import { SOUND_IDS, VARIANTS, generateSound, soundInfo, SOUND_SETTINGS, SAMPLE_RATE } from '../client/audio/sounds.js';
import { createVoicePool, MAX_VOICES } from '../client/audio/voices.js';
import { createAudioEngine } from '../client/audio/engine.js';
import { composeTheme, MUSIC_THEMES } from '../client/audio/music.js';

await RAPIER.init();
const DT = 1 / 120;
const results = [];
function check(name, problems, info = '') {
  results.push(problems.length === 0);
  console.log(`${problems.length ? 'FALLO' : 'OK   '}  ${name}${info ? `\n       ${info}` : ''}`);
  for (const p of problems.slice(0, 8)) console.log(`       - ${p}`);
}

// Una partida simulada: golpes y los eventos que salen (como los recibiría el cliente)
function simulate(holeId, shots, { collision = false, seconds = 12, params = {} } = {}) {
  const course = buildCourse(getHole(holeId));
  const physics = createPhysics(RAPIER, course);
  const rules = createHoleRules(physics, course, getHole(holeId), { maxStrokes: 30 });
  const ids = [...new Set(shots.map((s) => s.id))];
  for (const id of ids) rules.addPlayer(id);
  Object.assign(physics.params, params);
  physics.setBallCollision(collision);
  const events = [];
  for (const shot of shots) {
    if (shot.place) physics.placeBall(shot.id, shot.place);
    if (shot.drop) physics.dropBall(shot.id, shot.drop);
    for (let i = 0; i < 3; i++) rules.step(DT);
    if (shot.dir) rules.hit(shot.id, shot.dir, shot.speed);
    for (let t = 0; t < (shot.wait ?? seconds); t += DT) {
      rules.step(DT);
      for (const e of rules.drainEvents()) events.push({ ...e, time: physics.time });
    }
  }
  const final = physics.getState().map((b) => [b.id, b.position]);
  physics.dispose();
  return { events, final, course };
}
const at = (x, z, y = 0) => ({ x, y: y + BALL_RADIUS, z });
const N = { x: 0, z: -1 };

// --- 1. Cada evento dispara su sonido ---
{
  const problems = [];
  // Eventos de verdad: rebotes de pared y suelo (laboratorio), agua, cañón, portal, seta, trampolín,
  // acelerador, ventilador, embocada, fuera y reaparecer, choque de bolas
  const lab = 'lab';
  const runs = [
    simulate(lab, [{ id: 'a', place: at(20, -6), dir: { x: 1, z: 0 }, speed: 8, wait: 3 }]), // paredes
    simulate(lab, [{ id: 'a', drop: { x: 36, y: 3.5, z: -4 }, wait: 4 }]), // caída sobre la goma de la plataforma
    simulate(lab, [{ id: 'a', place: at(40 * TILE_SIZE, -0.4), dir: N, speed: 4, wait: 3 }]), // agua
    simulate(lab, [{ id: 'a', place: at(40 * TILE_SIZE, -0.4), dir: N, speed: 9, wait: 3 }]), // rebote rasante
    simulate(lab, [{ id: 'a', place: at(38 * TILE_SIZE, -0.2), dir: N, speed: 3, wait: 6 }]), // cañón
    simulate(lab, [{ id: 'a', place: at(36 * TILE_SIZE, 0.6), dir: N, speed: 5, wait: 3 }]), // portal
    simulate(lab, [{ id: 'a', place: at(28 * TILE_SIZE, 0.6), dir: N, speed: 5, wait: 3 }]), // seta
    simulate(lab, [{ id: 'a', place: at(30 * TILE_SIZE, 0.6), dir: N, speed: 5, wait: 4 }]), // trampolín
    simulate(lab, [{ id: 'a', place: at(26 * TILE_SIZE, 0.6), dir: N, speed: 4, wait: 3 }]), // acelerador
    simulate(lab, [{ id: 'a', place: at(34 * TILE_SIZE - 0.3, -6), wait: 8 }]), // ventilador (lo despierta el viento)
    simulate(lab, [{ id: 'a', drop: { x: 28, y: 0.5, z: -12 }, wait: 2 }]), // embocada (el hoyo del laboratorio)
    simulate(lab, [{ id: 'a', place: at(0, -1), dir: { x: 1, z: 0 }, speed: 0.01, wait: 0.2 }, { id: 'a', drop: { x: 0, y: 1, z: 30 }, wait: 3 }]), // fuera
    simulate(lab, [
      { id: 'b', place: at(0, -6), wait: 0.2 },
      { id: 'a', place: at(0, -1), dir: N, speed: 5, wait: 3 },
    ], { collision: true, params: { GHOST_CLEAR_DISTANCE: 0 } }),
  ];
  // Una tabla de obstáculos para los que necesitan saber su aspecto (catapulta)
  const ctxFor = (course) => ({
    myId: 'a',
    ballPosition: () => ({ x: 0, y: 0, z: 0 }),
    holePosition: course.hole?.position ?? null,
    obstacle: (id) => course.obstacles.find((o) => o.id === id),
  });
  const seen = new Map(); // tipo de evento (con detalle) → sonidos
  for (const run of runs) {
    for (const event of run.events) {
      const key = event.type === 'obstaculo' ? `obstaculo:${event.tipo}:${event.accion}` : event.type === 'rebote' ? `rebote:${event.tipo}:${event.superficie}` : event.type;
      const list = soundsForEvent(event, ctxFor(run.course));
      // Los que no suenan a propósito: tu propio golpe (suena al soltar el palo, sin esperar a la red),
      // la parada, el empujón (suena el choque de bolas) y el máximo / tiempo
      if (['golpe', 'empujada', 'parada', 'maximo', 'tiempo'].includes(event.type)) continue;
      if (list.length === 0) problems.push(`${key} no tiene sonido`);
      for (const s of list) {
        if (!SOUND_SETTINGS[s.id]) problems.push(`${key} → sonido desconocido "${s.id}"`);
        if (!(s.volume > 0 && s.volume <= 1)) problems.push(`${key} → volumen ${s.volume}`);
      }
      if (!seen.has(key)) seen.set(key, list.map((s) => s.id).join('+'));
    }
  }
  // Los demás golpean: su golpe sí suena (con la fuerza)
  const otherShot = soundsForEvent({ type: 'golpe', id: 'b', velocidad: 9 }, { myId: 'a', ballPosition: () => null });
  if (otherShot[0]?.id !== 'golpe' || otherShot[0].volume < 0.9) problems.push('el golpe de otro jugador no suena (o suena flojo a 9 m/s)');
  seen.set('golpe (de otro)', 'golpe');
  // Un hoyo en uno lleva fanfarria
  const ace = soundsForEvent({ type: 'embocada', id: 'a', strokes: 1 }, { myId: 'a', holePosition: { x: 0, y: 0, z: 0 } });
  if (!ace.some((s) => s.id === 'hoyoEnUno')) problems.push('el hoyo en uno no suena con la fanfarria');
  seen.set('embocada (hoyo en uno)', ace.map((s) => s.id).join('+'));
  const needed = ['rebote:pared', 'rebote:suelo', 'embocada', 'fuera', 'reaparecida', 'choqueBolas', 'obstaculo:agua', 'obstaculo:canon:captura', 'obstaculo:canon:disparo', 'obstaculo:teletransporte', 'obstaculo:seta', 'obstaculo:trampolin', 'obstaculo:acelerador', 'obstaculo:ventilador'];
  for (const n of needed) if (![...seen.keys()].some((k) => k.startsWith(n))) problems.push(`no ha salido ningún evento "${n}" en las partidas de prueba`);
  check('1. Cada evento del servidor dispara su sonido', problems, [...seen].map(([k, v]) => `${k} → ${v}`).join(' · '));
}

// --- 2. Catálogo ---
{
  const problems = [];
  let seconds = 0;
  const t0 = performance.now();
  for (const id of SOUND_IDS) {
    for (let v = 0; v < VARIANTS; v++) {
      const data = generateSound(id, v);
      seconds += data.length / SAMPLE_RATE;
      let peak = 0;
      for (const x of data) {
        if (!Number.isFinite(x)) {
          problems.push(`${id}: muestra no válida`);
          break;
        }
        peak = Math.max(peak, Math.abs(x));
      }
      if (peak > 1) problems.push(`${id}: pico ${peak.toFixed(2)} (> 1, se oiría distorsionado)`);
      if (peak < 0.1) problems.push(`${id}: casi no suena (pico ${peak.toFixed(2)})`);
      if (data.length < SAMPLE_RATE * 0.02) problems.push(`${id}: dura demasiado poco`);
    }
    // El tono y la duración de verdad cambian el sonido
    const base = generateSound(id, 0).length;
    SOUND_SETTINGS[id].duracion = 2;
    const longer = generateSound(id, 0).length;
    SOUND_SETTINGS[id].duracion = 1;
    if (!soundInfo(id).loop && longer <= base) problems.push(`${id}: la duración no cambia nada`);
  }
  check('2. Todos los sonidos se generan bien (sin NaN, pico ≤ 1, su duración)', problems,
    `${SOUND_IDS.length} sonidos × ${VARIANTS} variantes = ${seconds.toFixed(1)} s de audio en ${(performance.now() - t0).toFixed(0)} ms`);
}

// --- 3. Límite de voces ---
{
  const problems = [];
  const pool = createVoicePool(MAX_VOICES);
  const stopped = [];
  for (let i = 0; i < 40; i++) {
    const voice = { weight: i % 10, stop: () => stopped.push(voice) };
    pool.add(voice);
    if (pool.size > MAX_VOICES) problems.push(`hay ${pool.size} voces a la vez`);
  }
  if (pool.size !== MAX_VOICES) problems.push(`quedan ${pool.size} voces (deberían ser ${MAX_VOICES})`);
  if (stopped.some((v) => v.weight > 5)) problems.push('se ha cortado una voz que importaba más que otras que siguen');
  const weak = pool.add({ weight: -1, stop() {} });
  if (weak) problems.push('una voz menos importante que todas debería no sonar');
  check(`3. Como mucho ${MAX_VOICES} voces; se cortan las que menos importan`, problems, `${stopped.length} cortadas de 40`);
}

// --- 4. Sin Web Audio no hay errores; con uno falso, el límite se respeta ---
{
  const problems = [];
  try {
    const silent = createAudioEngine({ AudioContextClass: null });
    if (silent.unlock()) problems.push('sin Web Audio, unlock no debería poder activarlo');
    if (silent.play('golpe')) problems.push('sin Web Audio no debería sonar nada');
    const h = silent.loop('rodar');
    h.set({ volume: 1 });
    h.stop();
    silent.setVolume('general', 0.5);
    silent.toggleMute();
    silent.regenerate('golpe');
  } catch (error) {
    problems.push(`error sin Web Audio: ${error.message}`);
  }
  // Web Audio de mentira: cuenta las fuentes que suenan a la vez
  let playing = 0;
  let maxPlaying = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect: (n) => n, disconnect() {}, gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param() });
  class FakeContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = node();
    }
    createGain = node;
    createStereoPanner = node;
    createBiquadFilter = node;
    createBuffer = (channels, length) => ({ length, copyToChannel() {} });
    createBufferSource() {
      const source = node();
      source.start = () => {
        playing++;
        maxPlaying = Math.max(maxPlaying, playing);
      };
      source.stop = () => {
        playing--;
        source.onended?.();
      };
      return source;
    }
    resume() {}
    suspend() {}
  }
  const engine = createAudioEngine({ AudioContextClass: FakeContext });
  engine.unlock();
  engine.setListener({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  for (let i = 0; i < 60; i++) engine.play(SOUND_IDS[i % 10], { position: { x: i % 7, y: 0, z: 0 } });
  if (maxPlaying > MAX_VOICES) problems.push(`con 60 sonidos seguidos llegan a sonar ${maxPlaying} a la vez`);
  if (engine.play('golpe', { position: { x: 100, y: 0, z: 0 } })) problems.push('un sonido a 100 m no debería sonar');
  check('4. Sin Web Audio no hay errores; con Web Audio, nunca más de 24 voces', problems, `como mucho ${maxPlaying} a la vez`);
}

// --- 5. El evento 'rebote' se limita ---
{
  const problems = [];
  // Bola que bota sin parar en la goma y una que choca y choca entre paredes
  const runs = [
    simulate('lab', [{ id: 'a', drop: { x: 36, y: 4.5, z: -4 }, wait: 8 }]),
    simulate('lab', [{ id: 'a', place: at(20, -6), dir: { x: 0.95, z: -0.3 }, speed: 10, wait: 6 }]),
  ];
  let total = 0;
  let maxPerSecond = 0;
  let minGap = Infinity;
  for (const run of runs) {
    const bounces = run.events.filter((e) => e.type === 'rebote' && e.id === 'a').map((e) => e.t);
    total += bounces.length;
    for (let i = 1; i < bounces.length; i++) minGap = Math.min(minGap, bounces[i] - bounces[i - 1]);
    for (const t of bounces) maxPerSecond = Math.max(maxPerSecond, bounces.filter((u) => u >= t && u < t + 1).length);
  }
  if (total === 0) problems.push('no ha salido ningún rebote');
  if (minGap < BOUNCE_EVENT_COOLDOWN - 1e-6) problems.push(`dos rebotes a ${(minGap * 1000).toFixed(0)} ms`);
  if (maxPerSecond > BOUNCE_EVENT_MAX) problems.push(`${maxPerSecond} rebotes en un segundo`);
  check(`5. 'rebote' limitado: ≥ ${BOUNCE_EVENT_COOLDOWN * 1000} ms entre dos y ≤ ${BOUNCE_EVENT_MAX} por segundo`, problems,
    `${total} rebotes; mínimo entre dos ${(minGap * 1000).toFixed(0)} ms; como mucho ${maxPerSecond} en un segundo`);
}

// --- 6. Escuchar los eventos no cambia la simulación ---
{
  const problems = [];
  const shots = [
    { id: 'a', place: at(20, -6), dir: { x: 0.95, z: -0.3 }, speed: 10, wait: 4 },
    { id: 'a', dir: { x: -0.7, z: 0.7 }, speed: 7, wait: 4 },
  ];
  const one = simulate('lab', shots);
  // La segunda vez, además, cada evento pasa por la tabla de sonidos
  const two = simulate('lab', shots);
  for (const e of two.events) soundsForEvent(e, { myId: 'a', ballPosition: () => null, obstacle: () => null });
  if (JSON.stringify(one.final) !== JSON.stringify(two.final)) problems.push('las dos partidas acaban distintas');
  if (JSON.stringify(one.events) !== JSON.stringify(two.events)) problems.push('los eventos cambian');
  check('6. Escuchar los eventos no cambia la simulación (bit a bit)', problems, `bola final en (${one.final[0][1].x.toFixed(4)}, ${one.final[0][1].z.toFixed(4)})`);
}

// --- 7. Música ---
{
  const problems = [];
  const info = [];
  for (const name of Object.keys(MUSIC_THEMES)) {
    const piece = composeTheme(name);
    const lead = piece.notes.filter((n) => n.voice === 'lead').length;
    if (piece.beats !== 64) problems.push(`${name}: ${piece.beats} pulsos (deberían ser 16 compases de 4)`);
    if (lead < 30) problems.push(`${name}: solo ${lead} notas de melodía`);
    for (const n of piece.notes) {
      const freq = 440 * 2 ** ((piece.theme.root + piece.theme[n.voice].octave + n.semitones) / 12);
      if (!(freq > 40 && freq < 2500)) problems.push(`${name}: nota de ${freq.toFixed(0)} Hz`);
      if (n.beat < 0 || n.beat >= piece.beats) problems.push(`${name}: nota fuera del bucle`);
    }
    info.push(`${name} ${piece.theme.bpm} bpm, ${piece.notes.length} notas`);
    if (JSON.stringify(composeTheme(name)) !== JSON.stringify(piece)) problems.push(`${name}: la pieza no es siempre la misma`);
  }
  check('7. La música de cada tema se compone bien (y siempre igual)', problems, info.join(' · '));
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} de ${results.length} pruebas OK`);
process.exit(failed ? 1 : 0);
