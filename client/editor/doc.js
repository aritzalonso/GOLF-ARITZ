// El documento del editor de hoyos (prompt 26a). Módulo PURO y sin estado: cada operación recibe un documento y devuelve
// OTRO nuevo (o el mismo, si no cambia nada). Así deshacer/rehacer es solo guardar los documentos (history.js).
//
// doc = { meta: { id, nombre, par, tema, tiempo?, colinas, estiloPared?, materialPared?, soportes? },
//         piezas: [ { tipo, x, z, rot, nivel, …opciones } ], obstaculos: [ … ], decoracion: [ … ], rutaPrueba: [golpes] | null }
// Es el hoyo de shared/holes con los datos generales agrupados en `meta`. toHole(doc) lo convierte en un hoyo de verdad.
//
// Cualquier cambio que pueda cambiar cómo se juega (piezas, obstáculos, paredes, soportes, colinas) borra la ruta de
// prueba: el hoyo vuelve a estar "sin probar". Cambiar el nombre, el par, el tema o la decoración no la borra.

const KINDS = ['piezas', 'obstaculos', 'decoracion'];
const PLAY_META = ['colinas', 'estiloPared', 'materialPared', 'soportes']; // lo de `meta` que cambia el juego

export const cellKey = (x, z) => `${x},${z}`;

export function emptyMeta() {
  return { id: null, nombre: 'Mi hoyo', par: 3, tema: 'pradera', colinas: 1 };
}

// Un hoyo de partida que ya se puede probar: la salida, un camino recto de 3 casillas y el hoyo
export function newDoc() {
  return {
    meta: emptyMeta(),
    piezas: [
      { tipo: 'salida', x: 0, z: 0, rot: 0, nivel: 0 },
      { tipo: 'suelo', x: 0, z: -1, rot: 0, nivel: 0 },
      { tipo: 'suelo', x: 0, z: -2, rot: 0, nivel: 0 },
      { tipo: 'suelo', x: 0, z: -3, rot: 0, nivel: 0 },
      { tipo: 'hoyo', x: 0, z: -4, rot: 0, nivel: 0 },
    ],
    obstaculos: [],
    decoracion: [],
    rutaPrueba: null,
  };
}

// --- Piezas ---

export const pieceIndexAt = (doc, x, z) => doc.piezas.findIndex((p) => p.x === x && p.z === z);

const clearRoute = (doc) => (doc.rutaPrueba ? { ...doc, rutaPrueba: null } : doc);
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Pone una pieza (la que hubiera en esa casilla se sustituye). Solo puede haber una salida y un hoyo: al poner otra, la
// anterior se quita (se "mueve")
export function placePiece(doc, piece) {
  const at = pieceIndexAt(doc, piece.x, piece.z);
  if (at >= 0 && sameJson(doc.piezas[at], piece)) return doc;
  let piezas = doc.piezas.filter((_, i) => i !== at);
  if (piece.tipo === 'salida' || piece.tipo === 'hoyo') piezas = piezas.filter((p) => p.tipo !== piece.tipo);
  piezas.push(piece);
  return clearRoute({ ...doc, piezas });
}

export function removePiece(doc, index) {
  if (index < 0 || index >= doc.piezas.length) return doc;
  return clearRoute({ ...doc, piezas: doc.piezas.filter((_, i) => i !== index) });
}

// Cambia datos de una pieza ({ campo: valor }; un valor `undefined` quita el campo)
export function updatePiece(doc, index, patch) {
  const old = doc.piezas[index];
  if (!old) return doc;
  const next = applyPatch(old, patch);
  if (sameJson(next, old)) return doc;
  const piezas = doc.piezas.slice();
  piezas[index] = next;
  return clearRoute({ ...doc, piezas });
}

// --- Obstáculos y decoración ---

export function addItem(doc, kind, item) {
  if (kind !== 'obstaculos' && kind !== 'decoracion') return doc;
  const next = { ...doc, [kind]: [...doc[kind], item] };
  return kind === 'obstaculos' ? clearRoute(next) : next;
}

