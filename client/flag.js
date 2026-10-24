// Bandera del hoyo: mástil a rayas que sale del fondo de la copa y un banderín con el número
// del hoyo que ondea con el viento. Solo se ve: no tiene física (la bola la atraviesa).

import * as THREE from 'three';
import { CUP_DEPTH } from '@shared/constants.js';
import { poleTexture, flagTexture } from './textures.js';

const POLE_HEIGHT = 1.1; // por encima del suelo
const POLE_RADIUS = 0.014;
const CLOTH_WIDTH = 0.44;
const CLOTH_HEIGHT = 0.28;
const STRIPE_LENGTH = 0.12; // largo de cada raya del mástil

export function createFlag({ position, number, theme }) {
  const flag = new THREE.Group();
  flag.position.copy(position);

  // Mástil a rayas: la textura se repite a lo largo
  const poleLength = POLE_HEIGHT + CUP_DEPTH;
  const stripes = poleTexture(theme);
  stripes.repeat.set(1, poleLength / (STRIPE_LENGTH * 2));
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(POLE_RADIUS, POLE_RADIUS, poleLength, 10),
    new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.5 }),
  );
  pole.position.y = -CUP_DEPTH + poleLength / 2;
  pole.castShadow = true;
  flag.add(pole);

  // Bolita en la punta
  const tip = new THREE.Mesh(new THREE.SphereGeometry(POLE_RADIUS * 1.8, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  tip.position.y = POLE_HEIGHT;
  flag.add(tip);

  // Banderín: plano subdividido para poder ondularlo, con el borde izquierdo pegado al mástil
  const clothGeometry = new THREE.PlaneGeometry(CLOTH_WIDTH, CLOTH_HEIGHT, 12, 4);
  clothGeometry.translate(CLOTH_WIDTH / 2 + POLE_RADIUS, POLE_HEIGHT - CLOTH_HEIGHT / 2 - 0.04, 0);
  const rest = clothGeometry.attributes.position.array.slice(); // posiciones sin viento
  const cloth = new THREE.Mesh(
    clothGeometry,
    new THREE.MeshStandardMaterial({ map: flagTexture(theme, number), side: THREE.DoubleSide, roughness: 0.8 }),
  );
  cloth.castShadow = true;
  flag.add(cloth);

  // Ondea: cada vértice se desplaza con una onda que avanza desde el mástil hacia fuera.
  // Junto al mástil no se mueve; en la punta, lo que más.
  function update(time) {
    const position = clothGeometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const along = (x - POLE_RADIUS) / CLOTH_WIDTH; // 0 en el mástil, 1 en la punta
      const wave = Math.sin(x * 14 - time * 6 + y * 3) * 0.035 + Math.sin(x * 23 - time * 9.5) * 0.012;
      position.setZ(i, rest[i * 3 + 2] + wave * along);
      position.setY(i, y - along * along * 0.03); // la punta cae un poquito
    }
    position.needsUpdate = true;
    clothGeometry.computeVertexNormals();
  }

  // El banderín apunta siempre en la misma dirección (como si soplara el viento)
  flag.rotation.y = -0.6;
  update(0);
  return { object: flag, update };
}
