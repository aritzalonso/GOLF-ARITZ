// Lanzador de pruebas (prompts 24 y 27):
//   npm test           → las RÁPIDAS (~1 minuto), para el día a día: lo esencial y la ruta de prueba de cada hoyo
//   npm run test:full  → TODAS (casi todo es test:holes --ventanas, que se reparte en varios procesos en paralelo)
//
// Cada prueba va en su propio proceso. Se enseña UNA línea por prueba (OK / FALLO / AVISO) y, si falla, su detalle.
// Al final, un resumen. Sale con código 1 si alguna falla, se cuelga o termina mal.
//   node scripts/runTests.js [--completo] [--detalle] [--serie] [--procesos N]
//     --detalle     toda la salida de cada prueba, sin filtrar (y una detrás de otra, para que no se mezcle)
//     --serie       sin paralelo: una prueba detrás de otra
//     --procesos N  cuántas pruebas a la vez (por defecto, según los núcleos: máximo 6)
// Con --completo se guarda la salida COMPLETA de cada prueba en logs/ (carpeta ignorada por git).

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSES } from '../shared/courses/index.js';
import { HOLES } from '../shared/holes/index.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const full = argv.includes('--completo');
const verbose = argv.includes('--detalle');
const forceSerial = argv.includes('--serie') || verbose;
const jobsArg = argv.indexOf('--procesos');
const JOBS = forceSerial ? 1 : Math.max(1, jobsArg >= 0 ? Number(argv[jobsArg + 1]) || 1 : Math.min(6, os.cpus().length - 2));

// Pruebas que NO se reparten en paralelo: se ejecutan al final, de una en una (la carga las hacía fallar solas;
// no se les baja la exigencia, simplemente van solas). Se rellena con el nombre del script.
const SERIAL_ONLY = new Set(['scripts/testRobust.js']); // con 6 procesos a la vez falló solo por la carga (sola pasa)

// [nombre, script, argumentos, opciones]
const QUICK = [
  ['Temas (check:themes)', 'scripts/checkThemes.js'],
  ['Reglas (test:rules)', 'scripts/testRules.js'],
  ['Golpe clásico (test:stroke)', 'scripts/testClassicStroke.js'],
  ['Determinismo de un golpe (sim)', 'scripts/simShot.js'],
  ['Sonido (test:audio)', 'scripts/testAudio.js'],
  ['Servidor con datos raros (test:robust)', 'scripts/testRobust.js'],
  ['Premios y catálogo de cosméticos (test:awards)', 'scripts/testAwards.js'],
  ['Cosméticos en la red (test:cosmetics)', 'scripts/testCosmetics.js'],
  ['Editor de hoyos: historial, documento y paleta (test:editor)', 'scripts/testEditor.js'],
  ['Hoyos propios: el validador (test:customholes --rapida)', 'scripts/testCustomHoles.js', ['--rapida']],
  ['Hoyos desplazados, 3 hoyos (test:shift --rapida)', 'scripts/testShift.js', ['--rapida']],
  ['Copa y ruta de prueba de cada hoyo (test:holes --rapido)', 'scripts/testHoles.js', ['--rapido']],
];

// Los hoyos, en el mismo orden que usa test:holes
const courseHoles = [...new Set(Object.values(COURSES).flatMap((c) => c.hoyos))];
const allHoleIds = [...courseHoles, ...Object.keys(HOLES).filter((id) => !courseHoles.includes(id))];

// test:holes --ventanas tarda ~50 min en serie: se reparte en trozos de hoyos (reparto en rueda, para que cada
// trozo tenga de todo) y el flujo real de la partida (servidor de verdad) va aparte con --solo-flujo
function holeChunks(count) {
  const chunks = Array.from({ length: count }, () => []);
  allHoleIds.forEach((id, i) => chunks[i % count].push(id));
  return chunks.filter((c) => c.length);
}

