// Validador de hoyos PROPIOS (prompt 26a). Un hoyo creado en el editor, importado de un archivo o recibido por la red
// NO es de fiar: antes de usarlo se limpia y se comprueba aquí. Sin DOM ni sockets (lo usan el servidor, el editor y las
// pruebas).
//
//   validateHole(raw) → { ok, jugable, hole, errores: [texto], avisos: [texto] }
//
// - `hole` es una COPIA LIMPIA hecha con una lista blanca de campos (nada de `__proto__`, `constructor`, campos raros…).
// - `ok` = no hay errores: se puede guardar (como borrador).
// - `jugable` = ok y, además, buildCourse no avisa de nada y existen la salida y el hoyo: se puede jugar en el servidor.
// - Los números fuera de rango son ERRORES (no se recortan en silencio como hace buildObstacles).
// - Un hoyo que se pasa de tamaño se rechaza ANTES de construir nada: así un JSON enorme no cuelga el servidor.
// El formato es el de shared/holes/*.js (ver docs/recorridos-y-piezas.md).

import { SURFACES } from '../constants.js';
import { PIECE_TYPES } from '../course/pieces.js';
import { FLOOR_LOOKS, buildCourse } from '../course/buildCourse.js';
import { WALL_STYLES } from '../course/wallStyles.js';
import { OBSTACLE_TYPES } from '../obstacles/index.js';
import { resolveParams } from '../obstacles/params.js';

// --- Límites ---
export const LIMITS = {
  jsonBytes: 300_000, // tamaño del JSON (texto) de un hoyo
  depth: 8, // anidamiento máximo
  nodes: 60_000, // objetos y números en total (antes de mirar nada más)
  piezas: 400,
  obstaculos: 120,
  decoracion: 200,
  camara: 40,
  marcas: 60,
  golpes: 40, // golpes de una ruta
  coord: 100, // x, z de una pieza: de −100 a 100
  extension: 90, // casillas de ancho o de fondo del recorrido
  nivelMin: -6,
  nivelMax: 20,
  texto: 40, // caracteres de un nombre
  parMin: 1,
  parMax: 10,
};

export const CUSTOM_PREFIX = 'propio-';
const ID_RE = /^propio-[a-z0-9-]{1,40}$/;
export const HOLE_THEMES = ['pradera', 'castillo', 'mazmorras', 'valle', 'cascadas', 'cueva', 'torneo'];
const SIDES = ['N', 'E', 'S', 'O'];
const SUPPORTS = ['auto', 'roca', 'madera', 'muralla', 'ninguno'];
const MATERIALS = Object.keys(SURFACES).filter((name) => !['copa', 'agua', 'tubo'].includes(name));
export const DECOR_TYPES = [
  'torre', 'estandarte', 'antorcha', 'reja', 'cadena', 'barril', 'luz', 'molino', 'oveja', 'vaca', 'valla', 'campo', 'camino',
  'granero', 'roca', 'helecho', 'nenufar', 'tronco', 'cascada', 'tienda', 'puesto', 'banderin', 'escudo', 'lanza', 'gradas',
];
const DECOR_NUMBERS = ['x', 'z', 'nivel', 'y', 'rot', 'escala', 'color', 'alto', 'largo', 'ancho', 'x0', 'x1', 'z0', 'z1', 'margen'];

// Parámetros extra de las piezas (los lee cada tipo en su build). Qué vale en cada uno
const PIECE_PARAMS = {
  inclinacion: { options: ['suave', 'media', 'fuerte'] },
  altura: { min: 0.03, max: 0.4 },
  peralte: { min: 0, max: 0.8 },
  ancho: { min: 0.1, max: 1 },
  profundidad: { min: 0.1, max: 2 },
  sube: { values: [true, false, 1, 2, -1, -2] },
  baranda: { options: ['cuerda', 'cadena', 'baja', 'ninguna'] },
  fondo: { options: ['vacio', 'agua'] },
  forma: { options: ['recto', 'curva'] },
};

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNum = (value) => typeof value === 'number' && Number.isFinite(value);
const safeKey = (key) => key !== '__proto__' && key !== 'constructor' && key !== 'prototype';

