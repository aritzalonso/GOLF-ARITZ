// Pruebas de las partes PURAS del editor de hoyos (prompt 26a, npm run test:editor): el historial (deshacer y rehacer),
// el documento, la paleta y los campos del panel de propiedades. Sin navegador.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { createHistory } from '../client/editor/history.js';
import { newDoc, placePiece, removePiece, updatePiece, addItem, updateItem, removeItem, updateRef, removeRef, itemOf, setMeta, setRoute, toHole, fromHole, pieceIndexAt } from '../client/editor/doc.js';
import { PALETTE, PALETTE_ITEMS, missingFromPalette, newItemAt, paletteItem } from '../client/editor/paletteData.js';
import { pieceFields, obstacleFields, decorFields, PIECE_COMMON } from '../client/editor/fields.js';
import { validateHole } from '../shared/holes/validateHole.js';
import { OBSTACLE_TYPES } from '../shared/obstacles/index.js';
import { PIECE_TYPES } from '../shared/course/pieces.js';
import * as THREE from 'three';
import { pickCell, pickElement, cellsBetween } from '../client/editor/picking.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const quiet = (fn) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = warn;
  }
};
const withId = (doc) => ({ ...doc, meta: { ...doc.meta, id: 'propio-prueba' } });

// ---------------- Historial ----------------
{
  const h = createHistory('a');
  check('Historial: al empezar no hay nada que deshacer ni rehacer', !h.canUndo && !h.canRedo && h.state === 'a');
  h.commit('b');
  h.commit('c');
  check('Historial: dos cambios = dos pasos', h.undoSteps === 2 && h.state === 'c');
  check('Historial: deshacer vuelve atrás', h.undo() === 'b' && h.undo() === 'a' && h.undo() === null && h.state === 'a');
  check('Historial: rehacer los vuelve a poner', h.canRedo && h.redo() === 'b' && h.redo() === 'c' && h.redo() === null);
  h.undo();
  h.commit('d');
  check('Historial: un cambio nuevo después de deshacer borra lo que se podía rehacer', !h.canRedo && h.state === 'd');
  check('Historial: un cambio que no cambia nada no apunta un paso', (() => { const steps = h.undoSteps; h.commit('d'); return h.undoSteps === steps; })());

  const g = createHistory(0);
  g.begin();
  for (let i = 1; i <= 10; i++) g.commit(i);
  check('Historial: dentro de un grupo, nada se apunta hasta el final', g.undoSteps === 0 && g.state === 10);
  g.end();
  check('Historial: el grupo entero es UN paso (arrastrar para colocar varias piezas)', g.undoSteps === 1 && g.undo() === 0 && g.redo() === 10);
  g.begin();
  g.end();
  check('Historial: un grupo vacío no apunta nada', g.undoSteps === 1);

  const l = createHistory(0, { limit: 5 });
  for (let i = 1; i <= 20; i++) l.commit(i);
  check('Historial: el límite olvida lo más antiguo', l.undoSteps === 5 && (() => { let n = 0; while (l.undo() !== null) n++; return n === 5 && l.state === 15; })());

  const s = createHistory('x');
  s.commit('y');
  check('Historial: "dirty" dice si hay cambios sin guardar', s.dirty);
  s.markSaved();
  check('Historial: guardado → limpio', !s.dirty);
  s.undo();
  check('Historial: deshacer lo guardado → sucio de nuevo', s.dirty);
  s.redo();
  check('Historial: y volver a lo guardado → limpio', !s.dirty);
  s.reset('z');
  check('Historial: reset empieza de cero', s.state === 'z' && !s.canUndo && !s.canRedo && !s.dirty);
}