function fullList() {
  const chunkCount = Math.max(1, forceSerial ? 1 : JOBS);
  const holeTasks = forceSerial
    ? [['Todos los hoyos con ventanas (test:holes --ventanas)', 'scripts/testHoles.js', ['--ventanas'], { long: true }]]
    : holeChunks(chunkCount).map((ids, i, all) => [`Hoyos con ventanas, trozo ${i + 1}/${all.length} (test:holes ${ids.length} hoyos)`, 'scripts/testHoles.js', ids, { long: true }]);
  // El flujo real (servidor de verdad, 6 recorridos × con/sin colisión) tarda ~20 min en un solo proceso: 3 procesos, cada uno con su puerto. Antes mazmorras fallaba a veces si iba la primera: el golpe 1 de mazmorras2 salía
  // en el borde de su ventana de tiempo (2,18 s de 2,2) y la latencia lo sacaba fuera. Arreglado en testHoles.js (MARGEN_MOMENTO)
  const flowGroups = [['pradera', 'valle'], ['fortaleza', 'mazmorras'], ['cascadas', 'torneo', 'propios']];
  const flowTask = forceSerial ? [] : flowGroups.map((ids, i) => [`Flujo real de la partida ${i + 1}/3: ${ids.join(', ')} (test:holes --solo-flujo)`, 'scripts/testHoles.js', ['--solo-flujo', `--recorridos=${ids.join(',')}`, `--puerto=${3180 + i}`], { long: true, server: true }]);
  return [
    ...holeTasks,
    ...flowTask,
    ['Hoyos propios y editor en el servidor (test:customholes)', 'scripts/testCustomHoles.js', [], { server: true }],
    ['Hoyos desplazados 0/50/100/200 m (test:shift)', 'scripts/testShift.js', [], { long: true }],
    ['Obstáculos (test:obstacles)', 'scripts/testObstacles.js'],
    ['Colisión entre bolas (test:collision)', 'scripts/testCollision.js'],
    ['Partida (test:game)', 'scripts/testGame.js', [], { server: true }],
    ['Red (test:net)', 'scripts/testNet.js', [], { server: true }],
    ['Sala (test:lobby)', 'scripts/testLobby.js', [], { server: true }],
    ['Presets de rebote (test:bounce)', 'scripts/testBounce.js'],
    ['Temas (check:themes)', 'scripts/checkThemes.js'],
    ['Reglas (test:rules)', 'scripts/testRules.js'],
    ['Golpe clásico (test:stroke)', 'scripts/testClassicStroke.js'],
    ['Determinismo de un golpe (sim)', 'scripts/simShot.js'],
    ['Sonido (test:audio)', 'scripts/testAudio.js'],
    ['Servidor con datos raros (test:robust)', 'scripts/testRobust.js', [], { server: true }],
    ['Premios y catálogo de cosméticos (test:awards)', 'scripts/testAwards.js'],
    ['Cosméticos en la red (test:cosmetics)', 'scripts/testCosmetics.js', [], { server: true }],
    ['Editor de hoyos: historial, documento y paleta (test:editor)', 'scripts/testEditor.js'],
  ];
}

// "Empaquetar" y "Sin internet" van los últimos y solos: build escribe dist/ y check:offline lo lee
const LAST = [
  ['Empaquetar (build)', 'node_modules/vite/bin/vite.js', ['build', '--logLevel', 'warn'], { long: true }],
  ['Sin internet (check:offline)', 'scripts/checkOffline.js', [], { server: true }],
];

const logDir = path.join(ROOT, 'logs');
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const logPath = path.join(logDir, `test-${full ? 'full' : 'rapido'}-${stamp}.log`);
fs.mkdirSync(logDir, { recursive: true });
const tmpLogs = []; // salida cruda de cada prueba (la escribe scripts/lib/salida.js)

const killTree = (pid) => spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });

function run([name, script, args = [], opts = {}], index) {
  return new Promise((resolve) => {
    const start = Date.now();
    const rawLog = path.join(logDir, `.tmp-${stamp}-${index}.log`);
    tmpLogs.push([name, rawLog]);
    const env = { ...process.env, GOLF_LOG: rawLog };
    if (verbose) env.GOLF_DETALLE = '1';
    const child = spawn(process.execPath, [script, ...args], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let hung = false;
    // Una prueba colgada (sin terminar en el tiempo límite) es un FALLO, nunca se espera para siempre
    const limit = (opts.long ? 70 : 12) * 60_000;
    const timer = setTimeout(() => {
      hung = true;
      killTree(child.pid);
    }, limit);
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      if (verbose) process.stdout.write(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      if (verbose) process.stderr.write(chunk);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      const seconds = (Date.now() - start) / 1000;
      const warnings = (stdout.match(/^\s*AVISO\b/gm) ?? []).length;
      resolve({ name, ok: code === 0 && !hung, code, hung, limit, seconds, warnings, stdout, stderr });
    });
  });
}

