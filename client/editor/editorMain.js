// El editor de hoyos (prompt 26a): junta el documento (doc.js + history.js), la vista 3D (editorView.js), la cámara, el ratón y
// el teclado, la interfaz (editorUI.js) y el servidor (guardar, abrir, probar).
//
// Ratón: clic izquierdo = colocar (arrastrar = varias seguidas) o seleccionar si no hay nada elegido en la paleta;
//        clic derecho sin mover = borrar lo que hay debajo; clic derecho + arrastrar = girar la cámara;
//        botón central (o Mayús + clic derecho) + arrastrar = desplazar; rueda = subir/bajar de nivel; Mayús + rueda = zoom.
// Teclado: R girar · Supr borrar · Ctrl+Z / Ctrl+Y deshacer y rehacer · Ctrl+S guardar · Tab vista 3D/cenital · P probar ·
//          F encuadrar · AvPág/RePág o [ ] nivel · flechas mover lo seleccionado · WASD mover la cámara · Q/E girarla · Esc soltar.

import * as THREE from 'three';
import { C2S } from '@shared/protocol.js';
import { createHistory } from './history.js';
import { newDoc, placePiece, removePiece, updateRef, removeRef, addItem, setMeta, setRoute, itemOf, toHole, fromHole, pieceIndexAt } from './doc.js';
import { paletteItem, newItemAt } from './paletteData.js';
import { createEditorView } from './editorView.js';
import { createEditorCamera } from './editorCamera.js';
import { createEditorUI, h } from './editorUI.js';
import { pickCell, pickElement, cellsBetween } from './picking.js';
import { createThumbnails } from './thumbnails.js';

const REBUILD_DELAY_MS = 140; // el hoyo se reconstruye este rato después del último cambio (no a cada movimiento del ratón)
const MIN_LEVEL = -2;
const MAX_LEVEL = 16;
const DRAG_PIXELS = 5; // clic derecho que se mueve más que esto = girar la cámara (y no borrar)

// Un id nuevo para un hoyo nuevo (el servidor lo acepta tal cual si cumple propio-letras-números-guiones)
const newHoleId = () => `propio-${Math.random().toString(36).slice(2, 10)}`;
const freshDoc = () => {
  const doc = newDoc();
  doc.meta.id = newHoleId();
  return doc;
};
// Borrador (prompt 26a): si se recarga la página con el editor abierto, el hoyo en que se estaba no se pierde
const DRAFT_KEY = 'aritzgolf.editorBorrador';
function loadDraft() {
  try {
    const hole = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
    return hole && Array.isArray(hole.piezas) && hole.piezas.length > 0 ? hole : null;
  } catch {
    return null;
  }
}
function saveDraft(hole) {
  try {
    if (hole) localStorage.setItem(DRAFT_KEY, JSON.stringify(hole));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // sin almacenamiento (ventana privada…): no pasa nada, solo no hay borrador
  }
}
const nameOfItem = (kind, tipo) => paletteItem(kind, tipo)?.nombre ?? tipo;