// ¿Demasiado profundo o con demasiados nodos? (se mira ANTES de recorrer nada más)
function shapeProblem(value) {
  let nodes = 0;
  const walk = (node, depth) => {
    if (depth > LIMITS.depth) return `está anidado más de ${LIMITS.depth} niveles`;
    if (++nodes > LIMITS.nodes) return 'es demasiado grande';
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem) return problem;
      }
    } else if (isObject(node)) {
      for (const key of Object.keys(node)) {
        const problem = walk(node[key], depth + 1);
        if (problem) return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

// Texto sin caracteres de control y de como mucho `max` caracteres
function cleanText(value, max = LIMITS.texto) {
  if (typeof value !== 'string') return null;
  const text = Array.from(value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).slice(0, max).join('');
  return text;
}

// "pieza #3 (rampa en 2, −1)"
const pieceLabel = (raw, i) => `pieza #${i + 1} (${typeof raw?.tipo === 'string' ? raw.tipo.slice(0, 20) : '?'} en ${raw?.x}, ${raw?.z})`;

// JSON en texto → objeto (con límite de tamaño). { ok, value } o { ok: false, error }
export function parseHoleJson(text) {
  if (typeof text !== 'string') return { ok: false, error: 'El archivo no es un texto' };
  if (text.length > LIMITS.jsonBytes) return { ok: false, error: `El hoyo es demasiado grande (más de ${Math.round(LIMITS.jsonBytes / 1000)} KB)` };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido' };
  }
}

function cleanPieces(list, errors) {
  const pieces = [];
  if (!Array.isArray(list)) {
    errors.push('"piezas" tiene que ser una lista');
    return pieces;
  }
  if (list.length > LIMITS.piezas) {
    errors.push(`Demasiadas piezas (${list.length}; máximo ${LIMITS.piezas})`);
    return pieces;
  }
  const seen = new Set();
  list.forEach((raw, i) => {
    const label = pieceLabel(raw, i);
    const bad = (why) => errors.push(`${label}: ${why}`);
    if (!isObject(raw)) return bad('no es una pieza');
    if (typeof raw.tipo !== 'string' || !Object.hasOwn(PIECE_TYPES, raw.tipo)) return bad('tipo de pieza desconocido');
    if (!Number.isInteger(raw.x) || !Number.isInteger(raw.z) || Math.abs(raw.x) > LIMITS.coord || Math.abs(raw.z) > LIMITS.coord) {
      return bad(`x y z tienen que ser números enteros entre −${LIMITS.coord} y ${LIMITS.coord}`);
    }
    const nivel = raw.nivel ?? 0;
    if (!Number.isInteger(nivel) || nivel < LIMITS.nivelMin || nivel > LIMITS.nivelMax) return bad(`el nivel tiene que ser un entero entre ${LIMITS.nivelMin} y ${LIMITS.nivelMax}`);
    const rot = raw.rot ?? 0;
    if (![0, 90, 180, 270].includes(rot)) return bad('rot tiene que ser 0, 90, 180 o 270');
    const key = `${raw.x},${raw.z}`;
    if (seen.has(key)) return bad('hay otra pieza en la misma casilla');
    seen.add(key);

    const piece = { tipo: raw.tipo, x: raw.x, z: raw.z, rot, nivel };
    for (const field of ['material', 'materialPared']) {
      if (raw[field] === undefined) continue;
      if (!MATERIALS.includes(raw[field])) return bad(`${field} "${String(raw[field]).slice(0, 20)}" no existe (usa ${MATERIALS.join(', ')})`);
      piece[field] = raw[field];
    }
    if (raw.estiloPared !== undefined) {
      if (!WALL_STYLES.includes(raw.estiloPared)) return bad(`estiloPared no válido (usa ${WALL_STYLES.join(', ')})`);
      piece.estiloPared = raw.estiloPared;
    }
    if (raw.aspecto !== undefined) {
      if (!FLOOR_LOOKS.includes(raw.aspecto)) return bad(`aspecto no válido (usa ${FLOOR_LOOKS.join(', ')})`);
      piece.aspecto = raw.aspecto;
    }
    if (raw.soportes !== undefined) {
      if (!SUPPORTS.includes(raw.soportes)) return bad(`soportes no válido (usa ${SUPPORTS.join(', ')})`);
      piece.soportes = raw.soportes;
    }
    for (const field of ['abierto', 'pared']) {
      if (raw[field] === undefined) continue;
      if (!Array.isArray(raw[field]) || raw[field].length > 4 || !raw[field].every((side) => SIDES.includes(side))) return bad(`${field} tiene que ser una lista de lados (${SIDES.join(', ')})`);
      piece[field] = [...new Set(raw[field])];
    }
    for (const [name, spec] of Object.entries(PIECE_PARAMS)) {
      if (raw[name] === undefined) continue;
      const value = raw[name];
      const ok = spec.options ? spec.options.includes(value) : spec.values ? spec.values.includes(value) : isNum(value) && value >= spec.min && value <= spec.max;
      if (!ok) return bad(`${name} vale ${JSON.stringify(value)?.slice(0, 20)}, que no es válido`);
      piece[name] = value;
    }
    const known = new Set(['tipo', 'x', 'z', 'rot', 'nivel', 'material', 'materialPared', 'estiloPared', 'aspecto', 'soportes', 'abierto', 'pared', ...Object.keys(PIECE_PARAMS)]);
    const extra = Object.keys(raw).filter((k) => !known.has(k));
    if (extra.length) return bad(`campo desconocido "${extra[0].slice(0, 20)}"`);
    pieces.push(piece);
  });
  return pieces;
}

function cleanObstacles(list, errors) {
  const result = [];
  if (list === undefined) return result;
  if (!Array.isArray(list)) {
    errors.push('"obstaculos" tiene que ser una lista');
    return result;
  }
  if (list.length > LIMITS.obstaculos) {
    errors.push(`Demasiados obstáculos (${list.length}; máximo ${LIMITS.obstaculos})`);
    return result;
  }
  list.forEach((raw, i) => {
    const label = `obstáculo #${i + 1} (${typeof raw?.tipo === 'string' ? raw.tipo.slice(0, 20) : '?'} en ${raw?.x}, ${raw?.z})`;
    const bad = (why) => errors.push(`${label}: ${why}`);
    if (!isObject(raw)) return bad('no es un obstáculo');
    if (typeof raw.tipo !== 'string' || !Object.hasOwn(OBSTACLE_TYPES, raw.tipo)) return bad('tipo de obstáculo desconocido');
    if (!isNum(raw.x) || !isNum(raw.z) || Math.abs(raw.x) > LIMITS.coord || Math.abs(raw.z) > LIMITS.coord) return bad('x y z tienen que ser números entre −100 y 100');
    for (const field of ['nivel', 'rot']) if (raw[field] !== undefined && (!isNum(raw[field]) || Math.abs(raw[field]) > 1000)) return bad(`${field} no es válido`);
    const type = OBSTACLE_TYPES[raw.tipo];
    const schema = { desfase: { default: 0, min: -1000, max: 1000 }, nombre: { default: '', string: true }, ...type.params };
    const extra = Object.keys(raw).filter((k) => !['tipo', 'x', 'z', 'nivel', 'rot'].includes(k) && !Object.hasOwn(schema, k));
    if (extra.length) return bad(`campo desconocido "${extra[0].slice(0, 20)}"`);
    const problems = [];
    // resolveParams avisa de cada valor fuera de rango o de tipo: aquí, eso es un error
    resolveParams(schema, raw, (message) => problems.push(message), label);
    if (problems.length) return bad(problems[0].replace(`${label}: `, ''));
    const obstacle = { tipo: raw.tipo, x: raw.x, z: raw.z };
    if (raw.nivel !== undefined) obstacle.nivel = raw.nivel;
    if (raw.rot !== undefined) obstacle.rot = raw.rot;
    for (const name of Object.keys(schema)) {
      if (raw[name] === undefined) continue;
      obstacle[name] = typeof raw[name] === 'string' ? cleanText(raw[name]) : structuredClone(raw[name]);
    }
    result.push(obstacle);
  });
  return result;
}

function cleanDecoration(list, errors) {
  const result = [];
  if (list === undefined) return result;
  if (!Array.isArray(list)) {
    errors.push('"decoracion" tiene que ser una lista');
    return result;
  }
  if (list.length > LIMITS.decoracion) {
    errors.push(`Demasiada decoración (${list.length}; máximo ${LIMITS.decoracion})`);
    return result;
  }
  list.forEach((raw, i) => {
    const label = `decoración #${i + 1}`;
    if (!isObject(raw) || typeof raw.tipo !== 'string' || !DECOR_TYPES.includes(raw.tipo)) return errors.push(`${label}: tipo desconocido`);
    const item = { tipo: raw.tipo };
    for (const name of DECOR_NUMBERS) {
      if (raw[name] === undefined) continue;
      if (!isNum(raw[name]) || Math.abs(raw[name]) > 1000) return errors.push(`${label} (${raw.tipo}): ${name} no es un número válido`);
      item[name] = raw[name];
    }
    if (raw.publico !== undefined) item.publico = Boolean(raw.publico);
    if (raw.puntos !== undefined) {
      if (!Array.isArray(raw.puntos) || raw.puntos.length > 60 || !raw.puntos.every((p) => isObject(p) && isNum(p.x) && isNum(p.z))) return errors.push(`${label} (${raw.tipo}): puntos no válidos`);
      item.puntos = raw.puntos.map((p) => ({ x: p.x, z: p.z }));
    }
    result.push(item);
  });
  return result;
}

// Una ruta de golpes: { angulo, velocidad } o { objetivo: { x, z } | 'hoyo', velocidad? }, con momento y salto opcionales
function cleanRoute(list, name, errors) {
  if (list === undefined) return undefined;
  if (!Array.isArray(list) || list.length > LIMITS.golpes) {
    errors.push(`"${name}" tiene que ser una lista de como mucho ${LIMITS.golpes} golpes`);
    return undefined;
  }
  const route = [];
  for (const [i, raw] of list.entries()) {
    const bad = (why) => errors.push(`${name}, golpe ${i + 1}: ${why}`);
    if (!isObject(raw)) return void bad('no es un golpe');
    const shot = {};
    if (raw.objetivo !== undefined) {
      if (raw.objetivo === 'hoyo') shot.objetivo = 'hoyo';
      else if (isObject(raw.objetivo) && isNum(raw.objetivo.x) && isNum(raw.objetivo.z)) shot.objetivo = { x: raw.objetivo.x, z: raw.objetivo.z };
      else return void bad('el objetivo no es válido');
    } else if (isNum(raw.angulo)) {
      shot.angulo = raw.angulo;
    } else return void bad('falta el ángulo o el objetivo');
    if (raw.velocidad !== undefined) {
      if (!isNum(raw.velocidad) || raw.velocidad <= 0 || raw.velocidad > 10) return void bad('la velocidad tiene que estar entre 0 y 10 m/s');
      shot.velocidad = raw.velocidad;
    } else if (shot.objetivo !== 'hoyo') return void bad('falta la velocidad');
    if (raw.en !== undefined) {
      if (!isNum(raw.en) || raw.en < 0 || raw.en > 3600) return void bad('"en" (el instante del golpe) no es válido');
      shot.en = raw.en;
    }
    if (raw.momento !== undefined) {
      const m = raw.momento;
      if (!isObject(m) || !isNum(m.periodo) || !isNum(m.desde) || !isNum(m.hasta) || m.periodo <= 0 || m.periodo > 600) return void bad('el momento no es válido');
      shot.momento = { periodo: m.periodo, desde: m.desde, hasta: m.hasta };
    }
    if (raw.salto !== undefined) {
      const s = raw.salto;
      const z = s?.zona;
      if (!isObject(s) || !isObject(z) || !['x0', 'x1', 'z0', 'z1'].every((k) => isNum(z[k]))) return void bad('el salto no es válido');
      shot.salto = { nombre: cleanText(s.nombre ?? '') ?? '', zona: { x0: z.x0, x1: z.x1, z0: z.z0, z1: z.z1 } };
      if (isNum(z.nivel)) shot.salto.zona.nivel = z.nivel;
      if (s.tipo === 'parada') shot.salto.tipo = 'parada';
    }
    route.push(shot);
  }
  return route;
}

// Revisa y limpia un hoyo. `raw` puede ser el objeto o su JSON en texto.
export function validateHole(raw) {
  const errores = [];
  const avisos = [];
  const fail = (...messages) => ({ ok: false, jugable: false, hole: null, errores: [...errores, ...messages], avisos });

  if (typeof raw === 'string') {
    const parsed = parseHoleJson(raw);
    if (!parsed.ok) return fail(parsed.error);
    raw = parsed.value;
  }
  if (!isObject(raw)) return fail('El hoyo tiene que ser un objeto');
  const shape = shapeProblem(raw);
  if (shape) return fail(`El hoyo ${shape}`);
  let bytes = 0;
  try {
    bytes = JSON.stringify(raw).length;
  } catch {
    return fail('El hoyo no se puede leer');
  }
  if (bytes > LIMITS.jsonBytes) return fail(`El hoyo es demasiado grande (más de ${Math.round(LIMITS.jsonBytes / 1000)} KB)`);

  // --- Datos generales ---
  if (typeof raw.id !== 'string' || !ID_RE.test(raw.id)) errores.push(`El id tiene que empezar por "${CUSTOM_PREFIX}" y llevar solo letras minúsculas, números y guiones`);
  const nombre = cleanText(raw.nombre ?? '');
  if (nombre === null || nombre.length === 0) errores.push('El hoyo necesita un nombre');
  const par = raw.par ?? 3;
  if (!Number.isInteger(par) || par < LIMITS.parMin || par > LIMITS.parMax) errores.push(`El par tiene que ser un entero entre ${LIMITS.parMin} y ${LIMITS.parMax}`);
  const tema = raw.tema ?? 'pradera';
  if (!HOLE_THEMES.includes(tema)) errores.push(`El tema "${String(tema).slice(0, 20)}" no existe (usa ${HOLE_THEMES.join(', ')})`);

  const hole = { id: raw.id, nombre: nombre ?? '', par, tema };
  if (raw.tiempo !== undefined) {
    if (!isNum(raw.tiempo) || raw.tiempo < 10 || raw.tiempo > 600) errores.push('El tiempo recomendado tiene que estar entre 10 y 600 s');
    else hole.tiempo = raw.tiempo;
  }
  if (raw.terreno !== undefined) {
    if (!isObject(raw.terreno) || !isNum(raw.terreno.colinas) || raw.terreno.colinas < 0 || raw.terreno.colinas > 3) errores.push('Las colinas del terreno tienen que estar entre 0 y 3');
    else hole.terreno = { colinas: raw.terreno.colinas };
  }
  if (raw.estiloPared !== undefined) {
    if (!WALL_STYLES.includes(raw.estiloPared)) errores.push(`estiloPared no válido (usa ${WALL_STYLES.join(', ')})`);
    else hole.estiloPared = raw.estiloPared;
  }
  if (raw.materialPared !== undefined) {
    if (!MATERIALS.includes(raw.materialPared)) errores.push('materialPared no existe');
    else hole.materialPared = raw.materialPared;
  }
  if (raw.soportes !== undefined) {
    if (!SUPPORTS.includes(raw.soportes)) errores.push(`soportes no válido (usa ${SUPPORTS.join(', ')})`);
    else hole.soportes = raw.soportes;
  }

  hole.piezas = cleanPieces(raw.piezas, errores);
  hole.obstaculos = cleanObstacles(raw.obstaculos, errores);
  hole.decoracion = cleanDecoration(raw.decoracion, errores);

  // Cámara de la presentación, marcas y rutas (las rutas las pone el editor al probar; un archivo importado puede traerlas)
  if (raw.camara !== undefined) {
    if (!Array.isArray(raw.camara) || raw.camara.length > LIMITS.camara || !raw.camara.every((c) => isObject(c) && isNum(c.x) && isNum(c.z))) errores.push('"camara" no es válida');
    else hole.camara = raw.camara.map((c) => ({ x: c.x, z: c.z, nivel: isNum(c.nivel) ? c.nivel : 0 }));
  }
  if (raw.marcas !== undefined) {
    if (!Array.isArray(raw.marcas) || raw.marcas.length > LIMITS.marcas || !raw.marcas.every((m) => isObject(m) && isNum(m.x) && isNum(m.y) && isNum(m.z) && typeof m.texto === 'string')) errores.push('"marcas" no es válida');
    else hole.marcas = raw.marcas.map((m) => ({ x: m.x, y: m.y, z: m.z, texto: cleanText(m.texto, 20) }));
  }
  for (const name of ['rutaPrueba', 'rutaAtajo', 'rutaAlternativa']) {
    const route = cleanRoute(raw[name], name, errores);
    if (route) hole[name] = route;
  }
  if (raw.atajos !== undefined) {
    const okShortcuts = Array.isArray(raw.atajos) && raw.atajos.length <= 10 && raw.atajos.every((a) => isObject(a) && Array.isArray(a.angulo) && a.angulo.length === 2 && a.angulo.every(isNum) && Array.isArray(a.fuerza) && a.fuerza.length === 2 && a.fuerza.every(isNum));
    if (!okShortcuts) errores.push('"atajos" no es válido');
    else hole.atajos = raw.atajos.map((a) => ({ nombre: cleanText(a.nombre ?? '') ?? '', angulo: [...a.angulo], fuerza: [...a.fuerza] }));
  }
  // Lo que guarda el servidor sobre el hoyo (el cliente no manda: el servidor lo pisa)
  if (isObject(raw.propio)) {
    hole.propio = { completado: raw.propio.completado === true, creado: isNum(raw.propio.creado) ? raw.propio.creado : 0, modificado: isNum(raw.propio.modificado) ? raw.propio.modificado : 0 };
    if (typeof raw.propio.huella === 'string' && raw.propio.huella.length <= 64) hole.propio.huella = raw.propio.huella;
  }

  // --- Comprobaciones del recorrido entero ---
  const count = (tipo) => hole.piezas.filter((p) => p.tipo === tipo).length;
  if (errores.length === 0) {
    if (count('salida') !== 1) errores.push(`Tiene que haber exactamente una pieza "salida" (hay ${count('salida')})`);
    if (count('hoyo') !== 1) errores.push(`Tiene que haber exactamente una pieza "hoyo" (hay ${count('hoyo')})`);
    const xs = hole.piezas.map((p) => p.x);
    const zs = hole.piezas.map((p) => p.z);
    if (xs.length && (Math.max(...xs) - Math.min(...xs) + 1 > LIMITS.extension || Math.max(...zs) - Math.min(...zs) + 1 > LIMITS.extension)) {
      errores.push(`El recorrido es demasiado extenso (máximo ${LIMITS.extension} × ${LIMITS.extension} casillas)`);
    }
  }
  if (errores.length > 0) return { ok: false, jugable: false, hole: errores.length ? hole : null, errores, avisos };

  // buildCourse con el hoyo ya limpio. Sus avisos (piezas que no encajan…) no impiden guardar, pero sí jugarlo
  let course = null;
  const warn = console.warn;
  console.warn = () => {}; // buildCourse escribe cada aviso en la consola: aquí los recogemos nosotros
  try {
    course = buildCourse(hole);
  } catch (error) {
    errores.push(`No se puede construir el hoyo: ${String(error?.message ?? error).slice(0, 200)}`);
  } finally {
    console.warn = warn;
  }
  if (course) avisos.push(...course.warnings);
  if (errores.length > 0) return { ok: false, jugable: false, hole, errores, avisos };
  return { ok: true, jugable: avisos.length === 0 && Boolean(course.spawn && course.hole), hole, errores, avisos };
}