function report(result) {
  const mark = result.ok ? 'OK   ' : 'FALLO';
  const extra = result.warnings ? ` · ${result.warnings} aviso(s)` : '';
  console.log(`  ${mark}  ${result.name.padEnd(66)} ${result.seconds.toFixed(1).padStart(6)} s${extra}`);
  if (result.ok) return;
  if (result.hung) console.log(`           │ COLGADA: no terminó en ${Math.round(result.limit / 60000)} min y se ha matado`);
  else if (result.code !== 0) console.log(`           │ terminó con código de salida ${result.code}`);
  if (!verbose) {
    // El detalle del fallo: lo que ya filtró la prueba (FALLO y sus motivos) y lo que salió por stderr
    const lines = [...result.stdout.trim().split('\n'), ...result.stderr.trim().split('\n')].filter((l) => l.trim() && !/^Aviso \(/.test(l));
    const bad = lines.filter((l) => !/^\s*OK\b/.test(l) && !/^hole\S* · \d+ OK$/.test(l)).slice(-25);
    for (const line of bad) console.log(`           │ ${line}`);
  }
}

// Reparte las pruebas en JOBS procesos a la vez (los más largos primero)
async function runPool(tasks, startIndex) {
  const results = [];
  const queue = tasks.map((t, i) => [t, startIndex + i]);
  const worker = async () => {
    while (queue.length) {
      const [task, index] = queue.shift();
      const result = await run(task, index);
      results.push(result);
      report(result);
    }
  };
  await Promise.all(Array.from({ length: Math.min(JOBS, tasks.length) }, worker));
  return results;
}

const list = full ? fullList() : QUICK;
const parallelTasks = list.filter((t) => !SERIAL_ONLY.has(t[1]));
const serialTasks = [...list.filter((t) => SERIAL_ONLY.has(t[1])), ...(full ? LAST : [])];
console.log(`\n${full ? 'TODAS las pruebas (npm run test:full)' : 'Pruebas rápidas (npm test)'}: ${list.length + (full ? LAST.length : 0)} · ${JOBS} a la vez\n`);
const started = Date.now();
const results = [];
// En paralelo no se enseñan en orden de la lista, sino según van acabando
results.push(...(await runPool(parallelTasks, 0)));
for (const [i, task] of serialTasks.entries()) {
  const result = await run(task, 1000 + i);
  results.push(result);
  report(result);
}

const failed = results.filter((r) => !r.ok);
const total = (Date.now() - started) / 1000;
const time = total >= 90 ? `${Math.floor(total / 60)} min ${Math.round(total % 60)} s` : `${total.toFixed(1)} s`;

// Registro completo: la salida SIN filtrar de cada prueba (y su stderr). Se lee solo si hace falta.
const parts = [`ARITZ GOLF · ${full ? 'test:full' : 'npm test'} · ${new Date().toLocaleString('es-ES')} · ${time}\n`];
for (const r of results) {
  const raw = tmpLogs.find(([n]) => n === r.name)?.[1];
  let rawText = '';
  try {
    rawText = fs.readFileSync(raw, 'utf8');
    fs.unlinkSync(raw);
  } catch {
    /* la prueba no llegó a escribir nada */
  }
  parts.push(`\n${'='.repeat(100)}\n${r.ok ? 'OK   ' : 'FALLO'}  ${r.name}  (${r.seconds.toFixed(1)} s, código ${r.code}${r.hung ? ', COLGADA' : ''})\n${'='.repeat(100)}\n${rawText}${r.stderr ? `\n--- stderr ---\n${r.stderr}` : ''}`);
}
fs.writeFileSync(logPath, parts.join('\n'));

console.log(`\n${failed.length ? `${failed.length} de ${results.length} FALLAN` : `Las ${results.length} pasan`} (${time})`);
console.log(`Salida completa: ${path.relative(ROOT, logPath)}\n`);
if (!full && !failed.length) console.log('Antes de un commit grande o de dar un hoyo por bueno: npm run test:full\n');
process.exit(failed.length ? 1 : 0);
