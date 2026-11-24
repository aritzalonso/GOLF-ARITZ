// Hoyos propios (prompt 26a): los que se crean en el editor. Se guardan en una carpeta (hoyos-propios/, fuera de shared/)
// como JSON, uno por archivo, y se registran en el registro de hoyos (shared/holes/index.js) para poder jugarlos.
//
// - TODO lo que entra (el editor, un archivo importado, un archivo de la carpeta) pasa por validateHole antes de usarse.
// - El nombre del archivo sale SIEMPRE del id ya validado (propio-letras-números-guiones): el cliente nunca elige una ruta.
// - "Completado" no se fía de nadie: al guardar o importar, el servidor VUELVE A JUGAR la rutaPrueba del hoyo con la física
//   de verdad; solo si emboca queda completado. Si se edita el hoyo y la ruta ya no emboca, vuelve a "sin probar".
// - Solo los hoyos completados forman el recorrido "Hoyos propios" (setCustomCourse).
// - Escritura atómica (archivo temporal + rename): un corte a mitad no deja un JSON a medias.

import fs from 'node:fs';
import path from 'node:path';
import { validateHole, parseHoleJson, CUSTOM_PREFIX } from '../shared/holes/validateHole.js';
import { registerCustomHole, unregisterCustomHole } from '../shared/holes/index.js';
import { setCustomCourse } from '../shared/courses/index.js';
import { playShotsWith } from '../shared/holes/playRoute.js';

export const MAX_SAVED_HOLES = 200;
const MAX_VERIFY_SHOTS = 15; // una ruta de prueba más larga no se reproduce (tardaría demasiado)
const ID_FILE = /^propio-[a-z0-9-]{1,40}\.json$/;

const slug = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);

// Un id nuevo y libre a partir de un nombre
export function newHoleId(name, taken) {
  for (let i = 0; i < 50; i++) {
    const id = `${CUSTOM_PREFIX}${slug(name) || 'hoyo'}-${Math.random().toString(36).slice(2, 6)}`;
    if (!taken(id)) return id;
  }
  return `${CUSTOM_PREFIX}hoyo-${Date.now().toString(36)}`;
}

