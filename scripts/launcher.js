// Lanzador del día de clase (prompt 24). Lo abre "Jugar ARITZ GOLF.bat" (doble clic), que antes comprueba que
// Node.js está instalado. Aquí:
//   1. comprueba que están las librerías (node_modules): si faltan, hay que ejecutar "npm install" en casa, CON
//      internet (el día de clase puede no haberlo);
//   2. si dist/ (el juego empaquetado) no existe o es más antiguo que el código, lo empaqueta (vite build, sin
//      internet);
//   3. arranca el servidor en modo partida EN ESTA MISMA VENTANA (enseña la dirección en grande): cerrar la ventana
//      lo para;
//   4. cuando el servidor contesta, abre el navegador en el juego.
//
//   node scripts/launcher.js                 → lo normal
//   node scripts/launcher.js --sin-navegador → sin abrir el navegador (para probarlo)
//   node scripts/launcher.js --solo-comprobar → solo los pasos 1 y 2 (para probarlo)

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3000;
const args = process.argv.slice(2);
const say = (text = '') => console.log(text ? `  ${text}` : '');

// --- 1. Las librerías ---
const NEEDED = ['three', 'express', 'socket.io', 'socket.io-client', '@dimforge/rapier3d-compat', '@fontsource/fredoka', 'vite'];
const missing = NEEDED.filter((name) => !fs.existsSync(path.join(ROOT, 'node_modules', name, 'package.json')));
if (missing.length) {
  say();
  say('FALTAN LAS LIBRERÍAS DEL JUEGO (la carpeta node_modules).');
  say(`No están: ${missing.join(', ')}`);
  say();
  say('Hazlo en casa, CON internet: abre una terminal en la carpeta del juego y escribe');
  say('    npm install');
  say('Después ya funciona sin internet.');
  say();
  process.exit(2);
}

// --- 2. ¿Hay que empaquetar? ---
// La fecha más nueva de todo lo que entra en el juego empaquetado
function newestTime(target) {
  if (!fs.existsSync(target)) return 0;
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = 0;
  for (const entry of fs.readdirSync(target)) newest = Math.max(newest, newestTime(path.join(target, entry)));
  return newest;
}
const SOURCES = ['client', 'shared', 'vite.config.js', 'package.json', 'package-lock.json'];
const sourceTime = Math.max(...SOURCES.map((s) => newestTime(path.join(ROOT, s))));
const builtPages = ['index.html', 'prueba.html', 'ayuda.html'].map((p) => path.join(ROOT, 'dist', p));
const builtTime = builtPages.every((p) => fs.existsSync(p)) ? Math.min(...builtPages.map((p) => fs.statSync(p).mtimeMs)) : 0;
if (builtTime < sourceTime) {
  say();
  say(builtTime ? 'El código ha cambiado desde el último empaquetado: empaquetando el juego…' : 'Empaquetando el juego por primera vez…');
  const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const build = spawnSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (build.status !== 0) {
    say();
    say('No se ha podido empaquetar el juego (mira el error de arriba).');
    process.exit(3);
  }
  say('Juego empaquetado.');
} else {
  say();
  say('El juego empaquetado está al día.');
}
if (args.includes('--solo-comprobar')) process.exit(0);

// --- 3. El servidor, en esta ventana ---
const server = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js'), '--partida', '--port', String(PORT)], { cwd: ROOT, stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 0));
// Si se cierra el lanzador con Ctrl+C, el servidor también recibe la señal (misma ventana) y se cierra con orden
process.on('SIGINT', () => {});

// --- 4. El navegador, cuando el servidor conteste ---
if (!args.includes('--sin-navegador')) {
  const url = `http://localhost:${PORT}`;
  const start = Date.now();
  const tryOpen = async () => {
    try {
      const response = await fetch(url);
      if (response.ok) {
        spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
        return;
      }
    } catch {
      // aún no está listo
    }
    if (Date.now() - start < 30000) setTimeout(tryOpen, 300);
  };
  setTimeout(tryOpen, 300);
}
