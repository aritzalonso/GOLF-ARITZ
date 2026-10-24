// Modelo del putter, hecho solo con geometrías de Three.js, estilo cartoon.
//
// Ejes del modelo: el origen está en el centro de la cara de golpeo, a ras de suelo.
// +X es la dirección del golpe (hacia donde mira la cara), +Y arriba, Z de lado.

import * as THREE from 'three';

export const HEAD_HEIGHT = 0.045;
const HEAD_LENGTH = 0.05; // de delante a atrás
const HEAD_WIDTH = 0.14; // de lado a lado
const SHAFT_LENGTH = 0.85;
const GRIP_LENGTH = 0.24;

export function createPutterModel() {
  const putter = new THREE.Group();
  const materials = [];
  const material = (color, options = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, transparent: true, ...options });
    materials.push(m);
    return m;
  };

  // Cabeza: un bloque dorado, ancho de lado a lado
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(HEAD_LENGTH, HEAD_HEIGHT, HEAD_WIDTH),
    material(0xf2c14e, { metalness: 0.3, roughness: 0.35 }),
  );
  head.position.set(-HEAD_LENGTH / 2, HEAD_HEIGHT / 2, 0);
  putter.add(head);

  // Cuello: une la cabeza (cerca del extremo) con la varilla
  const neckBase = new THREE.Vector3(-HEAD_LENGTH / 2, HEAD_HEIGHT, -HEAD_WIDTH * 0.35);
  // La varilla se inclina hacia un lado y un poco hacia atrás, para no tapar la bola
  const shaftDirection = new THREE.Vector3(-0.15, 1, -0.4).normalize();
  const neckTop = neckBase.clone().addScaledVector(shaftDirection, 0.04);
  putter.add(cylinderBetween(neckBase, neckTop, 0.011, material(0xd9a636)));

  // Varilla gris y, en su extremo, la empuñadura roja más gruesa
  const shaftTop = neckTop.clone().addScaledVector(shaftDirection, SHAFT_LENGTH);
  putter.add(cylinderBetween(neckTop, shaftTop, 0.007, material(0xb8bcc4, { metalness: 0.5, roughness: 0.3 })));
  const gripStart = shaftTop.clone().addScaledVector(shaftDirection, -GRIP_LENGTH);
  putter.add(cylinderBetween(gripStart, shaftTop, 0.016, material(0xd8363a)));

  putter.traverse((object) => {
    object.castShadow = true;
  });

  return {
    object: putter,
    // Para el fundido al desaparecer
    setOpacity(opacity) {
      for (const m of materials) m.opacity = opacity;
    },
  };
}

// Cilindro que va del punto a al punto b
function cylinderBetween(a, b, radius, material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 10), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
