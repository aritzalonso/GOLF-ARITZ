// La interfaz del editor de hoyos (prompt 26a): barra de arriba, paleta, propiedades y avisos, ayuda de abajo y ventanas.
// Aquí solo se dibuja y se avisa de lo que pulsa el jugador (handlers); la lógica está en editorMain.js.
// Todo texto que viene de fuera (nombres de hoyos…) va con textContent, nunca como HTML.

import './editor.css';
import { PALETTE } from './paletteData.js';
import { SIDE_LABELS, pieceFields, obstacleFields, decorFields, riseToSelect, selectToRise } from './fields.js';

const THEME_NAMES = { pradera: 'Pradera', castillo: 'Castillo', mazmorras: 'Mazmorras', valle: 'Valle', cascadas: 'Cascadas', cueva: 'Cueva', torneo: 'Torneo' };
const KIND_NAMES = { piezas: 'Pieza', obstaculos: 'Obstáculo', decoracion: 'Decoración' };

// Crear un elemento: h('button', { class: 'x', onclick: fn }, 'texto' | nodo | [hijos])
export function h(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of [children].flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// Aviso fijo mientras se prueba un hoyo (fuera del editor, en el juego)
export function createTestBanner() {
  const element = h('div', { class: 'ed__testbanner ui-panel' }, ['PROBANDO TU HOYO · ', h('span', { class: 'kbd', text: 'Esc' }), ' y «Volver al editor»']);
  element.hidden = true;
  document.body.appendChild(element);
  return {
    setVisible(visible) {
      if (element.hidden === visible) element.hidden = !visible;
    },
  };
}

const kbd = (text) => h('span', { class: 'kbd', text });

export function createEditorUI(handlers) {
  const root = h('div', { class: 'ed' });
  root.hidden = true;

  // --- Barra de arriba ---
  const button = (action, text, props = {}) => h('button', { class: `ed__btn ${props.class ?? ''}`, type: 'button', 'data-action': action, title: props.title, onclick: () => handlers.action(action) }, text);
  const nameLabel = h('span', { class: 'ed__name' });
  const dirtyDot = h('span', { class: 'ed__dirty', title: 'Hay cambios sin guardar', text: '●' });
  const badge = h('span', { class: 'ed__badge' });
  const undoButton = button('undo', '↶ Deshacer', { title: 'Ctrl+Z' });
  const redoButton = button('redo', '↷ Rehacer', { title: 'Ctrl+Y' });
  const viewButton = button('view', 'Vista 3D', { title: 'Tab: cambiar entre 3D y cenital' });
  const bar = h('div', { class: 'ed__bar ui-panel' }, [
    h('span', { class: 'ed__brand', text: 'Editor de hoyos' }),
    button('exit', '← Salir', { title: 'Volver a la sala' }),
    h('span', { class: 'ed__sep' }),
    button('new', 'Nuevo'),
    button('open', 'Abrir…'),
    button('save', 'Guardar', { title: 'Ctrl+S' }),
    button('export', 'Exportar'),
    button('import', 'Importar'),
    h('span', { class: 'ed__sep' }),
    undoButton,
    redoButton,
    h('span', { class: 'ed__sep' }),
    viewButton,
    button('frame', 'Encuadrar', { title: 'F' }),
    h('span', { class: 'ed__sep' }),
    button('test', '▶ Probar', { class: 'ed__btn--primary', title: 'P: jugar el hoyo desde la salida' }),
  ]);
  const chip = h('div', { class: 'ed__chip ui-panel' }, [nameLabel, dirtyDot, badge]);

  // --- Paleta ---
  const itemButtons = new Map(); // "kind:tipo" → botón
  const palette = h('div', { class: 'ed__palette ui-panel' });
  PALETTE.forEach((group, index) => {
    const items = h('div', { class: 'ed__items' });
    for (const item of group.items) {
      const thumb = h('div', { class: 'ed__thumb', text: item.nombre.slice(0, 1) });
      const element = h('button', { class: 'ed__item', type: 'button', title: item.ayuda, onclick: () => handlers.selectPalette(item) }, [thumb, item.nombre]);
      element._thumb = thumb;
      itemButtons.set(`${item.kind}:${item.tipo}`, element);
      items.append(element);
    }
    palette.append(h('details', { class: 'ed__group', ...(index < 3 ? { open: true } : {}) }, [h('summary', { text: group.nombre }), items]));
  });

  // --- Panel de la derecha ---
  const inspectorPage = h('div', { class: 'ed__tabpage' });
  const warningsPage = h('div', { class: 'ed__tabpage' });
  warningsPage.hidden = true;
  const warningsCount = h('em', { text: '0' });
  warningsCount.hidden = true;
  const tabProps = h('button', { class: 'ed__tab ed__tab--on', type: 'button', onclick: () => showTab('props') }, 'Propiedades');
  const tabWarn = h('button', { class: 'ed__tab', type: 'button', onclick: () => showTab('warn') }, ['Avisos', warningsCount]);
  function showTab(name) {
    tabProps.classList.toggle('ed__tab--on', name === 'props');
    tabWarn.classList.toggle('ed__tab--on', name === 'warn');
    inspectorPage.hidden = name !== 'props';
    warningsPage.hidden = name !== 'warn';
  }
  const side = h('div', { class: 'ed__side ui-panel' }, [h('div', { class: 'ed__tabs' }, [tabProps, tabWarn]), inspectorPage, warningsPage]);

  // --- Ayuda de abajo ---
  const hint = h('div', { class: 'ed__hint ui-panel' });
  const toasts = h('div', { class: 'ed__toasts' });
  const dialogHost = h('div');
  root.append(bar, chip, palette, side, hint, toasts, dialogHost);
  document.body.appendChild(root);

  // ===== Lo que se puede cambiar desde fuera =====

  function setHole({ name, dirty, status }) {
    nameLabel.textContent = name || 'Sin nombre';
    dirtyDot.hidden = !dirty;
    badge.textContent = { completado: 'Completado', probado: 'Probado (sin guardar)', sin: 'Sin probar' }[status] ?? 'Sin probar';
    badge.className = `ed__badge ${status === 'completado' ? 'ed__badge--ok' : status === 'probado' ? 'ed__badge--tested' : ''}`;
  }

  // --- Propiedades ---

  function row(label, control) {
    return h('div', { class: 'ed__row' }, [h('label', { text: label }), control]);
  }

  function numberControl(field, value, onChange) {
    const input = h('input', { type: 'number', min: field.min, max: field.max, step: field.step ?? 1, value: value ?? '' });
    input.addEventListener('change', () => {
      if (input.value.trim() === '') return onChange(field.optional ? undefined : (field.default ?? 0));
      let number = Number(input.value);
      if (!Number.isFinite(number)) return void (input.value = value ?? '');
      if (field.min !== undefined) number = Math.max(field.min, number);
      if (field.max !== undefined) number = Math.min(field.max, number);
      if (field.integer) number = Math.round(number);
      input.value = number;
      onChange(number);
    });
    return input;
  }

  function selectControl(field, value, onChange) {
    const select = h('select');
    for (const option of field.options) select.append(h('option', { value: option.value, text: option.label }));
    select.value = String(value ?? '');
    if (select.value !== String(value ?? '')) select.value = field.options[0].value;
    select.addEventListener('change', () => {
      const chosen = field.options.find((o) => String(o.value) === select.value);
      let result = chosen?.value;
      if (field.numeric) result = Number(select.value);
      onChange(result === '' ? undefined : result);
    });
    return select;
  }

  function sidesControl(field, value, onChange) {
    const current = new Set(value ?? []);
    const wrap = h('div', { class: 'ed__sides' });
    for (const side of ['N', 'E', 'S', 'O']) {
      const box = h('input', { type: 'checkbox' });
      box.checked = current.has(side);
      box.addEventListener('change', () => {
        if (box.checked) current.add(side);
        else current.delete(side);
        onChange(current.size ? ['N', 'E', 'S', 'O'].filter((s) => current.has(s)) : undefined);
      });
      wrap.append(h('label', { title: SIDE_LABELS[side] }, [box, side]));
    }
    return wrap;
  }

  function vectorControl(field, value, onChange) {
    const current = { ...field.default, ...(value ?? {}) };
    const wrap = h('div', { class: 'ed__vector' });
    for (const key of field.keys) {
      const input = h('input', { type: 'number', step: key === 'nivel' ? 1 : 0.5, value: current[key], title: key });
      input.addEventListener('change', () => {
        const number = Number(input.value);
        if (!Number.isFinite(number)) return void (input.value = current[key]);
        current[key] = number;
        onChange({ ...current });
      });
      wrap.append(input);
    }
    return wrap;
  }

  function textControl(field, value, onChange) {
    const input = h('input', { type: 'text', maxlength: 40, value: value ?? '' });
    input.addEventListener('change', () => onChange(input.value));
    return input;
  }

  // Un campo cualquiera (de fields.js) con su valor actual
  function fieldRow(field, data, onChange) {
    const raw = data[field.name];
    if (field.type === 'number') return row(field.label, numberControl(field, raw ?? field.default, onChange));
    if (field.type === 'select') {
      const value = field.name === 'sube' ? riseToSelect(raw) : (raw ?? field.default ?? '');
      return row(field.label, selectControl(field, value, (v) => onChange(field.name === 'sube' ? selectToRise(v ?? '') : v)));
    }
    if (field.type === 'sides') return row(field.label, sidesControl(field, raw, onChange));
    if (field.type === 'vector') return row(field.label, vectorControl(field, raw, onChange));
    return row(field.label, textControl(field, raw ?? field.default, (v) => onChange(v === '' ? undefined : v)));
  }

  // model: { type: 'hole', meta, counts } o { type: 'item', kind, data, name }
  function setInspector(model) {
    inspectorPage.replaceChildren();
    if (model.type === 'hole') {
      const { meta, counts } = model;
      inspectorPage.append(
        h('div', { class: 'ed__title', text: 'Ajustes del hoyo' }),
        h('div', { class: 'ed__sub', text: `${counts.piezas} piezas · ${counts.obstaculos} obstáculos · ${counts.decoracion} adornos` }),
        row('Nombre', textControl({}, meta.nombre, (v) => handlers.meta('nombre', v.trim() || 'Mi hoyo'))),
        row('Par', numberControl({ min: 1, max: 10, step: 1, integer: true, default: 3 }, meta.par, (v) => handlers.meta('par', v))),
        row('Tema', selectControl({ options: Object.entries(THEME_NAMES).map(([value, label]) => ({ value, label })) }, meta.tema, (v) => handlers.meta('tema', v))),
        row('Tiempo recomendado (s)', numberControl({ min: 10, max: 600, step: 5, integer: true, optional: true }, meta.tiempo, (v) => handlers.meta('tiempo', v))),
        h('div', { class: 'ed__section', text: 'Terreno y paredes' }),
        row('Colinas de la isla', numberControl({ min: 0, max: 3, step: 0.1, default: 1 }, meta.colinas, (v) => handlers.meta('colinas', v))),
        ...['estiloPared', 'materialPared', 'soportes'].map((name) => {
          const field = [...pieceFields('suelo').common].find((f) => f.name === name);
          return row(name === 'estiloPared' ? 'Estilo de pared (todo el hoyo)' : name === 'materialPared' ? 'Material de pared (todo)' : 'Soportes (todo el hoyo)', selectControl(field, meta[name] ?? '', (v) => handlers.meta(name, v)));
        }),
        h('div', { class: 'ed__sub', text: 'Haz clic en una pieza, un obstáculo o un adorno para cambiar sus propiedades.' }),
      );
      return;
    }
    const { kind, data } = model;
    inspectorPage.append(h('div', { class: 'ed__title', text: model.name }), h('div', { class: 'ed__sub', text: `${KIND_NAMES[kind]} · casilla (${data.x}, ${data.z}) · nivel ${data.nivel ?? 0}` }));
    const set = (name) => (value) => handlers.field(name, value);
    inspectorPage.append(row('Posición x', numberControl({ min: -100, max: 100, step: kind === 'piezas' ? 1 : 0.5, integer: kind === 'piezas' }, data.x, set('x'))), row('Posición z', numberControl({ min: -100, max: 100, step: kind === 'piezas' ? 1 : 0.5, integer: kind === 'piezas' }, data.z, set('z'))));
    inspectorPage.append(row('Nivel', numberControl({ min: -6, max: 20, step: 1, integer: true }, data.nivel ?? 0, set('nivel'))));
    if (kind === 'piezas') {
      inspectorPage.append(row('Giro', h('div', { class: 'ed__rotate' }, [[0, 90, 180, 270].map((deg) => h('button', { class: `ed__btn ${(data.rot ?? 0) === deg ? 'ed__btn--on' : ''}`, type: 'button', text: `${deg}°`, onclick: () => handlers.field('rot', deg) }))])));
      const { extra, common } = pieceFields(data.tipo);
      if (extra.length) inspectorPage.append(h('div', { class: 'ed__section', text: 'Esta pieza' }), ...extra.map((f) => fieldRow(f, data, set(f.name))));
      inspectorPage.append(h('div', { class: 'ed__section', text: 'Suelo, paredes y soportes' }), ...common.map((f) => fieldRow(f, data, set(f.name))));
    } else {
      inspectorPage.append(row('Giro (°)', numberControl({ min: -360, max: 360, step: 15 }, data.rot ?? 0, set('rot'))));
      const fields = kind === 'obstaculos' ? obstacleFields(data.tipo) : decorFields(data.tipo);
      if (fields.length) inspectorPage.append(h('div', { class: 'ed__section', text: 'Propiedades' }), ...fields.map((f) => fieldRow(f, data, set(f.name))));
    }
    inspectorPage.append(
      h('div', { class: 'ed__actions' }, [
        h('button', { class: 'ed__btn', type: 'button', text: 'Duplicar', onclick: () => handlers.action('duplicate') }),
        h('button', { class: 'ed__btn ed__btn--danger', type: 'button', text: 'Borrar (Supr)', onclick: () => handlers.action('delete') }),
        h('button', { class: 'ed__btn', type: 'button', text: 'Soltar', title: 'Esc', onclick: () => handlers.action('deselect') }),
      ]),
    );
  }

  // --- Avisos ---
  // list: [{ text, cell?: { x, z, nivel }, info?: bool }]
  function setWarnings(list) {
    warningsPage.replaceChildren();
    const real = list.filter((w) => !w.info);
    warningsCount.textContent = String(real.length);
    warningsCount.hidden = real.length === 0;
    if (list.length === 0) {
      warningsPage.append(h('div', { class: 'ed__empty', text: '✓ Sin avisos: el hoyo se construye bien.' }));
      return;
    }
    for (const warning of list) {
      warningsPage.append(h('button', { class: `ed__warning ${warning.info ? 'ed__warning--info' : ''}`, type: 'button', title: warning.cell ? 'Clic: ir a esa casilla' : '', onclick: () => warning.cell && handlers.focusCell(warning.cell) }, warning.text));
    }
  }

  function setPaletteSelection(key) {
    for (const [k, element] of itemButtons) element.classList.toggle('ed__item--on', k === key);
  }
  function setThumbnail(key, url) {
    const thumb = itemButtons.get(key)?._thumb;
    if (!thumb) return;
    thumb.style.backgroundImage = `url(${url})`;
    thumb.textContent = '';
  }

  // lines: lista de filas (cada una, una lista de fragmentos)
  function setHint(lines) {
    hint.replaceChildren(...lines.map((line) => h('div', { class: 'ed__hint-row' }, line.map((p) => h('span', {}, p)))));
  }

  function toast(text, tone = '') {
    const element = h('div', { class: `ed__toast ${tone ? `ed__toast--${tone}` : ''}`, text });
    toasts.append(element);
    setTimeout(() => element.remove(), tone === 'error' ? 6000 : 3000);
  }

  // --- Ventanas ---
  function closeDialog() {
    dialogHost.replaceChildren();
  }
  // buttons: [{ text, kind?: 'primary'|'danger', onClick }]; devuelve el cuerpo para rellenarlo
  function openDialog({ title, buttons = [{ text: 'Cerrar' }] }) {
    const body = h('div', { class: 'ed__dialog-body' });
    const dialog = h('div', { class: 'ed__dialog ui-panel' }, [
      h('h2', { text: title }),
      body,
      h('div', { class: 'ed__dialog-buttons' }, buttons.map((b) => h('button', { class: `ed__btn ${b.kind ? `ed__btn--${b.kind === 'primary' ? 'primary' : 'danger'}` : ''}`, type: 'button', text: b.text, onclick: () => (b.onClick ? b.onClick() : closeDialog()) }))),
    ]);
    dialogHost.replaceChildren(h('div', { class: 'ed__dialog-back', onclick: (e) => e.target === e.currentTarget && closeDialog() }, dialog));
    return body;
  }

  return {
    root,
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      closeDialog();
    },
    get dialogOpen() {
      return dialogHost.childElementCount > 0;
    },
    setHole,
    setHistory({ canUndo, canRedo }) {
      undoButton.disabled = !canUndo;
      redoButton.disabled = !canRedo;
    },
    setView(mode) {
      viewButton.textContent = mode === 'top' ? 'Vista cenital' : 'Vista 3D';
    },
    setInspector,
    setWarnings,
    showTab,
    setPaletteSelection,
    setThumbnail,
    setHint,
    toast,
    openDialog,
    closeDialog,
    setTestEnabled(enabled) {
      bar.querySelector('[data-action="test"]').disabled = !enabled;
    },
    kbd,
  };
}
