// Tabla de medidas del rebote (prompt 20b, F1 → Rebote → "Mostrar tabla"), en un HILO APARTE
// (worker_threads, de Node): medir cuesta ~1 s de simulación y, hecho en el hilo del juego, pararía
// las instantáneas de todos. El mismo archivo hace de las dos cosas:
// - en el hilo principal, runBounceTable(params) arranca un hilo con este archivo y espera la tabla;
// - en el hilo nuevo, construye los dos laboratorios, mide con esos parámetros y devuelve el resultado.

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

let running = null; // una tabla cada vez: si ya se está midiendo, se espera a esa

export function runBounceTable(params) {
  if (running) return running;
  running = new Promise((resolve, reject) => {
    // execArgv vacío: el hilo no hereda las opciones de arranque de Node (--watch, --input-type…)
    const worker = new Worker(new URL(import.meta.url), { workerData: { params }, execArgv: [] });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => code !== 0 && reject(new Error(`La medida ha fallado (código ${code})`)));
  }).finally(() => {
    running = null;
  });
  return running;
}

if (!isMainThread && workerData?.params) {
  const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
  const { buildCourse } = await import('../shared/course/buildCourse.js');
  const { measureBounceTable, formatBounceTable } = await import('../shared/physics/bounceTable.js');
  const { default: lab } = await import('../shared/holes/lab.js');
  const { default: labCastillo } = await import('../shared/holes/labCastillo.js');
  await RAPIER.init();
  const start = Date.now();
  const courses = { lab: buildCourse(lab), castillo: buildCourse(labCastillo), labData: lab, castilloData: labCastillo };
  const table = measureBounceTable(RAPIER, courses, workerData.params);
  parentPort.postMessage({ preset: table.preset, texto: formatBounceTable(table), ms: Date.now() - start });
}
