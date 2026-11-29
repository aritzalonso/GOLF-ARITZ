// ¿El juego funciona sin internet? (prompt 24, npm run check:offline). Dos comprobaciones:
//
// A. En lo empaquetado (dist/): ninguna página, hoja de estilos ni script CARGA nada de fuera (<script src="http…">,
//    <link href="http…">, @import url(http…), url(http…) en CSS, fuentes de Google…). Los textos con "http" que hay
//    DENTRO del código de las librerías (p. ej. "http://www.w3.org/2000/svg", que es un nombre y no una descarga) se
//    enseñan aparte, para que se vea que no son peticiones.
// B. De verdad: arranca el servidor en modo partida, abre Chrome sin ventana y apunta TODAS las peticiones que hace
//    la página (protocolo de depuración de Chrome, Network.requestWillBeSent): entrada → sala (con el hoyo de fondo)
//    → Empezar → un hoyo → /prueba → /ayuda. Todas tienen que ir al servidor local (o ser data:/blob:).
//
// Hace falta haber empaquetado (npm run build) y tener Chrome instalado (sin Chrome, B se salta con un aviso).

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = 3195;
const CDP_PORT = 9423;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) =>
  fs.existsSync(p),
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
};

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.log('FALLO  No existe dist/: ejecuta antes "npm run build"');
  process.exit(1);
}

// --- A. Lo empaquetado ---
const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
};
walk(DIST);
const loaders = []; // cosas que CARGARÍAN algo de fuera
const mentions = new Map(); // textos con http dentro del código (no son peticiones)
const LOADER_PATTERNS = [
  /<(?:script|link|img|iframe|source)\b[^>]*\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\/[^"'\s>]+/gi,
  /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\/[^"')\s]+/gi,
  /url\(\s*["']?(?:https?:)?\/\/[^"')\s]+/gi,
  /fonts\.(?:googleapis|gstatic)\.com|cdn\.jsdelivr|unpkg\.com|cdnjs\./gi,
];
for (const file of files.filter((f) => /\.(html|css|js)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  const name = path.relative(DIST, file);
  for (const re of LOADER_PATTERNS) for (const m of text.matchAll(re)) loaders.push(`${name}: ${m[0].slice(0, 100)}`);
  for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
    const host = m[1].toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') continue;
    mentions.set(host, (mentions.get(host) ?? 0) + 1);
  }
}
check(
  'A. Lo empaquetado no carga nada de fuera (scripts, estilos, fuentes)',
  loaders.length === 0,
  loaders.length ? loaders.slice(0, 5).join(' | ') : `${files.length} archivos mirados`,
);
if (mentions.size) {
  console.log('       Textos con "http" dentro del código (nombres y enlaces de mensajes de error; no se descargan):');
  console.log(`       ${[...mentions].map(([h, n]) => `${h} (${n})`).join(', ')}`);
}
const fonts = files.filter((f) => /\.(woff2?|ttf)$/.test(f));
check('A. Las fuentes van dentro del juego', fonts.length > 0, `${fonts.length} archivos de fuente en dist/assets`);

// --- B. De verdad, en Chrome ---
if (!CHROME) {
  console.log('AVISO  B. No se encuentra Chrome: no se pueden mirar las peticiones de verdad');
  process.exit(failed ? 1 : 0);
}
const server = spawn(process.execPath, ['server/index.js', '--partida', '--port', String(PORT), '--silencioso'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', () => {});
server.stderr.on('data', () => {});
const profile = fs.mkdtempSync(path.join(process.env.TEMP ?? ROOT, 'golf-offline-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${profile}`,
  '--window-size=1280,720',
  '--no-first-run',
  'about:blank',
]);
const requests = [];
const errors = [];
try {
  let targets = null;
  for (let i = 0; i < 60 && !targets; i++) {
    await sleep(500);
    try {
      targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
    } catch {
      // Chrome arrancando
    }
  }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m);
      waiting.delete(m.id);
    } else if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    else if (m.method === 'Network.webSocketCreated') requests.push(m.params.url);
    else if (m.method === 'Runtime.exceptionThrown') {
      errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      waiting.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value;
  const waitFor = async (expression, timeout = 30000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await ev(expression)) return true;
      await sleep(250);
    }
    return false;
  };
  await send('Network.enable');
  await send('Runtime.enable');
  const base = `http://localhost:${PORT}`;
  await send('Page.navigate', { url: `${base}/` });
  const entry = await waitFor("!!document.querySelector('.entry__name')");
  await ev(`(() => {
    localStorage.setItem('golf.opciones', JSON.stringify({ tutorialVisto: true }));
    const input = document.querySelector('.entry__name');
    input.value = 'Prueba';
    input.dispatchEvent(new Event('input'));
    document.querySelectorAll('.custom__tile')[2].click();
    document.querySelector('.entry__submit').click();
    return true;
  })()`);
  const lobby = await waitFor("document.body.classList.contains('screen-sala') && !!document.querySelector('.lobby__join-url')?.textContent");
  await sleep(3000); // el hoyo de fondo de la sala
  await ev("document.querySelector('.lobby__start')?.click(); true");
  const playing = await waitFor("!document.body.classList.contains('screen-sala')", 20000);
  await sleep(8000); // presentación y el hoyo
  await send('Page.navigate', { url: `${base}/prueba` });
  const test = await waitFor("document.querySelector('.prueba__status')?.textContent.includes('Conectado')", 10000);
  await sleep(1500);
  await send('Page.navigate', { url: `${base}/ayuda` });
  const help = await waitFor("!!document.querySelector('.sheet .logo')", 10000);
  await sleep(1500);
  check(
    'B. El juego se ha podido recorrer',
    entry && lobby && playing && test && help,
    `entrada ${entry}, sala ${lobby}, hoyo ${playing}, /prueba ${test}, /ayuda ${help}`,
  );
  const local = (url) => /^(data:|blob:|about:)/.test(url) || new URL(url).hostname === 'localhost';
  const outside = [...new Set(requests.filter((u) => !local(u)))];
  check(
    'B. Ninguna petición fuera del servidor local',
    outside.length === 0,
    outside.length ? outside.slice(0, 5).join(' | ') : `${requests.length} peticiones, todas a localhost:${PORT} (o data:/blob:)`,
  );
  check('B. Sin errores en la página', errors.length === 0, errors.slice(0, 3).join(' | '));
  ws.close();
} catch (error) {
  check('B. La comprobación se ha ejecutado', false, error?.stack ?? String(error));
} finally {
  chrome.kill();
  server.kill();
  await sleep(800);
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome aún tiene archivos abiertos: no importa, es una carpeta temporal
  }
}
console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: el juego no necesita internet');
process.exit(failed ? 1 : 0);