// ---------------- Documento ----------------
{
  const doc = withId(newDoc());
  const result = quiet(() => validateHole(toHole(doc)));
  check('Documento: el hoyo inicial es válido y jugable', result.ok && result.jugable, result.errores.join(' | '));

  const a = placePiece(doc, { tipo: 'suelo', x: 1, z: -1, rot: 0, nivel: 0 });
  check('Documento: colocar una pieza crea otro documento y no toca el anterior', a !== doc && doc.piezas.length === 5 && a.piezas.length === 6);
  check('Documento: colocar la misma pieza en el mismo sitio no cambia nada (el mismo documento)', placePiece(a, { tipo: 'suelo', x: 1, z: -1, rot: 0, nivel: 0 }) === a);
  const b = placePiece(a, { tipo: 'rampa', x: 1, z: -1, rot: 90, nivel: 0 });
  check('Documento: colocar en una casilla ocupada la sustituye', b.piezas.length === 6 && b.piezas[pieceIndexAt(b, 1, -1)].tipo === 'rampa');
  const moved = placePiece(b, { tipo: 'salida', x: 3, z: 3, rot: 0, nivel: 0 });
  check('Documento: solo puede haber una salida (poner otra la mueve)', moved.piezas.filter((p) => p.tipo === 'salida').length === 1 && pieceIndexAt(moved, 0, 0) === -1 && moved.piezas.some((p) => p.tipo === 'salida' && p.x === 3));
  const movedHole = placePiece(b, { tipo: 'hoyo', x: 5, z: 5, rot: 0, nivel: 0 });
  check('Documento: y solo un hoyo', movedHole.piezas.filter((p) => p.tipo === 'hoyo').length === 1);
  const removed = removePiece(b, pieceIndexAt(b, 1, -1));
  check('Documento: borrar una pieza', removed.piezas.length === 5 && pieceIndexAt(removed, 1, -1) === -1 && removePiece(removed, 99) === removed);
  const rotated = updatePiece(doc, 1, { rot: 90, material: 'hielo' });
  check('Documento: cambiar datos de una pieza', rotated.piezas[1].rot === 90 && rotated.piezas[1].material === 'hielo' && doc.piezas[1].rot === 0);
  check('Documento: quitar un campo con undefined', !('material' in updatePiece(rotated, 1, { material: undefined }).piezas[1]));
  check('Documento: cambiar a lo mismo no cambia nada', updatePiece(doc, 1, { rot: 0 }) === doc);

  // Obstáculos y decoración
  const withObstacle = addItem(doc, 'obstaculos', { tipo: 'molino', x: 0, z: -2, nivel: 0, rot: 0 });
  check('Documento: añadir un obstáculo', withObstacle.obstaculos.length === 1 && doc.obstaculos.length === 0);
  const tuned = updateItem(withObstacle, 'obstaculos', 0, { velocidad: 0.5 });
  check('Documento: cambiar un parámetro del obstáculo', tuned.obstaculos[0].velocidad === 0.5);
  check('Documento: quitar un obstáculo', removeItem(tuned, 'obstaculos', 0).obstaculos.length === 0);
  check('Documento: referencias (updateRef/removeRef/itemOf) valen para los tres tipos', (() => {
    let d = addItem(doc, 'decoracion', { tipo: 'roca', x: 3, z: 3 });
    d = updateRef(d, { kind: 'decoracion', index: 0 }, { escala: 2 });
    const ok1 = itemOf(d, { kind: 'decoracion', index: 0 }).escala === 2;
    d = removeRef(d, { kind: 'decoracion', index: 0 });
    const ok2 = d.decoracion.length === 0;
    const ok3 = updateRef(doc, { kind: 'piezas', index: 1 }, { rot: 180 }).piezas[1].rot === 180 && removeRef(doc, { kind: 'piezas', index: 1 }).piezas.length === 4;
    return ok1 && ok2 && ok3 && itemOf(doc, { kind: 'piezas', index: 99 }) === null && itemOf(doc, null) === null;
  })());

  // La ruta de prueba: lo que cambia el juego la borra
  const route = [{ angulo: 0, velocidad: 5 }];
  const tested = setRoute(doc, route);
  check('Documento: la ruta de prueba se guarda en el documento', tested.rutaPrueba === route && toHole(tested).rutaPrueba.length === 1);
  check('Documento: poner una pieza la borra ("sin probar")', placePiece(tested, { tipo: 'suelo', x: 1, z: -1, rot: 0, nivel: 0 }).rutaPrueba === null);
  check('Documento: cambiar un obstáculo la borra', addItem(tested, 'obstaculos', { tipo: 'seta', x: 0, z: -2 }).rutaPrueba === null);
  check('Documento: cambiar el nombre, el par o el tema NO la borra', setMeta(tested, { nombre: 'Otro', par: 4, tema: 'castillo' }).rutaPrueba === route);
  check('Documento: cambiar los soportes o las colinas SÍ la borra', setMeta(tested, { soportes: 'roca' }).rutaPrueba === null && setMeta(tested, { colinas: 2 }).rutaPrueba === null);
  check('Documento: añadir decoración NO la borra', addItem(tested, 'decoracion', { tipo: 'roca', x: 4, z: 4 }).rutaPrueba === route);
  const canon = (value) => JSON.stringify(value, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
  check('Documento: ida y vuelta hoyo ↔ documento', canon(toHole(fromHole(toHole(tested)))) === canon(toHole(tested)));
}

// ---------------- Paleta ----------------
{
  const missing = missingFromPalette();
  check('Paleta: están TODAS las piezas, obstáculos y decoración del juego', missing.length === 0, missing.join(', '));
  const kinds = PALETTE.map((g) => g.id);
  check('Paleta: los 7 grupos del prompt', ['suelos', 'rampas', 'curvas', 'agua', 'moviles', 'actuan', 'decoracion'].every((id) => kinds.includes(id)), kinds.join(', '));
  const dup = PALETTE_ITEMS.filter((item, i) => PALETTE_ITEMS.findIndex((o) => o.kind === item.kind && o.tipo === item.tipo) !== i);
  check('Paleta: ningún elemento repetido', dup.length === 0, dup.map((d) => d.tipo).join(', '));
  check('Paleta: cada elemento tiene nombre y ayuda', PALETTE_ITEMS.every((i) => i.nombre && i.ayuda));

  // Cada elemento, colocado con sus datos por defecto, da un hoyo válido
  const problems = [];
  const base = withId(newDoc());
  for (const item of PALETTE_ITEMS) {
    const data = newItemAt(item, { x: 2, z: -2, nivel: 0, rot: 0 });
    let doc = base;
    if (item.kind === 'piezas') doc = placePiece(base, data);
    else doc = addItem(placePiece(base, { tipo: 'suelo', x: 2, z: -2, rot: 0, nivel: 0 }), item.kind, data);
    const result = quiet(() => validateHole(toHole(doc)));
    if (!result.ok) problems.push(`${item.tipo}: ${result.errores[0]}`);
  }
  check('Paleta: cada elemento colocado con sus datos por defecto da un hoyo válido', problems.length === 0, problems.slice(0, 3).join(' | '));
  check('Paleta: paletteItem busca por tipo', paletteItem('piezas', 'rampa')?.nombre === 'Rampa' && paletteItem('piezas', 'nada') === null);
}

// ---------------- Campos del panel ----------------
{
  const all = Object.keys(PIECE_TYPES).every((tipo) => {
    const f = pieceFields(tipo);
    return f.common === PIECE_COMMON && Array.isArray(f.extra);
  });
  check('Campos: toda pieza tiene sus campos', all);
  const obstacleOk = Object.keys(OBSTACLE_TYPES).every((tipo) => obstacleFields(tipo).length >= 1 && obstacleFields(tipo).every((f) => f.name && f.label && f.type));
  check('Campos: todo obstáculo tiene campos (sacados de su esquema)', obstacleOk);
  const schemaNames = (tipo) => Object.keys(OBSTACLE_TYPES[tipo].params);
  check('Campos: un campo por cada parámetro del esquema', Object.keys(OBSTACLE_TYPES).every((tipo) => schemaNames(tipo).every((name) => obstacleFields(tipo).some((f) => f.name === name))));
  check('Campos: los de un molino son los de su esquema (velocidad, aspas, sentido…)', ['velocidad', 'aspas', 'sentido', 'aspecto'].every((n) => obstacleFields('molino').some((f) => f.name === n)));
  check('Campos: decoración con campos propios', decorFields('valla').some((f) => f.name === 'largo') && decorFields('torre').some((f) => f.name === 'escala') && Array.isArray(decorFields('reja')));
  // Un valor extremo de cada campo numérico, puesto en un obstáculo, tiene que pasar el validador (los límites del panel = los del juego)
  const bad = [];
  for (const tipo of Object.keys(OBSTACLE_TYPES)) {
    for (const f of obstacleFields(tipo).filter((x) => x.type === 'number')) {
      for (const value of [f.min ?? f.default, f.max ?? f.default]) {
        const doc = addItem(withId(newDoc()), 'obstaculos', { tipo, x: 0, z: -2, nivel: 0, rot: 0, [f.name]: value });
        const result = quiet(() => validateHole(toHole(doc)));
        if (!result.ok) bad.push(`${tipo}.${f.name}=${value}: ${result.errores[0]}`);
      }
    }
  }
  check('Campos: los límites mínimo y máximo de cada campo numérico los acepta el validador', bad.length === 0, bad.slice(0, 2).join(' | '));
  const badPiece = [];
  for (const tipo of Object.keys(PIECE_TYPES)) {
    for (const f of pieceFields(tipo).extra.filter((x) => x.type === 'number')) {
      for (const value of [f.min, f.max]) {
        const doc = placePiece(withId(newDoc()), { tipo, x: 3, z: 3, rot: 0, nivel: 0, [f.name]: value });
        const result = quiet(() => validateHole(toHole(doc)));
        if (!result.ok) badPiece.push(`${tipo}.${f.name}=${value}: ${result.errores[0]}`);
      }
    }
  }
  check('Campos: lo mismo en las piezas', badPiece.length === 0, badPiece.slice(0, 2).join(' | '));
}

console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: editor (partes puras)');
process.exit(failed ? 1 : 0);
