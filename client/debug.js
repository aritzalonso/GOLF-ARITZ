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
      const material = object.material;
      if (material && !object.isLineSegments && !material.userData.alwaysWireframe) material.wireframe = wireframe;
    });
    console.log(`Modo alambre: ${wireframe ? 'activado' : 'desactivado'}`);
  });
}

// F3: muestra u oculta los colisionadores. La física ahora va en el servidor, así que se dibujan
// en alambre las partes del recorrido que tienen física: son exactamente las mismas geometrías
// con las que el servidor crea sus colisionadores.
const COLLIDER_COLORS = {
  suelo: 0x00e5ff,
  pared: 0xffb300,
  copa: 0xff4081,
  terreno: 0x76ff03,
  agua: 0x2979ff,
  'zona-fuera': 0xff1744,
  brasas: 0xff1744,
  'sensor-hoyo': 0xffffff,
  'soporte-muralla': 0xb388ff,
};

let collidersVisible = false;
const colliderViews = new Set();

export function setupColliderToggle() {
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F3') return;
    event.preventDefault();
    collidersVisible = !collidersVisible;
    for (const view of colliderViews) view.visible = collidersVisible;
    console.log(`Colisionadores: ${collidersVisible ? 'visibles' : 'ocultos'}`);
  });
}

export function createColliderView(course) {
  const group = new THREE.Group();
  group.visible = collidersVisible;
  for (const { tag, geometry } of course.parts) {
    if (!(tag in COLLIDER_COLORS)) continue;
    const material = new THREE.MeshBasicMaterial({
      color: COLLIDER_COLORS[tag],
      wireframe: true,
      transparent: true,
      opacity: tag === 'terreno' ? 0.25 : 0.7,
      depthTest: false, // se ven por encima de todo, aunque estén tapados
    });
    material.userData.alwaysWireframe = true; // F2 no debe tocarlo
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 999;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  // Obstáculos: sus formas de Rapier (cajas, cilindros, bolas), que se mueven con pose(t)
  const moving = [];
  for (const obstacle of course.obstacles ?? []) {
    for (const body of obstacle.bodies) {
      const object = new THREE.Group();
      for (const shape of body.colliders) object.add(colliderShapeMesh(shape));
      group.add(object);
      moving.push({ obstacle, name: body.name, object });
    }
  }

  colliderViews.add(group);
  return {
    object: group,
    // t: tiempo del hoyo
    update(t) {
      if (!group.visible) return;
      for (const { obstacle, name, object } of moving) {
        const { position, rotation } = obstacle.poseAt(t).get(name);
        object.position.set(position.x, position.y, position.z);
        object.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
      }
    },
    dispose() {
      colliderViews.delete(group);
    },
  };
}

// Malla en alambre de un colisionador de obstáculo (ver shared/obstacles/parts.js)
function colliderShapeMesh(shape) {
  let geometry;
  if (shape.shape === 'caja') geometry = new THREE.BoxGeometry(...shape.half.map((h) => 2 * (h + shape.round)));
  else if (shape.shape === 'cilindro') geometry = new THREE.CylinderGeometry(shape.radius, shape.radius, shape.halfHeight * 2, 12);
  else geometry = new THREE.SphereGeometry(shape.radius, 12, 8);
  const material = new THREE.MeshBasicMaterial({
    color: COLLIDER_COLORS[shape.tag] ?? 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.8,
    depthTest: false,
  });
  material.userData.alwaysWireframe = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...shape.position);
  mesh.quaternion.set(...shape.rotation);
  mesh.renderOrder = 999;
  return mesh;
}
