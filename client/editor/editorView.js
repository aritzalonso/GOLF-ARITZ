// Lo 3D del editor de hoyos (prompt 26a): el hoyo (con su isla, cielo y obstáculos, como se verá en el juego), la cuadrícula,
// el cursor, la vista previa semitransparente, la selección y las marcas rojas de los avisos.
//
// El hoyo se reconstruye ENTERO (createWorld) solo cuando el documento cambia, y el editor lo hace con un pequeño retardo
// (debounce): mover el ratón no reconstruye nada. Lo demás (cursor, vista previa, selección…) son mallas pequeñas que solo se
// mueven.

import * as THREE from 'three';
import { createWorld } from '../world.js';
import { defaultCosmetics } from '@shared/cosmetics.js';
import { TILE_SIZE, RAMP_RISE } from '@shared/constants.js';
import { ghostGeometry, ghostPlacement } from './ghost.js';

const GRID_MARGIN = 7; // casillas de cuadrícula más allá del recorrido
const MIN_HALF = 9; // y como mínimo, esta cuadrícula alrededor del centro

const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.5, depthWrite: false });
const ghostBlocked = new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.5, depthWrite: false });
const selectionColor = 0xffd23f;

// putterOptions mudas: el editor no golpea, pero createWorld las pide
const NO_INPUT = { locked: false, mouseDelta: { x: 0, y: 0 }, onRawButton() {}, onRawMove() {}, pressed: () => false, released: () => false };
const NO_PUTTER = { input: NO_INPUT, getBall: () => null, getMaxShotSpeed: () => 10, canAim: () => false, getMode: () => 'clasico', getClubSensitivity: () => 1, onShot: () => {} };

