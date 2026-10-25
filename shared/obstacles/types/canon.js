// Cañón: un búnker con una boca a ras de suelo (hacia su sur local) y un cañón encima.
// La bola que entra por la boca queda atrapada (oculta y quieta). Tras "espera" segundos sale
// disparada desde la punta del cañón con un vector FIJO: "fuerza" (m/s) en la dirección que dan
// "angulo" (grados, horario desde el norte local) e "inclinacion" (grados sobre el horizonte).
// Siempre el mismo disparo, venga como venga la bola. Mientras está dentro, R funciona normal.
// La animación de apuntar, el retroceso y el humo los hace el cliente (con los eventos).

import * as THREE from 'three';
import { createBody, addBox, addDecoration, addZone } from '../parts.js';

const DEPTH = 1;
const HEIGHT = 0.55;
const MOUTH_HEIGHT = 0.3;
export const CANNON_PIVOT = [0, 0.78, -0.05];
export const BARREL_LENGTH = 0.9;

// Dirección del disparo en los ejes del cañón
export function aimDirection(p) {
  const a = (p.angulo * Math.PI) / 180;
  const i = (p.inclinacion * Math.PI) / 180;
  return { x: Math.sin(a) * Math.cos(i), y: Math.sin(i), z: -Math.cos(a) * Math.cos(i) };
}

export default {
  params: {
    angulo: { default: 0, min: -180, max: 180 },
    inclinacion: { default: 35, min: 5, max: 80 },
    fuerza: { default: 7, min: 1, max: 25 },
    espera: { default: 0.8, min: 0.2, max: 5 }, // segundos que la bola pasa dentro
    ancho: { default: 1.2, min: 0.6, max: 4 }, // ancho del búnker (m)
    boca: { default: 0.5, min: 0.25, max: 3.5 }, // ancho de la boca: más ancha = más fácil entrar
  },

  build(p) {
    // Búnker de piedra: dos bloques a los lados de la boca, uno encima y uno al fondo
    const base = createBody(false);
    const mouth = Math.min(p.boca, p.ancho - 0.2);
    const sideWidth = (p.ancho - mouth) / 2;
    for (const sign of [-1, 1]) {
      addBox(base, { size: [sideWidth, HEIGHT, DEPTH], at: [sign * (mouth / 2 + sideWidth / 2), HEIGHT / 2, 0], tag: 'piedra', material: 'piedra' });
    }
    addBox(base, { size: [mouth, HEIGHT - MOUTH_HEIGHT, DEPTH], at: [0, (HEIGHT + MOUTH_HEIGHT) / 2, 0], tag: 'piedra', material: 'piedra' });
    addBox(base, { size: [mouth, MOUTH_HEIGHT, 0.4], at: [0, MOUTH_HEIGHT / 2, -DEPTH / 2 + 0.2], tag: 'piedra', material: 'piedra' });
    // Boca oscura (solo se ve) y la zona que atrapa la bola: todo el túnel, hasta la entrada,
    // para que una bola que llega despacio no se quede parada en la boca
    addDecoration(base, { geometry: new THREE.PlaneGeometry(mouth, MOUTH_HEIGHT), at: [0, MOUTH_HEIGHT / 2, -DEPTH / 2 + 0.41], tag: 'peligroOscuro' });
    addZone(base, { size: [mouth - 0.05, 0.25, 0.6], at: [0, 0.13, 0.2], action: 'atrapar' });

    // El cañón (solo se ve; el cliente lo anima). Su origen es el eje sobre el que gira
    const tubo = createBody(false);
    const d = aimDirection(p);
    const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.x, d.y, d.z));
    const rotation = [along.x, along.y, along.z, along.w];
    const center = [d.x * BARREL_LENGTH * 0.45, d.y * BARREL_LENGTH * 0.45, d.z * BARREL_LENGTH * 0.45];
    addDecoration(tubo, { geometry: new THREE.CylinderGeometry(0.11, 0.14, BARREL_LENGTH, 16), at: center, rotation, tag: 'tubo' });
    const tip = [d.x * BARREL_LENGTH * 0.92, d.y * BARREL_LENGTH * 0.92, d.z * BARREL_LENGTH * 0.92];
    addDecoration(tubo, { geometry: new THREE.TorusGeometry(0.12, 0.035, 8, 16).rotateX(Math.PI / 2), at: tip, rotation, tag: 'acento' });
    addDecoration(tubo, { geometry: new THREE.SphereGeometry(0.17, 16, 10), tag: 'tubo' });
    return { cuerpos: { base, tubo } };
  },

  // Los dos cuerpos son fijos, pero el tubo tiene su origen en el eje (no en el suelo)
  pose() {
    return { tubo: { position: CANNON_PIVOT, rotation: [0, 0, 0, 1] } };
  },

  actions: {
    atrapar({ params: p, obstacle, t, ball }) {
      if (!ball.cooldown(obstacle.id, 0.3)) return;
      const d = aimDirection(p);
      const muzzle = BARREL_LENGTH + 0.15; // un poco más allá de la punta
      const firePosition = obstacle.toWorld('tubo', { x: d.x * muzzle, y: d.y * muzzle, z: d.z * muzzle }, t);
      const fireVelocity = obstacle.directionToWorld('base', { x: d.x * p.fuerza, y: d.y * p.fuerza, z: d.z * p.fuerza }, t);
      const holdAt = obstacle.toWorld('base', { x: 0, y: 0.15, z: -0.1 }, t);
      ball.capture({ holdAt, releaseAt: t + p.espera, firePosition, fireVelocity });
      ball.emit('captura');
    },
  },
};
