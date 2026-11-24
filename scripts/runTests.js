// Lanzador de pruebas (prompt 24):
//   npm test           → las RÁPIDAS (< 1 minuto), para el día a día: lo esencial y la ruta de prueba de cada hoyo
//   npm run test:full  → TODAS (unos 55 minutos; casi todo es test:holes --ventanas): ventanas, putts, golpes al azar, recorridos enteros en un
//                        servidor de verdad, colisión, red, partida, rebote, empaquetado y sin internet
//
// Ejecuta cada prueba en su propio proceso (una detrás de otra), enseña cuánto tarda y, si falla, sus últimas
// líneas. Al final, un resumen. Sale con código 1 si alguna falla.
//   node scripts/runTests.js [--completo] [--detalle]   (--detalle: enseña toda la salida de cada prueba)

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const full = process.argv.includes('--completo');
const verbose = process.argv.includes('--detalle');

// [nombre, script, argumentos]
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
const FULL = [
  ['Temas (check:themes)', 'scripts/checkThemes.js'],
  ['Reglas (test:rules)', 'scripts/testRules.js'],
  ['Golpe clásico (test:stroke)', 'scripts/testClassicStroke.js'],
  ['Determinismo de un golpe (sim)', 'scripts/simShot.js'],
  ['Sonido (test:audio)', 'scripts/testAudio.js'],
  ['Servidor con datos raros (test:robust)', 'scripts/testRobust.js'],
  ['Premios y catálogo de cosméticos (test:awards)', 'scripts/testAwards.js'],
  ['Cosméticos en la red (test:cosmetics)', 'scripts/testCosmetics.js'],
  ['Editor de hoyos: historial, documento y paleta (test:editor)', 'scripts/testEditor.js'],
  ['Hoyos propios y editor en el servidor (test:customholes)', 'scripts/testCustomHoles.js'],
  ['Hoyos desplazados 0/50/100/200 m (test:shift)', 'scripts/testShift.js'],
  ['Obstáculos (test:obstacles)', 'scripts/testObstacles.js'],
  ['Colisión entre bolas (test:collision)', 'scripts/testCollision.js'],
  ['Presets de rebote (test:bounce)', 'scripts/testBounce.js'],
  ['Sala (test:lobby)', 'scripts/testLobby.js'],
  ['Red (test:net)', 'scripts/testNet.js'],
  ['Partida (test:game)', 'scripts/testGame.js'],
  ['Todos los hoyos con ventanas y flujo real (test:holes --ventanas)', 'scripts/testHoles.js', ['--ventanas']],
  ['Empaquetar (build)', 'node_modules/vite/bin/vite.js', ['build', '--logLevel', 'warn']],
  ['Sin internet (check:offline)', 'scripts/checkOffline.js'],
];

function run([name, script, args = []]) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(process.execPath, [script, ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const collect = (chunk) => {
      output += chunk;
      if (verbose) process.stdout.write(chunk);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('exit', (code) => {
      const seconds = (Date.now() - start) / 1000;
      // Una prueba con AVISOS pasa, pero se dice
      const warnings = (output.match(/^\s*AVISO\b/gm) ?? []).length;
      resolve({ name, ok: code === 0, seconds, warnings, output });
    });
  });
}

const list = full ? FULL : QUICK;
console.log(`\n${full ? 'TODAS las pruebas (npm run test:full)' : 'Pruebas rápidas (npm test)'}: ${list.length}\n`);
const started = Date.now();
const results = [];
for (const test of list) {
  const result = await run(test);
  results.push(result);
  const mark = result.ok ? 'OK   ' : 'FALLO';
  const extra = result.warnings ? ` · ${result.warnings} aviso(s)` : '';
  console.log(`  ${mark}  ${result.name.padEnd(66)} ${result.seconds.toFixed(1).padStart(6)} s${extra}`);
  if (!result.ok && !verbose) {
    const tail = result.output.trim().split('\n').filter((l) => !/^Aviso \(/.test(l)).slice(-15);
    for (const line of tail) console.log(`           │ ${line}`);
  }
}
const failed = results.filter((r) => !r.ok);
const total = (Date.now() - started) / 1000;
const time = total >= 90 ? `${Math.floor(total / 60)} min ${Math.round(total % 60)} s` : `${total.toFixed(1)} s`;
console.log(`\n${failed.length ? `${failed.length} de ${results.length} FALLAN` : `Las ${results.length} pasan`} (${time})\n`);
if (!full && !failed.length) console.log('Antes de un commit grande o de dar un hoyo por bueno: npm run test:full\n');
process.exit(failed.length ? 1 : 0);