export function createCustomHoles({ RAPIER, dir, log = console.log }) {
  const holes = new Map(); // id → hoyo guardado (limpio, con propio.completado)
  let testId = null; // el hoyo de la última prueba SIN guardar (registrado para poder jugarlo)

  const fileOf = (id) => path.join(dir, `${id}.json`);
  const isSaved = (id) => holes.has(id);

  // ¿La ruta de prueba emboca de verdad? (con la física y las reglas, como test:holes)
  function verifyRoute(hole) {
    const route = hole.rutaPrueba;
    if (!Array.isArray(route) || route.length === 0 || route.length > MAX_VERIFY_SHOTS) return false;
    try {
      const played = playShotsWith(RAPIER, hole, route);
      return played.status === 'embocado' && played.holedAt !== null;
    } catch (error) {
      log(`[aviso] No se ha podido comprobar la ruta de ${hole.id}: ${error?.message ?? error}`);
      return false;
    }
  }

  function write(hole) {
    fs.mkdirSync(dir, { recursive: true });
    const target = fileOf(hole.id);
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(hole, null, 1));
    fs.renameSync(temp, target);
  }

  const summary = (hole) => ({
    id: hole.id,
    nombre: hole.nombre,
    par: hole.par,
    tema: hole.tema,
    piezas: hole.piezas.length,
    completado: Boolean(hole.propio?.completado),
    modificado: hole.propio?.modificado ?? 0,
  });

  // El recorrido "Hoyos propios" = los completados y jugables, por orden de creación
  function refreshCourse() {
    const done = [...holes.values()].filter((h) => h.propio.completado).sort((a, b) => a.propio.creado - b.propio.creado);
    setCustomCourse(done.map((h) => ({ id: h.id, par: h.par })));
  }

  // Valida, vuelve a comprobar la ruta, apunta las fechas y deja el hoyo listo para guardar
  function prepare(raw, previous) {
    const result = validateHole(raw);
    if (!result.ok) return { ok: false, errores: result.errores, avisos: result.avisos };
    const hole = result.hole;
    const now = Date.now();
    hole.propio = { completado: false, creado: previous?.propio.creado ?? now, modificado: now };
    // Solo un hoyo jugable (buildCourse sin avisos) puede tener la física puesta a prueba
    if (result.jugable) hole.propio.completado = verifyRoute(hole);
    return { ok: true, hole, jugable: result.jugable, avisos: result.avisos };
  }

  function store(hole, jugable) {
    write(hole);
    holes.set(hole.id, hole);
    if (jugable) registerCustomHole(hole);
    else if (testId !== hole.id) unregisterCustomHole(hole.id); // un borrador con avisos no se puede jugar
    if (testId === hole.id) testId = null; // ya está guardado
    refreshCourse();
  }

  const api = {
    // Lee la carpeta al arrancar: los archivos rotos se saltan con un aviso (nunca tumban el servidor)
    load() {
      holes.clear();
      let names = [];
      try {
        names = fs.readdirSync(dir).filter((n) => ID_FILE.test(n));
      } catch {
        names = []; // aún no existe la carpeta
      }
      for (const name of names.slice(0, MAX_SAVED_HOLES)) {
        try {
          const raw = fs.readFileSync(path.join(dir, name), 'utf8');
          const result = validateHole(raw);
          if (!result.ok || `${result.hole.id}.json` !== name) {
            log(`[aviso] Hoyo propio "${name}" ignorado: ${result.errores?.[0] ?? 'el id no coincide con el nombre del archivo'}`);
            continue;
          }
          const hole = result.hole;
          const saved = JSON.parse(raw)?.propio;
          hole.propio = { completado: false, creado: Number(saved?.creado) || 0, modificado: Number(saved?.modificado) || 0 };
          if (result.jugable) {
            hole.propio.completado = verifyRoute(hole);
            registerCustomHole(hole);
          }
          holes.set(hole.id, hole);
        } catch (error) {
          log(`[aviso] Hoyo propio "${name}" ignorado: ${error?.message ?? error}`);
        }
      }
      refreshCourse();
      return holes.size;
    },

    list: () => [...holes.values()].sort((a, b) => b.propio.modificado - a.propio.modificado).map(summary),
    // Los completados, para la sala (id, nombre y par)
    completed: () => [...holes.values()].filter((h) => h.propio.completado).sort((a, b) => a.propio.creado - b.propio.creado).map((h) => ({ id: h.id, nombre: h.nombre, par: h.par })),
    get: (id) => (typeof id === 'string' && holes.has(id) ? structuredClone(holes.get(id)) : null),
    has: isSaved,

    // Guarda (o crea) un hoyo. Sin id válido se le da uno nuevo. Devuelve { ok, id, completado, jugable, avisos } o { ok: false, errores }
    save(raw) {
      if (typeof raw !== 'object' || raw === null) return { ok: false, errores: ['El hoyo no es válido'] };
      const draft = { ...raw };
      if (typeof draft.id !== 'string' || !draft.id.startsWith(CUSTOM_PREFIX)) draft.id = newHoleId(draft.nombre, (id) => holes.has(id));
      const previous = holes.get(draft.id);
      if (!previous && holes.size >= MAX_SAVED_HOLES) return { ok: false, errores: [`Ya hay ${MAX_SAVED_HOLES} hoyos guardados: borra alguno`] };
      const prepared = prepare(draft, previous);
      if (!prepared.ok) return prepared;
      store(prepared.hole, prepared.jugable);
      log(`Hoyo propio guardado: ${prepared.hole.id}${prepared.hole.propio.completado ? ' (completado)' : ' (sin probar)'}.`);
      return { ok: true, id: prepared.hole.id, completado: prepared.hole.propio.completado, jugable: prepared.jugable, avisos: prepared.avisos };
    },

    // Importa un archivo: con un id NUEVO siempre (nunca pisa un hoyo que ya existe)
    importHole(raw) {
      let value = raw;
      if (typeof raw === 'string') {
        const parsed = parseHoleJson(raw);
        if (!parsed.ok) return { ok: false, errores: [parsed.error] };
        value = parsed.value;
      }
      if (typeof value !== 'object' || value === null) return { ok: false, errores: ['El archivo no es un hoyo'] };
      const copy = { ...value, id: newHoleId(value.nombre, (id) => holes.has(id)) };
      return api.save(copy);
    },

    duplicate(id) {
      const hole = api.get(id);
      if (!hole) return { ok: false, errores: ['Ese hoyo no existe'] };
      return api.save({ ...hole, id: newHoleId(`${hole.nombre}`, (x) => holes.has(x)), nombre: `${hole.nombre} (copia)`.slice(0, 40) });
    },

    rename(id, nombre) {
      const hole = api.get(id);
      if (!hole) return { ok: false, errores: ['Ese hoyo no existe'] };
      return api.save({ ...hole, nombre });
    },

    remove(id) {
      if (!isSaved(id)) return { ok: false, errores: ['Ese hoyo no existe'] };
      try {
        fs.rmSync(fileOf(id), { force: true });
      } catch (error) {
        return { ok: false, errores: [`No se ha podido borrar el archivo: ${error?.message ?? error}`] };
      }
      holes.delete(id);
      unregisterCustomHole(id);
      refreshCourse();
      log(`Hoyo propio borrado: ${id}.`);
      return { ok: true };
    },

    // Registra un hoyo para PROBARLO sin guardarlo. Devuelve { ok, hole } o { ok: false, errores }
    prepareTest(raw) {
      const result = validateHole(raw);
      if (!result.ok) return { ok: false, errores: result.errores, avisos: result.avisos };
      if (!result.jugable) return { ok: false, errores: ['El hoyo tiene avisos de construcción: arréglalos antes de probarlo', ...result.avisos.slice(0, 5)], avisos: result.avisos };
      const hole = result.hole;
      if (testId && testId !== hole.id && !isSaved(testId)) unregisterCustomHole(testId);
      if (!registerCustomHole(hole)) return { ok: false, errores: ['No se puede registrar el hoyo'] };
      testId = isSaved(hole.id) ? null : hole.id;
      return { ok: true, hole };
    },

    // La ruta que ha jugado el editor al probar: ¿emboca de verdad? Devuelve la ruta limpia o null
    checkRoute(hole, route) {
      const result = validateHole({ ...hole, rutaPrueba: route });
      if (!result.ok || !result.hole.rutaPrueba) return null;
      return verifyRoute(result.hole) ? result.hole.rutaPrueba : null;
    },
  };
  return api;
}
