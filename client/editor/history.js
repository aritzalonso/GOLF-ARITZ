// Deshacer y rehacer del editor (prompt 26a). Módulo PURO (sin DOM ni Three.js): se prueba en Node (npm run test:editor).
//
// El documento del editor es inmutable: cada cambio crea un documento nuevo (compartiendo lo que no cambia), así que
// guardar un estado en el historial no copia nada y 200 pasos cuestan casi nada.
//
//   const history = createHistory(doc);
//   history.commit(newDoc)          → un paso más; borra lo que se podía rehacer
//   history.begin() … history.end() → todo lo que se haga en medio es UN solo paso (arrastrar para colocar varias piezas)
//   history.undo() / redo()         → devuelven el documento al que se vuelve (o null si no hay)
//   history.markSaved()             → "esto es lo guardado"; history.dirty dice si hay cambios sin guardar

export function createHistory(initial, { limit = 200 } = {}) {
  let state = initial;
  let undoStack = []; // documentos anteriores (el último es al que vuelve deshacer)
  let redoStack = [];
  let group = null; // { base } mientras hay un grupo abierto
  let saved = initial;

  const push = (previous) => {
    undoStack.push(previous);
    if (undoStack.length > limit) undoStack.shift(); // el más antiguo se olvida
    redoStack = [];
  };

  return {
    get state() {
      return state;
    },
    get canUndo() {
      return undoStack.length > 0;
    },
    get canRedo() {
      return redoStack.length > 0;
    },
    get dirty() {
      return state !== saved;
    },
    get undoSteps() {
      return undoStack.length;
    },
    get redoSteps() {
      return redoStack.length;
    },
    // next: el documento nuevo. Si es el mismo (no cambió nada), no se apunta
    commit(next) {
      if (next === state) return false;
      if (group) {
        state = next; // dentro de un grupo, se acumula: el paso se apunta en end()
        return true;
      }
      push(state);
      state = next;
      return true;
    },
    // Cambia el documento actual SIN apuntar un paso (algo que no es una edición: la ruta de prueba que acaba de comprobar el servidor)
    replace(next) {
      state = next;
    },
    begin() {
      if (!group) group = { base: state };
    },
    end() {
      if (!group) return;
      const { base } = group;
      group = null;
      if (state !== base) push(base);
    },
    undo() {
      if (group) this.end();
      if (undoStack.length === 0) return null;
      redoStack.push(state);
      state = undoStack.pop();
      return state;
    },
    redo() {
      if (group) this.end();
      if (redoStack.length === 0) return null;
      undoStack.push(state);
      state = redoStack.pop();
      return state;
    },
    // Empieza de cero con otro documento (abrir un hoyo, "Nuevo")
    reset(next) {
      state = next;
      saved = next;
      undoStack = [];
      redoStack = [];
      group = null;
    },
    markSaved() {
      saved = state;
    },
  };
}