export function updateItem(doc, kind, index, patch) {
  if (kind !== 'obstaculos' && kind !== 'decoracion') return doc;
  const old = doc[kind][index];
  if (!old) return doc;
  const next = applyPatch(old, patch);
  if (sameJson(next, old)) return doc;
  const list = doc[kind].slice();
  list[index] = next;
  const result = { ...doc, [kind]: list };
  return kind === 'obstaculos' ? clearRoute(result) : result;
}

export function removeItem(doc, kind, index) {
  if (kind !== 'obstaculos' && kind !== 'decoracion') return doc;
  if (index < 0 || index >= doc[kind].length) return doc;
  const result = { ...doc, [kind]: doc[kind].filter((_, i) => i !== index) };
  return kind === 'obstaculos' ? clearRoute(result) : result;
}

// Lo mismo para piezas, obstáculos y decoración con una "referencia": { kind: 'piezas' | 'obstaculos' | 'decoracion', index }
export function updateRef(doc, ref, patch) {
  return ref.kind === 'piezas' ? updatePiece(doc, ref.index, patch) : updateItem(doc, ref.kind, ref.index, patch);
}
export function removeRef(doc, ref) {
  return ref.kind === 'piezas' ? removePiece(doc, ref.index) : removeItem(doc, ref.kind, ref.index);
}
export const itemOf = (doc, ref) => (ref && KINDS.includes(ref.kind) ? (doc[ref.kind][ref.index] ?? null) : null);

// --- Datos generales ---

export function setMeta(doc, patch) {
  const meta = applyPatch(doc.meta, patch);
  if (sameJson(meta, doc.meta)) return doc;
  const next = { ...doc, meta };
  return Object.keys(patch).some((key) => PLAY_META.includes(key)) ? clearRoute(next) : next;
}

// La ruta de prueba que ha comprobado el servidor (no es un cambio del hoyo: no borra nada)
export function setRoute(doc, route) {
  return { ...doc, rutaPrueba: route ?? null };
}

// --- De documento a hoyo y al revés ---

export function toHole(doc) {
  const { meta } = doc;
  const hole = { id: meta.id ?? undefined, nombre: meta.nombre, par: meta.par, tema: meta.tema };
  if (meta.tiempo !== undefined) hole.tiempo = meta.tiempo;
  hole.terreno = { colinas: meta.colinas ?? 1 };
  for (const key of ['estiloPared', 'materialPared', 'soportes']) if (meta[key] !== undefined) hole[key] = meta[key];
  hole.piezas = doc.piezas.map((p) => ({ ...p }));
  hole.obstaculos = doc.obstaculos.map((o) => ({ ...o }));
  hole.decoracion = doc.decoracion.map((d) => ({ ...d }));
  if (doc.rutaPrueba?.length) hole.rutaPrueba = doc.rutaPrueba.map((s) => ({ ...s }));
  return hole;
}

export function fromHole(hole) {
  const meta = { id: hole.id ?? null, nombre: hole.nombre ?? 'Mi hoyo', par: hole.par ?? 3, tema: hole.tema ?? 'pradera', colinas: hole.terreno?.colinas ?? 1 };
  if (hole.tiempo !== undefined) meta.tiempo = hole.tiempo;
  for (const key of ['estiloPared', 'materialPared', 'soportes']) if (hole[key] !== undefined) meta[key] = hole[key];
  return {
    meta,
    piezas: (hole.piezas ?? []).map((p) => ({ rot: 0, nivel: 0, ...p })),
    obstaculos: (hole.obstaculos ?? []).map((o) => ({ ...o })),
    decoracion: (hole.decoracion ?? []).map((d) => ({ ...d })),
    rutaPrueba: hole.rutaPrueba?.length ? hole.rutaPrueba.map((s) => ({ ...s })) : null,
  };
}

function applyPatch(base, patch) {
  const next = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return next;
}
