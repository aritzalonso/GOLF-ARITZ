// Herramientas de depuración (solo para desarrollo).

import * as THREE from 'three';

// F2: alterna el modo alambre en todos los materiales de la escena, para revisar que no
// hay costuras ni agujeros raros en la geometría.
export function setupWireframeToggle(scene) {
  let wireframe = false;
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F2') return;
    event.preventDefault();
    wireframe = !wireframe;
    scene.traverse((object) => {
      if (object.material && !object.isLineSegments) object.material.wireframe = wireframe;
    });
    console.log(`Modo alambre: ${wireframe ? 'activado' : 'desactivado'}`);
  });
}

// F3: muestra u oculta los colisionadores de Rapier, dibujados como líneas.
// Hay que llamar a update() en cada fotograma para que las líneas sigan a las bolas.
export function setupColliderDebug(scene, physics) {
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    // Sin prueba de profundidad: se ven por encima de todo, aunque estén tapadas
    new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false }),
  );
  lines.renderOrder = 999;
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F3') return;
    event.preventDefault();
    lines.visible = !lines.visible;
    console.log(`Colisionadores: ${lines.visible ? 'visibles' : 'ocultos'}`);
  });

  function update() {
    if (!lines.visible) return;
    const { vertices, colors } = physics.debugLines();
    const position = lines.geometry.attributes.position;

    // Si el número de líneas no cambia, reutilizamos los mismos buffers (no se crean
    // buffers nuevos en la tarjeta gráfica en cada fotograma)
    if (position && position.array.length === vertices.length) {
      position.array.set(vertices);
      lines.geometry.attributes.color.array.set(colors);
      position.needsUpdate = true;
      lines.geometry.attributes.color.needsUpdate = true;
    } else {
      lines.geometry.dispose();
      lines.geometry = new THREE.BufferGeometry();
      lines.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices), 3));
      lines.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 4));
    }
  }

  return { update };
}
