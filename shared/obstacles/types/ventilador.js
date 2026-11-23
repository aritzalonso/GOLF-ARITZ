// Ventilador: un poste con unas aspas que giran y, delante (hacia su norte local), una zona de
// viento que empuja la bola. El empujón es una aceleración que se reduce con la distancia:
//   aceleración = fuerza × (1 − distancia / alcance)
// Puede encenderse y apagarse a intervalos (encendido / apagado, en segundos, según el tiempo del
// hoyo; con 0, siempre encendido). Apagado no empuja y sus aspas se paran.

import * as THREE from 'three';
import { createBody, addCylinder, addCylinderCollider, addDecoration, addZone, axisRotation } from '../parts.js';

const HUB = [0, 0.38, 0]; // centro de las aspas
const FACE = 0.12; // la zona de viento empieza un poco por delante de las aspas
const SPIN = 3; // vueltas por segundo de las aspas cuando está encendido

// ¿Está encendido en el instante t?
export function fanIsOn(p, t) {
  if (p.encendido <= 0 || p.apagado <= 0) return true;
  const period = p.encendido + p.apagado;
  return ((t % period) + period) % period < p.encendido;
}

// Segundos que lleva encendido desde t = 0 (para girar las aspas sin saltos al apagarse)
function onTime(p, t) {
  if (p.encendido <= 0 || p.apagado <= 0) return t;
  const period = p.encendido + p.apagado;
  const cycles = Math.floor(t / period);
  return cycles * p.encendido + Math.min(t - cycles * period, p.encendido);
}

// Molinillo de viento (prompt 18b): poste de madera (choca igual que el del ventilador) y cuatro aspas
// de colores dobladas, como un molinillo de papel. La zona de viento es la misma
const PINWHEEL_COLORS = ['rojo', 'peligro', 'ventilador', 'blanco'];
function buildPinwheel(p) {
  const carcasa = createBody(false);
  addCylinder(carcasa, { radius: 0.06, height: HUB[1], at: [0, HUB[1] / 2, 0.08], tag: 'madera' });
  addDecoration(carcasa, { geometry: new THREE.BoxGeometry(0.05, 0.05, 0.12), at: [HUB[0], HUB[1], 0.06], tag: 'madera' });
  addZone(carcasa, { size: [p.ancho, 0.6, p.alcance], at: [0, 0.3, -FACE - p.alcance / 2], action: 'soplar' });
  const aspas = createBody(true);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const blade = new THREE.BufferGeometry();
    // Triángulo doblado: de la punta del centro a la punta de fuera, con una esquina levantada
    blade.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.05, 0.3, 0.04, 0.16, 0.16, 0, 0, 0, 0, 0.16, 0.16, 0, 0.05, 0.3, 0.04], 3));
    blade.computeVertexNormals();
    addDecoration(aspas, { geometry: blade, rotation: axisRotation('z', -angle), tag: PINWHEEL_COLORS[i] });
  }
  addDecoration(aspas, { geometry: new THREE.SphereGeometry(0.035, 10, 6), tag: 'acento' });
  return { cuerpos: { carcasa, aspas } };
}

