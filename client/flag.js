// Bandera decorativa del hoyo: mástil fino que sale del fondo de la copa y un banderín
// triangular. Solo se ve: no tiene física (la bola la atraviesa).

import * as THREE from 'three';
import { CUP_DEPTH } from '@shared/constants.js';

const POLE_HEIGHT = 1.0; // por encima del suelo
const POLE_RADIUS = 0.012;

export function createFlag(holePosition) {
  const flag = new THREE.Group();
  flag.position.copy(holePosition);

  const poleLength = POLE_HEIGHT + CUP_DEPTH;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(POLE_RADIUS, POLE_RADIUS, poleLength, 8),
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2 }),
  );
  pole.position.y = -CUP_DEPTH + poleLength / 2;
  pole.castShadow = true;
  flag.add(pole);

  // Banderín: un triángulo pegado a la punta del mástil
  const pennant = new THREE.BufferGeometry();
  pennant.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, POLE_HEIGHT, 0, 0, POLE_HEIGHT - 0.22, 0, 0.36, POLE_HEIGHT - 0.11, 0],
      3,
    ),
  );
  pennant.computeVertexNormals();
  const pennantMesh = new THREE.Mesh(
    pennant,
    new THREE.MeshStandardMaterial({ color: 0xffd23f, side: THREE.DoubleSide }),
  );
  pennantMesh.castShadow = true;
  flag.add(pennantMesh);

  return flag;
}
