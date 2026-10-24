// Modelo del putter, hecho solo con geometrías de Three.js.
//
// - Cabeza tipo pala: perfil en L (cara de golpeo + reborde trasero) extruido de lado a lado
//   con los bordes biselados, de metal satinado, con una línea blanca de alineación.
// - Cuello curvo, varilla cromada, virola negra y empuñadura de goma con surcos y tapón.
//
// Ejes del modelo: el origen está en el centro de la cara de golpeo, a ras de suelo.
// +X es la dirección del golpe (hacia donde mira la cara), +Y arriba, Z de lado.

import * as THREE from 'three';

export const HEAD_HEIGHT = 0.045;
const HEAD_WIDTH = 0.13; // de lado a lado
const HEAD_TOP_DEPTH = 0.022; // grosor de la parte de arriba (de delante a atrás)
const FLANGE_DEPTH = 0.048; // el reborde trasero, abajo, es más ancho
const FLANGE_HEIGHT = 0.02;
const BEVEL = 0.004;
const SHAFT_LENGTH = 0.82;
const GRIP_LENGTH = 0.26;
// La varilla se inclina hacia un lado y un poco hacia atrás, para no tapar la bola desde la cámara
const SHAFT_DIRECTION = new THREE.Vector3(-0.15, 1, -0.4).normalize();

export function createPutterModel({ envMap = null } = {}) {
  const putter = new THREE.Group();
  const materials = [];
  const material = (options) => {
    const m = new THREE.MeshStandardMaterial({ transparent: true, ...options });
    materials.push(m);
    return m;
  };

  // Acero satinado oscuro ("gunmetal") para la cabeza y cromo para la varilla
  const steel = material({ color: 0x8e96a3, metalness: 0.9, roughness: 0.36, envMap, envMapIntensity: 0.9 });
  const chrome = material({ color: 0xdfe4ec, metalness: 1, roughness: 0.16, envMap, envMapIntensity: 1 });
  const black = material({ color: 0x1b1d21, roughness: 0.55 });
  const white = material({ color: 0xffffff, roughness: 0.4 });
  const rubber = material({ color: 0xffffff, map: gripTexture(), roughness: 0.9 });

  // --- Cabeza ---
  putter.add(new THREE.Mesh(headGeometry(), steel));
  // Línea de alineación encima, en el centro (apunta en la dirección del golpe)
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0012, 0.003), white);
  line.position.set(-HEAD_TOP_DEPTH / 2, HEAD_HEIGHT + 0.0006, 0);
  putter.add(line);

  // --- Cuello curvo: sube desde el talón de la cabeza y se dobla hacia la varilla ---
  const neckBase = new THREE.Vector3(-HEAD_TOP_DEPTH / 2, HEAD_HEIGHT - 0.004, -HEAD_WIDTH * 0.36);
  const neckBend = neckBase.clone().add(new THREE.Vector3(0, 0.03, 0));
  const neckTop = neckBend.clone().addScaledVector(SHAFT_DIRECTION, 0.035);
  const neckCurve = new THREE.CatmullRomCurve3([neckBase, neckBend, neckTop]);
  putter.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.0068, 10), chrome));

  // --- Varilla cromada ---
  const shaftTop = neckTop.clone().addScaledVector(SHAFT_DIRECTION, SHAFT_LENGTH);
  putter.add(cylinderBetween(neckTop, shaftTop, 0.0062, 0.0062, chrome));

  // --- Virola, empuñadura y tapón ---
  const gripStart = shaftTop.clone().addScaledVector(SHAFT_DIRECTION, -GRIP_LENGTH);
  const ferruleStart = gripStart.clone().addScaledVector(SHAFT_DIRECTION, -0.022);
  putter.add(cylinderBetween(ferruleStart, gripStart, 0.0082, 0.0105, black));
  putter.add(cylinderBetween(gripStart, shaftTop, 0.0135, 0.0175, rubber)); // más gruesa arriba
  const capTop = shaftTop.clone().addScaledVector(SHAFT_DIRECTION, 0.006);
  putter.add(cylinderBetween(shaftTop, capTop, 0.0182, 0.0165, black));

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

// Perfil en L de la cabeza (visto de lado), extruido de lado a lado con bisel.
// El bisel "engorda" la figura, así que se dibuja un poco más pequeña para que la medida final
// sea exacta y la cara de golpeo quede justo en x = 0.
function headGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-BEVEL, BEVEL);
  shape.lineTo(-BEVEL, HEAD_HEIGHT - BEVEL);
  shape.lineTo(-HEAD_TOP_DEPTH + BEVEL, HEAD_HEIGHT - BEVEL);
  shape.lineTo(-HEAD_TOP_DEPTH + BEVEL, FLANGE_HEIGHT);
  shape.lineTo(-FLANGE_DEPTH + BEVEL, FLANGE_HEIGHT * 0.75);
  shape.lineTo(-FLANGE_DEPTH + BEVEL, BEVEL);
  shape.closePath();

  const depth = HEAD_WIDTH - 2 * BEVEL;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, -depth / 2); // centrada de lado a lado
  return geometry;
}

// Textura de la goma de la empuñadura: surcos horizontales y una franja de color arriba
function gripTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2d33';
  ctx.fillRect(0, 0, 32, 256);
  ctx.fillStyle = '#1a1c20';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 32, 2);
  // En la textura del cilindro, v = 1 es el extremo de arriba
  ctx.fillStyle = '#e8483b';
  ctx.fillRect(0, 8, 32, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 26, 32, 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Cilindro (o tronco de cono) que va del punto a (radio radiusA) al punto b (radio radiusB)
function cylinderBetween(a, b, radiusA, radiusB, material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const geometry = new THREE.CylinderGeometry(radiusB, radiusA, direction.length(), 14);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