export default {
  params: {
    fuerza: { default: 6, min: 0.5, max: 40 }, // m/s² junto al ventilador
    alcance: { default: 3, min: 0.5, max: 10 }, // m
    ancho: { default: 1.2, min: 0.3, max: 4 }, // ancho de la zona de viento
    encendido: { default: 0, min: 0, max: 60 }, // s encendido (0 = siempre)
    apagado: { default: 0, min: 0, max: 60 }, // s apagado
    // Prompt 18b: 'molinillo' = molinillo de viento de colores sobre un poste de madera. Mismo viento
    // Prompt 23b: 'fuelle' = fuelle de herrero (cuero y madera con boquilla de hierro) con una rueda que lo acciona.
    // Mismo viento
    aspecto: { default: 'ventilador', options: ['ventilador', 'molinillo', 'fuelle'] },
  },

  build(p) {
    if (p.aspecto === 'molinillo') return buildPinwheel(p);
    if (p.aspecto === 'fuelle') return buildBellows(p);
    const carcasa = createBody(false);
    addCylinder(carcasa, { radius: 0.06, height: HUB[1], at: [0, HUB[1] / 2, 0.08], tag: 'metal' });
    addDecoration(carcasa, { geometry: new THREE.TorusGeometry(0.3, 0.035, 8, 24), at: HUB, tag: 'ventilador' });
    addDecoration(carcasa, {
      geometry: new THREE.CylinderGeometry(0.12, 0.16, 0.12, 16),
      at: [HUB[0], HUB[1], 0.1],
      rotation: axisRotation('x', Math.PI / 2),
      tag: 'ventilador',
    });
    addZone(carcasa, { size: [p.ancho, 0.6, p.alcance], at: [0, 0.3, -FACE - p.alcance / 2], action: 'soplar' });

    // Aspas: giran alrededor del eje Z (el de la dirección del viento)
    const aspas = createBody(true);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      addDecoration(aspas, {
        geometry: new THREE.BoxGeometry(0.1, 0.26, 0.015),
        at: [Math.sin(angle) * 0.14, Math.cos(angle) * 0.14, 0],
        rotation: axisRotation('z', -angle),
        tag: 'aspaVentilador',
      });
    }
    addDecoration(aspas, { geometry: new THREE.SphereGeometry(0.05, 12, 8), tag: 'acento' });
    return { cuerpos: { carcasa, aspas } };
  },

  pose(p, t) {
    return { aspas: { position: HUB, rotation: axisRotation('z', -2 * Math.PI * SPIN * onTime(p, t)) } };
  },

  actions: {
    soplar({ params: p, obstacle, t, dt, ball }) {
      if (!fanIsOn(p, t)) return;
      const local = obstacle.toLocal('carcasa', ball.position(), t);
      const distance = Math.max(0, -local.z - FACE);
      const acceleration = p.fuerza * Math.max(0, 1 - distance / p.alcance);
      if (acceleration <= 0) return;
      // Una bola parada solo se mueve si el viento puede con la rodadura del suelo
      if (ball.stopped && acceleration <= ball.rolling) return;
      const dir = obstacle.directionToWorld('carcasa', { x: 0, y: 0, z: -1 }, t);
      const v = ball.velocity();
      const dv = acceleration * dt;
      ball.setVelocity({ x: v.x + dir.x * dv, y: v.y + dir.y * dv, z: v.z + dir.z * dv });
      if (ball.cooldown(`${obstacle.id}:viento`, 1)) ball.emit('viento'); // como mucho un evento por segundo
    },
  },
};

// Fuelle de herrero (prompt 23b): el MISMO colisionador (el poste de la carcasa) y la MISMA zona de viento, pero se
// ve un fuelle de cuero entre dos tablas de madera, con la boquilla de hierro hacia el viento y una rueda con
// manivela que gira (el cuerpo `aspas`, con su misma pose)
function buildBellows(p) {
  const carcasa = createBody(false);
  addCylinderCollider(carcasa, { radius: 0.06, height: HUB[1], at: [0, HUB[1] / 2, 0.08] });
  addDecoration(carcasa, { geometry: new THREE.CylinderGeometry(0.06, 0.06, HUB[1], 8), at: [0, HUB[1] / 2, 0.08], tag: 'maderaOscura' });
  addDecoration(carcasa, { geometry: new THREE.BoxGeometry(0.42, 0.04, 0.5), at: [0, HUB[1] + 0.12, 0.05], tag: 'madera' });
  addDecoration(carcasa, { geometry: new THREE.BoxGeometry(0.42, 0.04, 0.5), at: [0, HUB[1] - 0.12, 0.05], tag: 'madera' });
  addDecoration(carcasa, { geometry: new THREE.BoxGeometry(0.4, 0.2, 0.44), at: [0, HUB[1], 0.05], tag: 'maderaOscura' }); // el cuero plegado
  addDecoration(carcasa, { geometry: new THREE.CylinderGeometry(0.03, 0.06, 0.26, 8).rotateX(-Math.PI / 2), at: [0, HUB[1], -0.2], tag: 'hierro' }); // boquilla
  addZone(carcasa, { size: [p.ancho, 0.6, p.alcance], at: [0, 0.3, -FACE - p.alcance / 2], action: 'soplar' });
  const aspas = createBody(true);
  addDecoration(aspas, { geometry: new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12).rotateX(Math.PI / 2), at: [0.25, 0, 0.16], tag: 'hierro' });
  addDecoration(aspas, { geometry: new THREE.BoxGeometry(0.03, 0.22, 0.03), at: [0.25, 0.1, 0.17], tag: 'acento' });
  return { cuerpos: { carcasa, aspas } };
}