// network.request(tipo, datos) → promesa; onTest(hoyo) → promesa con la respuesta del servidor; onExit(): volver a la sala
export function createEditor({ scene, renderer, camera, network, getQuality, onTest, onExit }) {
  const history = createHistory(freshDoc());
  const cam = createEditorCamera(camera);
  const view = createEditorView({ scene, renderer, camera, getQuality });
  const raycaster = new THREE.Raycaster();
  const canvas = renderer.domElement;
  const thumbnails = createThumbnails();

  let active = false;
  let tool = { item: null }; // lo elegido en la paleta (null = seleccionar)
  let level = 0;
  let rot = 0;
  let selection = null; // { kind, index }
  let hover = null; // casilla bajo el ratón
  let pointer = { x: 0, y: 0, ndcX: 0, ndcY: 0, inside: false };
  let drag = null; // { type: 'place' | 'rotate' | 'pan' | 'rightclick', ... }
  let rebuildTimer = null;
  let lastBuild = null; // { ms, warnings }
  let serverProblems = []; // errores que ha dicho el servidor al guardar o probar (hasta el siguiente cambio)
  let savedCompleted = false; // el servidor dice que el hoyo guardado está completado
  let busy = false;
  let framed = false;
  let recoveredToast = false;
  let pendingToast = null; // aviso que espera a que el editor esté a la vista (resultado de la prueba)
  const keys = new Set();

  const doc = () => history.state;
  const recovered = loadDraft();
  if (recovered) history.replace(fromHole(recovered)); // sin guardar en el servidor: se ve el puntito de "cambios sin guardar"

  const ui = createEditorUI({
    action: (name) => actions[name]?.(),
    selectPalette,
    field: (name, value) => commit(updateRef(doc(), selection, { [name]: value }), `field-${name}`),
    meta: (name, value) => commit(setMeta(doc(), { [name]: value })),
    focusCell: (cell) => {
      cam.lookAt({ x: cell.x * 2, y: (cell.nivel ?? 0) * 0.5, z: cell.z * 2 });
      level = cell.nivel ?? level;
      refreshAll();
    },
  });

  // --- Estado ---

  function statusOf() {
    if (doc().rutaPrueba) return savedCompleted && !history.dirty ? 'completado' : 'probado';
    return 'sin';
  }

  function counts() {
    return { piezas: doc().piezas.length, obstaculos: doc().obstaculos.length, decoracion: doc().decoracion.length };
  }

  function refreshStatus() {
    ui.setHole({ name: doc().meta.nombre, dirty: history.dirty, status: statusOf() });
    ui.setHistory({ canUndo: history.canUndo, canRedo: history.canRedo });
    ui.setView(cam.mode);
  }

  function refreshInspector() {
    const item = itemOf(doc(), selection);
    if (!item) {
      selection = null;
      ui.setInspector({ type: 'hole', meta: doc().meta, counts: counts() });
    } else {
      ui.setInspector({ type: 'item', kind: selection.kind, data: item, name: nameOfItem(selection.kind, item.tipo) });
    }
    view.setSelection(item ? { kind: selection.kind, ...item } : null);
  }

  function refreshHints() {
    const state = [[ui.kbd('Rueda'), ` Nivel ${level}`], [ui.kbd('R'), ` Giro ${rot}°`]];
    state.push(tool.item ? ['Colocando ', h('strong', { text: tool.item.nombre }), ' (Esc: soltar)'] : ['Sin nada elegido: clic = seleccionar']);
    const keysLine = [['Clic derecho: borrar'], ['Clic derecho + arrastrar: girar la vista'], ['Rueda central: mover'], [ui.kbd('Tab'), ' 3D / cenital'], [ui.kbd('P'), ' probar'], [ui.kbd('Ctrl+Z'), ' deshacer']];
    ui.setHint([state, keysLine]);
  }

  // Lo que dice el constructor del hoyo (qué pieza y dónde), más lo que falte antes de poder probarlo
  function refreshWarnings() {
    const list = [];
    const d = doc();
    if (!d.piezas.some((p) => p.tipo === 'salida')) list.push({ text: 'Falta la pieza "Salida" (de los Suelos).' });
    if (!d.piezas.some((p) => p.tipo === 'hoyo')) list.push({ text: 'Falta la pieza "Hoyo" (de los Suelos).' });
    const cells = [];
    for (const text of lastBuild?.warnings ?? []) {
      const match = /\(x=(-?\d+(?:\.\d+)?), z=(-?\d+(?:\.\d+)?)(?:, nivel (-?\d+))?/.exec(text);
      let cell = null;
      if (match) {
        const x = Number(match[1]);
        const z = Number(match[2]);
        const piece = d.piezas.find((p) => p.x === x && p.z === z);
        cell = { x: Math.round(x), z: Math.round(z), nivel: match[3] !== undefined ? Number(match[3]) : (piece?.nivel ?? 0) };
        cells.push(cell);
      }
      list.push({ text: text.replace(/"/g, ''), cell });
    }
    for (const text of serverProblems) list.push({ text: `Servidor: ${text}` });
    if (lastBuild?.error) list.push({ text: `No se puede dibujar el hoyo: ${lastBuild.error}` });
    ui.setWarnings(list);
    view.setMarkers(cells);
    ui.setTestEnabled(!busy && !list.some((w) => /Falta/.test(w.text)));
  }

  function refreshAll() {
    refreshStatus();
    refreshInspector();
    refreshHints();
    view.setGrid(level);
    updateGhost();
  }

  // --- Reconstruir el hoyo (con retardo) ---

  function rebuildNow() {
    clearTimeout(rebuildTimer);
    rebuildTimer = null;
    const hole = toHole(doc());
    hole.id ??= 'propio-editor';
    if (hole.piezas.length === 0) {
      lastBuild = { warnings: [], error: 'No hay ninguna pieza' };
    } else {
      const result = view.rebuild(hole);
      lastBuild = result.ok ? { ms: result.ms, warnings: result.warnings } : { warnings: [], error: result.error };
      if (result.ok) window.__editorBuildMs = Math.round(result.ms);
    }
    refreshWarnings();
    view.setGrid(level);
    view.setSelection(itemOf(doc(), selection) ? { kind: selection.kind, ...itemOf(doc(), selection) } : null);
  }

  function scheduleRebuild() {
    clearTimeout(rebuildTimer);
    // Un hoyo grande tarda más en reconstruirse: se espera más (nunca menos de REBUILD_DELAY_MS)
    rebuildTimer = setTimeout(rebuildNow, Math.max(REBUILD_DELAY_MS, (lastBuild?.ms ?? 0) * 1.2));
  }

  // Un cambio del documento: se apunta en el historial y se rehace todo lo que depende de él
  function commit(next) {
    if (!history.commit(next)) return false;
    afterChange();
    return true;
  }

  function afterChange() {
    serverProblems = [];
    saveDraft(history.dirty ? toHole(doc()) : null); // solo se guarda mientras hay cambios sin guardar en el servidor
    refreshStatus();
    refreshInspector();
    refreshWarnings();
    scheduleRebuild();
  }

  // --- Paleta y herramientas ---

  function selectPalette(item) {
    const same = tool.item && item && tool.item.kind === item.kind && tool.item.tipo === item.tipo;
    tool = { item: same ? null : item };
    if (tool.item) selection = null;
    ui.setPaletteSelection(tool.item ? `${tool.item.kind}:${tool.item.tipo}` : null);
    refreshInspector();
    refreshHints();
    updateGhost();
  }

  function placementData(cell) {
    return newItemAt(tool.item, { x: cell.x, z: cell.z, nivel: level, rot });
  }

  function updateGhost() {
    if (!tool.item || !hover || !pointer.inside || drag?.type === 'rotate') {
      view.setGhost(null);
      view.setCursor(hover && pointer.inside && drag?.type !== 'rotate' ? hover : null, level);
      return;
    }
    const data = placementData(hover);
    const blocked = tool.item.kind === 'obstaculos' && pieceIndexAt(doc(), hover.x, hover.z) < 0;
    view.setGhost({ kind: tool.item.kind, ...data }, blocked);
    view.setCursor(hover, level, blocked ? 0xff6b6b : 0xffd23f);
  }

  // Coloca lo elegido en una casilla (dentro de un arrastre: sin deseleccionar)
  function placeAt(cell, { single = true } = {}) {
    const data = placementData(cell);
    let next;
    if (tool.item.kind === 'piezas') next = placePiece(doc(), data);
    else {
      if (!single) return;
      next = addItem(doc(), tool.item.kind, data);
      if (next !== doc()) selection = { kind: tool.item.kind, index: next[tool.item.kind].length - 1 };
    }
    commit(next);
  }

  // --- Ratón ---

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX, y: event.clientY, ndcX: ((event.clientX - rect.left) / rect.width) * 2 - 1, ndcY: -(((event.clientY - rect.top) / rect.height) * 2 - 1), inside: true };
  }
  const currentRay = () => cam.ray(pointer.ndcX, pointer.ndcY, raycaster);

  function onPointerDown(event) {
    if (!active || ui.dialogOpen) return;
    setPointer(event);
    canvas.setPointerCapture?.(event.pointerId);
    if (event.button === 0) {
      if (tool.item) {
        const cell = pickCell(currentRay(), level);
        if (!cell) return;
        history.begin();
        drag = { type: 'place', last: cell };
        placeAt(cell);
      } else {
        const picked = pickElement(currentRay(), doc());
        selection = picked;
        if (picked) level = itemOf(doc(), picked).nivel ?? level;
        refreshAll();
      }
    } else if (event.button === 2) {
      drag = { type: event.shiftKey ? 'pan' : 'rightclick', startX: event.clientX, startY: event.clientY, moved: 0 };
    } else if (event.button === 1) {
      event.preventDefault();
      drag = { type: 'pan', startX: event.clientX, startY: event.clientY, moved: 0 };
    }
  }

  function onPointerMove(event) {
    if (!active) return;
    const previous = pointer;
    setPointer(event);
    if (drag?.type === 'rightclick' || drag?.type === 'rotate') {
      drag.moved += Math.abs(event.clientX - previous.x) + Math.abs(event.clientY - previous.y);
      if (drag.moved > DRAG_PIXELS) drag.type = 'rotate';
      if (drag.type === 'rotate') cam.rotate(event.clientX - previous.x, event.clientY - previous.y);
    } else if (drag?.type === 'pan') {
      cam.pan(event.clientX - previous.x, event.clientY - previous.y);
    }
    const ray = currentRay();
    hover = drag?.type === 'rotate' || drag?.type === 'pan' ? hover : pickCell(ray, level);
    if (drag?.type === 'place' && hover && tool.item?.kind === 'piezas' && (hover.x !== drag.last.x || hover.z !== drag.last.z)) {
      for (const cell of cellsBetween(drag.last, hover).slice(1)) placeAt(cell, { single: false });
      drag.last = hover;
    }
    updateGhost();
  }

  function onPointerUp(event) {
    if (!active) return;
    canvas.releasePointerCapture?.(event.pointerId);
    if (drag?.type === 'place') history.end();
    if (drag?.type === 'rightclick' && event.button === 2 && !ui.dialogOpen) deleteUnderPointer();
    drag = null;
    updateGhost();
  }

  function deleteUnderPointer() {
    const picked = pickElement(currentRay(), doc());
    if (!picked) return;
    if (selection && selection.kind === picked.kind && selection.index === picked.index) selection = null;
    else if (selection && selection.kind === picked.kind && selection.index > picked.index) selection = { ...selection, index: selection.index - 1 };
    commit(removeRef(doc(), picked));
  }

  function onWheel(event) {
    if (!active || ui.dialogOpen || event.target !== canvas) return;
    event.preventDefault();
    if (event.shiftKey || event.ctrlKey) cam.zoom(event.deltaY > 0 ? 1.12 : 1 / 1.12);
    else setLevel(level + (event.deltaY < 0 ? 1 : -1));
  }

  function setLevel(next) {
    const clamped = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, next));
    if (clamped === level) return;
    level = clamped;
    if (pointer.inside) hover = pickCell(currentRay(), level);
    view.setGrid(level);
    refreshHints();
    updateGhost();
  }

  // --- Teclado ---

  function onKeyDown(event) {
    if (!active) return;
    const typing = event.target.closest?.('input, textarea, select');
    keys.add(event.code);
    if (typing) {
      if (event.code === 'Enter' || event.code === 'Escape') event.target.blur();
      return;
    }
    const ctrl = event.ctrlKey || event.metaKey;
    if (ui.dialogOpen) {
      if (event.code === 'Escape') ui.closeDialog();
      return;
    }
    if (ctrl && event.code === 'KeyZ') {
      event.preventDefault();
      return event.shiftKey ? actions.redo() : actions.undo();
    }
    if (ctrl && event.code === 'KeyY') {
      event.preventDefault();
      return actions.redo();
    }
    if (ctrl && event.code === 'KeyS') {
      event.preventDefault();
      return actions.save();
    }
    if (ctrl) return;
    switch (event.code) {
      case 'KeyR':
        event.preventDefault();
        return rotateStep(event.shiftKey ? -90 : 90);
      case 'Delete':
      case 'Backspace':
        event.preventDefault();
        return actions.delete();
      case 'Tab':
        event.preventDefault();
        return actions.view();
      case 'KeyP':
        return actions.test();
      case 'KeyF':
        return actions.frame();
      case 'Escape':
        if (tool.item) selectPalette(tool.item);
        else actions.deselect();
        return;
      case 'PageUp':
      case 'BracketRight':
        event.preventDefault();
        return setLevel(level + 1);
      case 'PageDown':
      case 'BracketLeft':
        event.preventDefault();
        return setLevel(level - 1);
      case 'ArrowLeft':
        event.preventDefault();
        return moveSelection(-1, 0);
      case 'ArrowRight':
        event.preventDefault();
        return moveSelection(1, 0);
      case 'ArrowUp':
        event.preventDefault();
        return moveSelection(0, -1);
      case 'ArrowDown':
        event.preventDefault();
        return moveSelection(0, 1);
      default:
    }
  }
  const onKeyUp = (event) => keys.delete(event.code);
  const onBlur = () => keys.clear();

  function rotateStep(degrees) {
    const turn = (value) => (((value + degrees) % 360) + 360) % 360;
    const item = itemOf(doc(), selection);
    if (tool.item || !item) {
      rot = turn(rot);
      refreshHints();
      updateGhost();
    } else commit(updateRef(doc(), selection, { rot: turn(item.rot ?? 0) }));
  }

  function moveSelection(dx, dz) {
    const item = itemOf(doc(), selection);
    if (!item) return;
    if (selection.kind === 'piezas' && pieceIndexAt(doc(), item.x + dx, item.z + dz) >= 0) return;
    commit(updateRef(doc(), selection, { x: item.x + dx, z: item.z + dz }));
  }

  // --- Acciones de la barra ---

  const actions = {
    undo() {
      if (history.undo()) afterUndoRedo();
    },
    redo() {
      if (history.redo()) afterUndoRedo();
    },
    view() {
      cam.toggle();
      refreshStatus();
    },
    frame() {
      const bounds = view.course?.bounds;
      if (bounds) cam.frame(bounds);
    },
    delete() {
      if (!selection) return;
      const ref = selection;
      selection = null;
      commit(removeRef(doc(), ref));
    },
    deselect() {
      selection = null;
      refreshInspector();
    },
    duplicate() {
      const item = itemOf(doc(), selection);
      if (!item) return;
      const copy = { ...item, x: item.x + 1 };
      if (selection.kind === 'piezas') {
        if (pieceIndexAt(doc(), copy.x, copy.z) >= 0) return ui.toast('Ahí ya hay una pieza', 'error');
        commit(placePiece(doc(), copy));
        selection = { kind: 'piezas', index: doc().piezas.length - 1 };
      } else {
        commit(addItem(doc(), selection.kind, copy));
        selection = { kind: selection.kind, index: doc()[selection.kind].length - 1 };
      }
      refreshInspector();
    },
    exit() {
      confirmDiscard('salir del editor', () => onExit());
    },
    new() {
      confirmDiscard('empezar un hoyo nuevo', () => loadDoc(freshDoc(), false));
    },
    open: openDialog,
    save: () => save(),
    export: exportFile,
    import: importFile,
    test: testHole,
  };

  function afterUndoRedo() {
    if (!itemOf(doc(), selection)) selection = null;
    afterChange();
  }

  // --- Documento nuevo / abierto ---

  function loadDoc(next, completed) {
    saveDraft(null);
    history.reset(next);
    selection = null;
    savedCompleted = completed;
    serverProblems = [];
    rebuildNow();
    cam.setMode('3d');
    actions.frame();
    refreshAll();
  }

  function confirmDiscard(what, then) {
    if (!history.dirty) return then();
    const body = ui.openDialog({
      title: 'Hay cambios sin guardar',
      buttons: [
        { text: 'Guardar y seguir', kind: 'primary', onClick: async () => (ui.closeDialog(), (await save()) && then()) },
        { text: `Descartar y ${what}`, kind: 'danger', onClick: () => (ui.closeDialog(), saveDraft(null), history.reset(freshDoc()), then()) },
        { text: 'Cancelar' },
      ],
    });
    body.textContent = `Si quieres ${what}, los cambios de «${doc().meta.nombre}» se perderán.`;
  }

  // --- Servidor ---

  const errorsOf = (reply) => reply?.errores ?? (reply?.error ? [reply.error] : ['No se ha podido']);

  async function save() {
    if (busy) return false;
    busy = true;
    const reply = await network.request(C2S.HOLE_SAVE, { hoyo: toHole(doc()) }, 20000);
    busy = false;
    if (!reply.ok) {
      serverProblems = errorsOf(reply);
      refreshWarnings();
      ui.showTab('warn');
      ui.toast(`No se ha guardado: ${serverProblems[0]}`, 'error');
      return false;
    }
    history.markSaved();
    saveDraft(null);
    savedCompleted = reply.completado;
    if (reply.id && reply.id !== doc().meta.id) history.reset(setMeta(doc(), { id: reply.id }));
    refreshStatus();
    ui.toast(reply.completado ? 'Guardado y COMPLETADO: ya sale en «Hoyos propios»' : doc().rutaPrueba ? 'Guardado, pero la ruta de prueba no ha entrado: sin probar' : 'Guardado (sin probar: pulsa ▶ Probar y emboca)', reply.completado ? 'ok' : '');
    return true;
  }

  async function testHole() {
    if (busy) return;
    busy = true;
    const reply = await onTest(toHole(doc()));
    busy = false;
    if (!reply.ok) {
      serverProblems = errorsOf(reply);
      refreshWarnings();
      ui.showTab('warn');
      ui.toast(`No se puede probar: ${serverProblems[0]}`, 'error');
    }
    // Si ha ido bien, main.js esconde el editor cuando llega la bienvenida del hoyo
  }

  function openDialog() {
    const body = ui.openDialog({ title: 'Mis hoyos' });
    body.textContent = 'Cargando…';
    network.request(C2S.HOLES_LIST, {}).then((reply) => {
      if (!reply.ok) return void (body.textContent = errorsOf(reply)[0]);
      renderList(body, reply.hoyos);
    });
  }

  function renderList(body, holes) {
    body.replaceChildren();
    if (holes.length === 0) body.append(h('div', { class: 'ed__sub', text: 'Aún no hay hoyos guardados. ¡Crea el primero y pulsa Guardar!' }));
    const refresh = async () => {
      const reply = await network.request(C2S.HOLES_LIST, {});
      if (reply.ok) renderList(body, reply.hoyos);
    };
    for (const hole of holes) {
      const rowElement = h('div', { class: 'ed__list-row' });
      const plain = () => {
        rowElement.replaceChildren(
          h('div', { class: 'ed__list-name' }, [hole.nombre, h('small', { text: `Par ${hole.par} · ${hole.piezas} piezas · ${hole.completado ? 'completado' : 'sin probar'}` })]),
          h('button', { class: 'ed__btn ed__btn--primary', type: 'button', text: 'Abrir', onclick: () => openHole(hole.id) }),
          h('button', { class: 'ed__btn', type: 'button', text: 'Duplicar', onclick: async () => reportThen(await network.request(C2S.HOLE_DUPLICATE, { id: hole.id }), refresh) }),
          h('button', { class: 'ed__btn', type: 'button', text: 'Renombrar', onclick: rename }),
          h('button', { class: 'ed__btn ed__btn--danger', type: 'button', text: 'Borrar', onclick: confirmDelete }),
        );
      };
      const rename = () => {
        const input = h('input', { type: 'text', maxlength: 40, value: hole.nombre });
        const go = async () => reportThen(await network.request(C2S.HOLE_RENAME, { id: hole.id, nombre: input.value }), refresh);
        input.addEventListener('keydown', (e) => e.key === 'Enter' && go());
        rowElement.replaceChildren(h('div', { class: 'ed__confirm' }, [input, h('button', { class: 'ed__btn ed__btn--primary', type: 'button', text: 'Cambiar', onclick: go }), h('button', { class: 'ed__btn', type: 'button', text: 'Cancelar', onclick: plain })]));
        input.focus();
        input.select();
      };
      const confirmDelete = () => {
        rowElement.replaceChildren(
          h('div', { class: 'ed__confirm' }, [
            h('span', { text: `¿Borrar «${hole.nombre}» para siempre?` }),
            h('button', { class: 'ed__btn ed__btn--danger', type: 'button', text: 'Sí, borrar', onclick: async () => reportThen(await network.request(C2S.HOLE_DELETE, { id: hole.id }), refresh) }),
            h('button', { class: 'ed__btn', type: 'button', text: 'No', onclick: plain }),
          ]),
        );
      };
      plain();
      body.append(rowElement);
    }
  }

  function reportThen(reply, next) {
    if (!reply.ok) ui.toast(errorsOf(reply)[0], 'error');
    else next();
  }

  async function openHole(id) {
    const open = async () => {
      const reply = await network.request(C2S.HOLE_LOAD, { id });
      if (!reply.ok) return ui.toast(errorsOf(reply)[0], 'error');
      ui.closeDialog();
      loadDoc(fromHole(reply.hoyo), Boolean(reply.hoyo.propio?.completado));
      ui.toast(`Abierto: ${reply.hoyo.nombre}`);
    };
    ui.closeDialog();
    confirmDiscard('abrir otro hoyo', open);
  }

  function exportFile() {
    const hole = toHole(doc());
    const blob = new Blob([JSON.stringify(hole, null, 1)], { type: 'application/json' });
    const link = h('a', { href: URL.createObjectURL(blob), download: `${(doc().meta.nombre || 'hoyo').replace(/[^\w\- ]+/g, '').trim() || 'hoyo'}.json` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    ui.toast('Exportado: el archivo .json se ha descargado');
  }

  function importFile() {
    const input = h('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 400_000) return ui.toast('El archivo es demasiado grande para ser un hoyo', 'error');
      const texto = await file.text();
      const reply = await network.request(C2S.HOLE_IMPORT, { texto }, 20000);
      if (!reply.ok) {
        serverProblems = errorsOf(reply);
        refreshWarnings();
        ui.showTab('warn');
        return ui.toast(`No se puede importar: ${serverProblems[0]}`, 'error');
      }
      const loaded = await network.request(C2S.HOLE_LOAD, { id: reply.id });
      if (!loaded.ok) return ui.toast(errorsOf(loaded)[0], 'error');
      confirmDiscard('abrir el hoyo importado', () => {
        loadDoc(fromHole(loaded.hoyo), Boolean(loaded.hoyo.propio?.completado));
        ui.toast(`Importado: ${loaded.hoyo.nombre}`, 'ok');
      });
    });
    input.click();
  }

  // --- Mostrar y ocultar ---

  function listeners(on) {
    const method = on ? 'addEventListener' : 'removeEventListener';
    canvas[method]('pointerdown', onPointerDown);
    canvas[method]('pointermove', onPointerMove);
    canvas[method]('pointerup', onPointerUp);
    canvas[method]('pointerleave', onPointerLeave);
    canvas[method]('contextmenu', preventDefault);
    canvas[method]('wheel', onWheel, { passive: false });
    window[method]('keydown', onKeyDown);
    window[method]('keyup', onKeyUp);
    window[method]('blur', onBlur);
  }
  const preventDefault = (event) => event.preventDefault();
  function onPointerLeave() {
    pointer.inside = false;
    updateGhost();
  }

  return {
    get active() {
      return active;
    },
    get doc() {
      return doc();
    },
    show() {
      if (active) return;
      active = true;
      listeners(true);
      ui.show();
      ui.setPaletteSelection(tool.item ? `${tool.item.kind}:${tool.item.tipo}` : null);
      rebuildNow();
      if (!framed && view.course) {
        framed = true;
        actions.frame();
      }
      cam.apply();
      refreshAll();
      if (recovered && !recoveredToast) {
        recoveredToast = true;
        ui.toast('Recuperado el borrador que tenías abierto', 'ok');
      }
      thumbnails.start((key, url) => ui.setThumbnail(key, url));
    },
    // Se esconde (para salir o para probar): el documento y el historial se conservan
    hide() {
      if (!active) return;
      active = false;
      listeners(false);
      clearTimeout(rebuildTimer);
      keys.clear();
      drag = null;
      ui.hide();
      view.dispose();
      thumbnails.stop();
    },
    update(dt) {
      if (!active) return;
      if (!ui.dialogOpen) cam.update(dt, (code) => keys.has(code));
      view.update(dt);
    },
    // Ha llegado el resultado de la prueba (S2C.EDITOR_TEST_RESULT)
    onTestResult(result) {
      if (result.ok) {
        history.replace(setRoute(doc(), result.rutaPrueba));
        pendingToast = { text: `¡Probado en ${result.golpes} golpes! Guarda el hoyo para dejarlo completado.`, tone: 'ok' };
      } else {
        pendingToast = { text: result.motivo ?? 'No se ha podido comprobar la prueba', tone: 'error' };
      }
      if (active) flushToast();
    },
    // Vuelta al editor tras una prueba
    returnFromTest() {
      this.show();
      flushToast();
    },
    resetCamera: () => actions.frame(),
    // Para las pruebas y las capturas
    debug: { cam, view, actions, history, ui, selectPalette, commit, setLevel, get tool() { return tool; } },
  };

  function flushToast() {
    if (!pendingToast) return;
    ui.toast(pendingToast.text, pendingToast.tone);
    pendingToast = null;
    refreshStatus();
  }
}

