// Público de las gradas (prompt 23a, tema torneo): figuras low-poly sentadas en las filas de las gradas. Solo
// visual y solo cliente: no hay física, ni red, ni nada que dependa de ellas. Dos InstancedMesh (cuerpos y
// brazos, dos llamadas de dibujo en total) y pocas decenas de figuras por hoyo. Cuando alguien emboca
// (`cheer()`), levantan los brazos y dan saltitos durante 2 s; en reposo se balancean un poco.

import * as THREE from 'three';
import { spectatorBodyGeometry, spectatorArmGeometry, BLEACHER } from './torneoModels.js';

const DEG = Math.PI / 180;
const CHEER_TIME = 2.2; // segundos que dura la celebración
const MAX_PER_ROW = 8;
const SHIRTS = [0xc0392b, 0x2f6fb0, 0xf2c230, 0x3f9b4a, 0xe8dcc5, 0x8e5bd6];

// stands: [{ x, y, z, rot (grados), escala }] en el mundo (metros). Devuelve null si no hay gradas.
export function createCrowd(stands, seed = 1) {
  const seats = [];
  let rngState = seed * 9301 + 49297;
  const random = () => ((rngState = (rngState * 9301 + 49297) % 233280) / 233280);
  for (const stand of stands) {
    const scale = stand.escala ?? 1;
    const perRow = Math.min(MAX_PER_ROW, Math.floor((BLEACHER.length * scale - 0.8) / 0.75));
    const cos = Math.cos(-stand.rot * DEG);
    const sin = Math.sin(-stand.rot * DEG);
    for (let r = 0; r < BLEACHER.rows; r++) {
      for (let c = 0; c < perRow; c++) {
        if (random() < 0.12) continue; // algún asiento vacío
        const lx = (c - (perRow - 1) / 2) * 0.75 * scale;
        const lz = (-BLEACHER.depth * r - BLEACHER.depth / 2 + 0.1) * scale;
        seats.push({
          x: stand.x + lx * cos + lz * sin,
          y: stand.y + (BLEACHER.rise * (r + 1) + 0.06) * scale,
          z: stand.z - lx * sin + lz * cos,
          yaw: -stand.rot * DEG, // miran hacia delante de las gradas
          scale: 0.9 * scale,
          phase: random() * 6.28,
          shirt: SHIRTS[Math.floor(random() * SHIRTS.length)],
        });
      }
    }
  }
  if (!seats.length) return null;

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const bodies = new THREE.InstancedMesh(spectatorBodyGeometry(), material, seats.length);
  const arms = new THREE.InstancedMesh(spectatorArmGeometry(), material, seats.length * 2);
  const color = new THREE.Color();
  seats.forEach((seat, i) => {
    color.setHex(seat.shirt);
    bodies.setColorAt(i, color);
    arms.setColorAt(i * 2, color);
    arms.setColorAt(i * 2 + 1, color);
  });
  for (const mesh of [bodies, arms]) {
    mesh.castShadow = false; // pocas decenas de figuras: sin sombra, que no pesen
    mesh.frustumCulled = false;
  }
  bodies.name = 'publico-cuerpos';
  arms.name = 'publico-brazos';
  const group = new THREE.Group();
  group.add(bodies, arms);

  const dummy = new THREE.Object3D();
  const armHolder = new THREE.Object3D();
  const armMatrix = new THREE.Matrix4();
  let cheerStart = -100;

  return {
    object: group,
    count: seats.length,
    // Lo llama el mundo cuando llega un evento de embocar (time = el reloj de update)
    cheer(time) {
      cheerStart = time;
    },
    update(time) {
      const since = time - cheerStart;
      const cheering = since >= 0 && since < CHEER_TIME;
      const fade = cheering ? Math.min(1, since / 0.15, (CHEER_TIME - since) / 0.4) : 0;
      seats.forEach((seat, i) => {
        const sway = Math.sin(time * 1.3 + seat.phase) * 0.02;
        const jump = cheering ? Math.abs(Math.sin(time * 9 + seat.phase)) * 0.12 * fade : 0;
        dummy.position.set(seat.x, seat.y + jump, seat.z);
        dummy.rotation.set(0, seat.yaw, sway);
        dummy.scale.setScalar(seat.scale);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        // Brazos: cuelgan del hombro; al celebrar suben hasta arriba y se agitan
        for (let side = 0; side < 2; side++) {
          const sign = side ? 1 : -1;
          const raise = fade * (Math.PI * 0.92 + Math.sin(time * 12 + seat.phase + side) * 0.18);
          armHolder.position.set(sign * 0.2, 0.45, 0);
          armHolder.rotation.set(0, 0, -sign * raise);
          armHolder.updateMatrix();
          arms.setMatrixAt(i * 2 + side, armMatrix.multiplyMatrices(dummy.matrix, armHolder.matrix));
        }
      });
      bodies.instanceMatrix.needsUpdate = true;
      arms.instanceMatrix.needsUpdate = true;
    },
    setVisible(on) {
      group.visible = on;
    },
  };
}
