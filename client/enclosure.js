// Recinto de las mazmorras (prompt 15, theme.enclosure): muros altos de sillería alrededor del hoyo,
// con contrafuertes y antorchas. Junto con el cielo y la niebla casi negros, hace que el hoyo
// parezca un sótano SIN poner techo (la cámara chocaría con él).
//
// Solo se ve: no tiene física (está fuera del recorrido, más allá del terreno de juego) y la cámara
// no lo choca. Es una malla para la piedra, una para los soportes de las antorchas, una para las
// llamas (InstancedMesh, parpadean) y unos puntos para el halo: 4 llamadas de dibujo.
// Sin luces puntuales: las antorchas son solo emisivas, para no bajar los FPS.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '@shared/course/random.js';
import { sillarMaps } from './textures.js';

const THICK = 1.2; // grosor del muro
const BUTTRESS = { width: 0.9, out: 0.7 };
const TORCH_HEIGHT = 2.4; // sobre el suelo del hoyo
const SINK = 3; // el muro empieza tanto por debajo del nivel más bajo (cubre colinas y agua)

// UV de caja (como en courseView): la textura pegada desde el lado al que mira cada cara. En estos
// muros tan grandes cubre 2 × 2 m (bloques de 50 cm de alto), para que no parezcan ladrillos
const TILE = 2;
function boxUV(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / TILE;
    uv[i * 2 + 1] = v / TILE;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

const box = (x0, x1, y0, y1, z0, z1) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

// Textura del halo de las antorchas: punto suave naranja
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,190,110,1)');
  g.addColorStop(0.35, 'rgba(255,140,50,0.45)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// course: el de buildCourse (límites y nivel); theme.enclosure = { height, margin, torchEvery }
export function createEnclosure(course, theme) {
  const config = theme.enclosure;
  const group = new THREE.Group();
  if (!config) return { object: group, update() {} };

  const random = createRandom(0x70c4);
  const b = course.bounds;
  const x0 = b.min.x - config.margin;
  const x1 = b.max.x + config.margin;
  const z0 = b.min.z - config.margin;
  const z1 = b.max.z + config.margin;
  const floor = b.min.y; // lo más bajo del recorrido
  const bottom = floor - SINK;
  const top = b.max.y + config.height;

  // Los cuatro muros (por fuera del rectángulo) y, por dentro, contrafuertes y antorchas
  const stone = [
    box(x0 - THICK, x1 + THICK, bottom, top, z0 - THICK, z0),
    box(x0 - THICK, x1 + THICK, bottom, top, z1, z1 + THICK),
    box(x0 - THICK, x0, bottom, top, z0, z1),
    box(x1, x1 + THICK, bottom, top, z0, z1),
  ];
  const brackets = [];
  const torches = [];
  // Lados: [inicio, fin, punto(t) en la cara interior, normal hacia dentro]
  const sides = [
    { length: x1 - x0, at: (t) => [x0 + t, z0], inward: [0, 1] },
    { length: x1 - x0, at: (t) => [x0 + t, z1], inward: [0, -1] },
    { length: z1 - z0, at: (t) => [x0, z0 + t], inward: [1, 0] },
    { length: z1 - z0, at: (t) => [x1, z0 + t], inward: [-1, 0] },
  ];
  for (const side of sides) {
    const count = Math.max(1, Math.round(side.length / config.torchEvery));
    const step = side.length / count;
    for (let k = 0; k <= count; k++) {
      const t = k * step;
      const [x, z] = side.at(t);
      const [nx, nz] = side.inward;
      // Contrafuerte cada dos tramos (y en las esquinas)
      if (k % 2 === 0) {
        const along = nx === 0 ? [1, 0] : [0, 1];
        const hw = BUTTRESS.width / 2;
        const bx0 = Math.min(x - along[0] * hw, x + along[0] * hw + nx * BUTTRESS.out);
        const bx1 = Math.max(x + along[0] * hw, x - along[0] * hw + nx * BUTTRESS.out);
        const bz0 = Math.min(z - along[1] * hw, z + along[1] * hw + nz * BUTTRESS.out);
        const bz1 = Math.max(z + along[1] * hw, z - along[1] * hw + nz * BUTTRESS.out);
        stone.push(box(bx0, bx1, bottom, top - 1.5 - random() * 1.5, bz0, bz1));
        continue;
      }
      // Antorcha en el tramo: soporte de hierro y la llama encima
      const y = floor + TORCH_HEIGHT + random() * 0.3;
      const px = x + nx * 0.25;
      const pz = z + nz * 0.25;
      brackets.push(box(px - 0.05, px + 0.05, y - 0.5, y, pz - 0.05, pz + 0.05));
      brackets.push(box(x + nx * 0.02 - 0.04, x + nx * 0.25 + 0.04, y - 0.35, y - 0.3, z + nz * 0.02 - 0.04, z + nz * 0.25 + 0.04));
      brackets.push(new THREE.CylinderGeometry(0.11, 0.06, 0.14, 8).translate(px, y + 0.02, pz));
      torches.push({ x: px, y: y + 0.18, z: pz, phase: random() * 100 });
    }
  }

  const { map, normalMap } = sillarMaps(theme);
  const wall = new THREE.Mesh(
    boxUV(mergeGeometries(stone.map((g) => g.toNonIndexed()))),
    new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xbab3a6, roughness: 0.95 }),
  );
  wall.receiveShadow = true;
  group.add(wall);

  if (torches.length) {
    const iron = new THREE.Mesh(
      mergeGeometries(brackets.map((g) => g.toNonIndexed())),
      new THREE.MeshStandardMaterial({ color: theme.obstacles.hierro, roughness: 0.5, metalness: 0.5 }),
    );
    group.add(iron);
  }

  // Llamas: un cono emisivo por antorcha (sin luz: se ven brillar con el tone mapping)
  const flameGeometry = new THREE.ConeGeometry(0.1, 0.34, 7).translate(0, 0.17, 0);
  const flames = new THREE.InstancedMesh(
    flameGeometry,
    new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false }),
    Math.max(1, torches.length),
  );
  flames.count = torches.length;
  group.add(flames);
  // Halos: puntos grandes con mezcla aditiva (una sola llamada de dibujo)
  const glowPositions = new Float32Array(torches.flatMap((t) => [t.x, t.y + 0.12, t.z]));
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.BufferAttribute(glowPositions, 3));
  const glow = new THREE.Points(
    glowGeometry,
    new THREE.PointsMaterial({ map: glowTexture(), size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  group.add(glow);

  const dummy = new THREE.Object3D();
  return {
    object: group,
    // Las llamas parpadean: escala y algo de inclinación con un "ruido" de senos por antorcha
    update(time) {
      torches.forEach((torch, i) => {
        const t = time * 9 + torch.phase;
        const flicker = 0.82 + 0.12 * Math.sin(t) + 0.08 * Math.sin(t * 2.3 + 1.7);
        dummy.position.set(torch.x, torch.y - 0.1, torch.z);
        dummy.rotation.set(0.12 * Math.sin(t * 0.7), 0, 0.12 * Math.sin(t * 0.9 + 2));
        dummy.scale.set(1, flicker * 1.15, 1);
        dummy.updateMatrix();
        flames.setMatrixAt(i, dummy.matrix);
      });
      flames.instanceMatrix.needsUpdate = true;
      glow.material.size = 2.1 + 0.25 * Math.sin(time * 7.3);
    },
  };
}
