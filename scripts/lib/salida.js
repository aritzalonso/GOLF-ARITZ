// Filtro de salida de las pruebas (prompt 27): gastar menos tokens al leer los resultados.
//
// Cada script de prueba lo importa en su PRIMERA línea (`import './lib/salida.js'`). Sin `--detalle`:
//   · console.log solo deja pasar lo importante: líneas OK / FALLO / AVISO, los detalles que cuelgan de un
//     FALLO o AVISO, y los resúmenes finales. Tablas, trazas y cabeceras se descartan.
//   · Los hoyos ("hole01 · Nombre (par 5)") se colapsan a una línea: "hole01 · 3 OK".
//   · NUNCA se oculta un error: console.error, console.warn, excepciones y process.stdout.write no se tocan,
//     y si el proceso termina con código distinto de 0 se vuelca el final de lo que se había descartado.
// Con `--detalle` (o la variable GOLF_DETALLE=1, que pone el lanzador) no se filtra nada.

const verbose = process.argv.includes('--detalle') || process.env.GOLF_DETALLE === '1';

import { appendFileSync } from 'node:fs';

// Si el lanzador (runTests.js) pone GOLF_LOG, además se guarda TODA la salida sin filtrar en ese archivo
const logFile = process.env.GOLF_LOG;

if (!verbose || logFile) {
  const original = console.log.bind(console);
  const KEEP = /FALLO|AVISO|\bAviso\b|ERROR|\bError\b|excepci|\b\d+ de \d+\b.*\bOK\b|^OK:|Determinista|pasan/;
  const HEADER = /^[a-z][a-z0-9-]*\d · .+\(par \d+\)$/; // "hole01 · El salto (par 5)"
  const dropped = []; // lo descartado (solo el final), por si el proceso acaba mal
  let afterBad = false; // la línea anterior era FALLO/AVISO: sus detalles con sangría también salen
  let group = null; // { header, ok, printedHeader }

  const drop = (line) => {
    dropped.push(line);
    if (dropped.length > 60) dropped.shift();
  };
  const flushGroup = () => {
    if (group && group.ok > 0) original(`${group.header.split(' · ')[0]} · ${group.ok} OK`);
    group = null;
  };
  const showGroupHeader = () => {
    if (group && !group.printedHeader) {
      original(`\n${group.header}`);
      group.printedHeader = true;
    }
  };

  const handle = (line) => {
    const text = line.trimEnd();
    if (text === '') return drop(line);
    if (HEADER.test(text.trim())) {
      flushGroup();
      group = { header: text.trim(), ok: 0, printedHeader: false };
      afterBad = false;
      return;
    }
    const isOk = /^\s*OK\b/.test(text) && !/FALLO|AVISO/.test(text) && !/^OK:/.test(text.trim());
    if (isOk && group) {
      group.ok++;
      afterBad = false;
      return;
    }
    if (isOk) {
      // Una prueba que pasa: solo su nombre, sin el "(detalle)" del final
      original(text.replace(/\s+\(.*\)$/, ''));
      afterBad = false;
      return;
    }
    if (KEEP.test(text)) {
      const bad = /FALLO|AVISO|\bAviso\b/.test(text);
      if (bad) showGroupHeader();
      else flushGroup(); // un resumen: antes, la línea del hoyo que estaba abierto
      original(line);
      afterBad = /FALLO|AVISO|\bAviso\b/.test(text);
      return;
    }
    if (afterBad && /^\s+\S/.test(text)) {
      original(line); // detalle de un FALLO o AVISO
      return;
    }
    afterBad = false;
    drop(line);
  };

  console.log = (...args) => {
    const text = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
    if (logFile) {
      try {
        appendFileSync(logFile, `${text}\n`);
      } catch {
        /* el registro es un extra: nunca rompe la prueba */
      }
    }
    if (verbose) return original(...args);
    for (const line of text.split('\n')) handle(line);
  };

  process.on('exit', (code) => {
    flushGroup();
    if (!verbose && code !== 0 && dropped.length) {
      process.stderr.write(`\n[salida filtrada] el proceso terminó con código ${code}; lo último que se había ocultado:\n`);
      process.stderr.write(dropped.map((l) => `  ${l}`).join('\n') + '\n');
    }
  });
}