export function createEditorView({ scene, renderer, camera, getQuality }) {
  let world = null;
  let elapsed = 0;
  const overlay = new THREE.Group();
  scene.add(overlay);

  // Cuadrícula (se rehace al cambiar el nivel o el tamaño del recorrido)
  const grid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }));
  grid.renderOrder = 2;
  overlay.add(grid);
  let gridKey = '';

  // Cursor: el contorno de la casilla bajo el ratón
  const cursor = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE, 0.04, TILE_SIZE)),
    new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }),
  );
  cursor.renderOrder = 10;
  cursor.visible = false;
  overlay.add(cursor);

  // Vista previa de lo que se va a colocar
  const ghost = new THREE.Mesh(new THREE.BufferGeometry(), ghostMaterial);
  ghost.visible = false;
  ghost.renderOrder = 9;
  overlay.add(ghost);

  // Selección (un contorno amarillo) y avisos (cajas rojas)
  const selection = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: selectionColor, depthTest: false }));
  selection.renderOrder = 11;
  selection.visible = false;
  overlay.add(selection);
  const markers = new THREE.Group();
  overlay.add(markers);
  const markerGeometry = new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.9, TILE_SIZE * 0.98);
  const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff2d2d, transparent: true, opacity: 0.45, depthTest: false });
  const markerEdges = new THREE.EdgesGeometry(markerGeometry);
  const markerLine = new THREE.LineBasicMaterial({ color: 0xff2d2d, depthTest: false });

  function rebuildGrid(level, bounds) {
    const key = `${level}|${bounds ? `${bounds.min.x | 0},${bounds.min.z | 0},${bounds.max.x | 0},${bounds.max.z | 0}` : ''}`;
    if (key === gridKey) return;
    gridKey = key;
    const cx = bounds && !bounds.isEmpty() ? Math.round((bounds.min.x + bounds.max.x) / 2 / TILE_SIZE) : 0;
    const cz = bounds && !bounds.isEmpty() ? Math.round((bounds.min.z + bounds.max.z) / 2 / TILE_SIZE) : -2;
    const halfX = Math.max(MIN_HALF, bounds && !bounds.isEmpty() ? Math.ceil((bounds.max.x - bounds.min.x) / TILE_SIZE / 2) + GRID_MARGIN : 0);
    const halfZ = Math.max(MIN_HALF, bounds && !bounds.isEmpty() ? Math.ceil((bounds.max.z - bounds.min.z) / TILE_SIZE / 2) + GRID_MARGIN : 0);
    const y = level * RAMP_RISE + 0.012;
    const points = [];
    for (let i = cx - halfX; i <= cx + halfX + 1; i++) points.push((i - 0.5) * TILE_SIZE, y, (cz - halfZ - 0.5) * TILE_SIZE, (i - 0.5) * TILE_SIZE, y, (cz + halfZ + 0.5) * TILE_SIZE);
    for (let j = cz - halfZ; j <= cz + halfZ + 1; j++) points.push((cx - halfX - 0.5) * TILE_SIZE, y, (j - 0.5) * TILE_SIZE, (cx + halfX + 0.5) * TILE_SIZE, y, (j - 0.5) * TILE_SIZE);
    grid.geometry.dispose();
    grid.geometry = new THREE.BufferGeometry();
    grid.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }

  return {
    get world() {
      return world;
    },
    get course() {
      return world?.course ?? null;
    },

    // Rehace el hoyo. Devuelve { ok, ms, warnings } o { ok: false, error }
    rebuild(hole) {
      const start = performance.now();
      // Se quita el hoyo anterior ANTES de crear el nuevo: al quitarlo, dispose() apaga la niebla de la escena
      world?.dispose();
      world = null;
      if (!overlay.parent) scene.add(overlay); // tras una prueba, el editor vuelve a poner sus ayudas
      const before = new Set(scene.children);
      try {
        const quality = getQuality();
        world = createWorld({
          scene,
          renderer,
          camera,
          holeData: hole,
          holeNumber: 1,
          quality: quality.preset,
          qualityName: quality.name,
          getBallColor: () => 0xffffff,
          getCosmetics: () => defaultCosmetics(),
          putterOptions: NO_PUTTER,
          themeName: null,
          audio: null,
        });
        world.putter.cancel();
        return { ok: true, ms: performance.now() - start, warnings: world.course.warnings };
      } catch (error) {
        // createWorld ya había puesto cosas en la escena: se quitan, que no queden a medias
        for (const child of [...scene.children]) if (!before.has(child)) scene.remove(child);
        scene.fog = null;
        return { ok: false, error: String(error?.message ?? error), ms: performance.now() - start };
      }
    },

    // level: el nivel donde se coloca; ahí va la cuadrícula
    setGrid(level) {
      rebuildGrid(level, world?.course.bounds ?? null);
    },

    // El contorno de la casilla bajo el ratón (null = oculto)
    setCursor(cell, level, color = 0xffffff) {
      cursor.visible = Boolean(cell);
      if (!cell) return;
      cursor.position.set(cell.x * TILE_SIZE, level * RAMP_RISE + 0.03, cell.z * TILE_SIZE);
      cursor.material.color.set(color);
    },

    // La vista previa: item = { kind, ...datos } (con x, z, nivel, rot), o null. blocked: se pinta en rojo
    setGhost(item, blocked = false) {
      ghost.visible = Boolean(item);
      if (!item) return;
      const geometry = ghostGeometry(item.kind, item);
      if (ghost.geometry !== geometry) ghost.geometry = geometry; // la geometría es de la caché: no se libera aquí
      ghost.material = blocked ? ghostBlocked : ghostMaterial;
      const place = ghostPlacement(item);
      ghost.position.set(place.x, place.y, place.z);
      ghost.rotation.set(0, place.rotationY, 0);
    },

    // El elemento seleccionado: su caja (null = nada)
    setSelection(item) {
      selection.visible = Boolean(item);
      if (!item) return;
      const place = ghostPlacement(item);
      const size = item.kind === 'piezas' ? [TILE_SIZE * 1.02, 1.1, TILE_SIZE * 1.02] : [TILE_SIZE * 0.9, 1.6, TILE_SIZE * 0.9];
      selection.scale.set(size[0], size[1], size[2]);
      selection.position.set(place.x, place.y + size[1] / 2 - 0.1, place.z);
    },

    // Cajas rojas en las casillas con problemas: [{ x, z, nivel }]
    setMarkers(cells) {
      for (const child of [...markers.children]) markers.remove(child);
      for (const cell of cells) {
        const group = new THREE.Group();
        group.add(new THREE.Mesh(markerGeometry, markerMaterial), new THREE.LineSegments(markerEdges, markerLine));
        group.position.set(cell.x * TILE_SIZE, (cell.nivel ?? 0) * RAMP_RISE + 0.35, cell.z * TILE_SIZE);
        group.children.forEach((c) => (c.renderOrder = 12));
        markers.add(group);
      }
    },

    // Cada fotograma: las animaciones del hoyo (banderas, agua, obstáculos que se mueven)
    update(dt) {
      elapsed += dt;
      world?.update(dt, elapsed);
    },

    // Se esconde el editor (salir o probar): se quita el hoyo y las ayudas de la escena. rebuild() las vuelve a poner
    dispose() {
      world?.dispose();
      world = null;
      scene.remove(overlay);
    },
  };
}
