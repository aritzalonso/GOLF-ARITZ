// Las miniaturas de la paleta del editor (prompt 26a). Cada pieza, obstáculo y adorno se dibuja UNA vez con un renderizador
// pequeño, a partir de su propia geometría (la misma que se usa en el juego), y se guarda como imagen. Se hacen de una en una,
// sin parar la interfaz, y se recuerdan: al volver a abrir el editor ya están.

import * as THREE from 'three';
import { buildCourse } from '@shared/course/buildCourse.js';
import { createObstaclesView } from '../obstaclesView.js';
import { createHoleDecor } from '../holeDecor.js';
import { getTheme } from '../themes/index.js';
import { PALETTE_ITEMS, newItemAt } from './paletteData.js';

const SIZE = 112; // píxeles (se ven a 56)
const cache = new Map(); // "kind:tipo" → dataURL

// Colores de cada parte (solo para la miniatura: no hace falta la textura real)
const TAG_COLORS = {
  suelo: 0x7bc958,
  pared: 0xb98c5a,
  base: 0x8a6a45,
  remate: 0xd0a56e,
  copa: 0x222222,
  agua: 0x3f9bd8,
  tubo: 0x9aa7b4,
  aros: 0xcfd8e0,
  decoracion: 0xe8584f,
  marcador: 0xffffff,
  albardilla: 0xc9c2b4,
  zocalo: 0x9a9a9a,
  tablas: 0xa8763e,
  cuerda: 0xd8c08a,
  cadena: 0x777777,
  borde: 0xffb347,
  brasas: 0xff5a2a,
  'zona-fuera': 0xcf8a3a,
};
const SKIP_TAGS = new Set(['terreno', 'soporte-roca', 'soporte-madera', 'soporte-muralla', 'saetera', 'sensor-hoyo']);

// El hoyo mínimo que enseña cada elemento
function miniHole(item) {
  const floor = (x, z) => ({ tipo: 'suelo', x, z, rot: 0, nivel: 0 });
  const data = newItemAt(item, { x: 0, z: 0, nivel: 0, rot: 0 });
  const hole = { id: 'propio-miniatura', nombre: 'm', par: 3, tema: 'pradera', terreno: { colinas: 0 }, piezas: [], obstaculos: [], decoracion: [] };
  if (item.kind === 'piezas') {
    hole.piezas = [data];
    // Los tubos, puentes y rampas se ven mejor con suelo al lado
    if (item.tipo !== 'muralla') hole.piezas.push(floor(0, 1));
  } else if (item.kind === 'obstaculos') {
    hole.piezas = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => floor(x, z)));
    hole.obstaculos = [data];
  } else {
    hole.piezas = [floor(0, 0), floor(0, 1), floor(1, 0), floor(1, 1)];
    hole.decoracion = [{ ...data, x: 0.5, z: 0.5 }];
  }
  return hole;
}

function addCourseMeshes(group, course) {
  for (const part of course.parts) {
    if (SKIP_TAGS.has(part.tag)) continue;
    const color = part.tag === 'pared' && part.material === 'piedra' ? 0xa9adb3 : (TAG_COLORS[part.tag] ?? 0xcccccc);
    group.add(new THREE.Mesh(part.geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: part.tag === 'tubo' ? THREE.DoubleSide : THREE.FrontSide, transparent: part.tag === 'tubo', opacity: part.tag === 'tubo' ? 0.7 : 1 })));
  }
}

export function createThumbnails() {
  let timer = null;
  let renderer = null;
  let running = false;

  function render(item) {
    const hole = miniHole(item);
    const course = buildCourse(hole);
    const theme = getTheme('pradera');
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    scene.add(group);
    addCourseMeshes(group, course);
    let obstaclesView = null;
    let decor = null;
    if (item.kind === 'obstaculos') {
      obstaclesView = createObstaclesView(course.obstacles, theme);
      obstaclesView.update(0.4);
      group.add(obstaclesView.object);
    } else if (item.kind === 'decoracion') {
      decor = createHoleDecor(hole, course, theme);
      group.add(decor.object);
      decor.update?.(0.5);
    }
    scene.add(new THREE.HemisphereLight(0xdff2ff, 0x6b5a3a, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    scene.background = new THREE.Color(0x24384b);

    const box = new THREE.Box3().setFromObject(group);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.min(Math.max(sphere.radius, 1.4), item.kind === 'obstaculos' ? 4 : 5);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const center = item.kind === 'piezas' || item.kind === 'decoracion' ? sphere.center : new THREE.Vector3(0, 0.6, 0);
    camera.position.copy(center).add(new THREE.Vector3(0.8, 0.9, 1.15).normalize().multiplyScalar(radius * 2.6));
    camera.lookAt(center);

    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');

    // Se libera todo lo de esta miniatura
    group.traverse((object) => {
      if (object.isMesh && !obstaclesView?.object.getObjectById(object.id) && !decor?.object.getObjectById(object.id)) object.geometry?.dispose();
      object.material?.dispose?.();
    });
    return url;
  }

  function step(queue, onThumb) {
    if (!running) return;
    const item = queue.shift();
    if (!item) {
      stop();
      return;
    }
    const key = `${item.kind}:${item.tipo}`;
    try {
      if (!cache.has(key)) cache.set(key, render(item));
      onThumb(key, cache.get(key));
    } catch (error) {
      console.warn(`Miniatura de ${key}:`, error?.message ?? error);
    }
    timer = setTimeout(() => step(queue, onThumb), 16);
  }

  function stop() {
    running = false;
    clearTimeout(timer);
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss?.();
      renderer = null;
    }
  }

  return {
    // Pone las que ya están hechas y calcula las que faltan, de una en una
    start(onThumb) {
      for (const [key, url] of cache) onThumb(key, url);
      const missing = PALETTE_ITEMS.filter((item) => !cache.has(`${item.kind}:${item.tipo}`));
      if (missing.length === 0) return;
      stop();
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(SIZE, SIZE, false);
      renderer.setPixelRatio(1);
      running = true;
      step(missing, onThumb);
    },
    stop,
  };
}
