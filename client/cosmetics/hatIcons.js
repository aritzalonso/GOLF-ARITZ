// Iconos pequeños de los gorros (prompt 25) para el marcador, la sala y la pantalla de personalización.
//
// Cada gorro se dibuja UNA vez con un renderizador pequeño y se guarda como imagen (dataURL): así en las listas hay
// solo un <img>, sin más contextos de WebGL. Se generan todos juntos la primera vez que hace falta uno y el
// renderizador se libera al terminar.

import * as THREE from 'three';
import { COSMETICS } from '@shared/cosmetics.js';
import { createHatMesh, hatGeometry } from './hats.js';

const SIZE = 64;
const icons = new Map(); // id del gorro → dataURL ('' si no se pudo)
let generated = false;

function generate() {
  generated = true;
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(2);
    renderer.setSize(SIZE, SIZE);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(1.5, 3, 2.5);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10);
    for (const { id } of COSMETICS.gorro) {
      const hat = createHatMesh(id);
      if (!hat) continue;
      // El gorro mide más o menos 2 unidades de bola de alto y hasta 3,4 de ancho (el sombrero de vaquero)
      const box = new THREE.Box3().setFromObject(hat);
      const center = box.getCenter(new THREE.Vector3());
      const radius = Math.max(box.getSize(new THREE.Vector3()).length() * 0.5, 0.01);
      hat.position.sub(center);
      scene.add(hat);
      const distance = radius / Math.sin(THREE.MathUtils.degToRad(14)) * 0.92;
      camera.position.set(0, radius * 0.45, distance).normalize().multiplyScalar(distance);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      icons.set(id, renderer.domElement.toDataURL('image/png'));
      scene.remove(hat);
      hat.material.dispose();
    }
  } catch {
    // Sin WebGL extra (o sin memoria): las listas se ven sin icono, no pasa nada
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss?.();
  }
}

// dataURL del icono del gorro, o '' si es 'ninguno' o no se ha podido dibujar
export function hatIcon(id) {
  if (!hatGeometry(id)) return '';
  if (!generated) generate();
  return icons.get(id) ?? '';
}
