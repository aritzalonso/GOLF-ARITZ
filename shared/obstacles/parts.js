// Piezas para construir obstáculos: cada función añade a un "cuerpo" su parte visual (geometría
// de Three.js con un tag de color) y, si es sólida, el colisionador equivalente para Rapier.
// Así lo que se ve coincide con lo que choca.
//
// Un cuerpo es { movil, parts: [{ tag, geometry }], colliders: [descripción] }. Las posiciones
// van en el sistema del propio cuerpo (su origen es el punto sobre el que se mueve o gira).
//
// Descripción de un colisionador (la usa shared/physics/obstacleBodies.js):
//   { shape: 'caja' | 'cilindro' | 'bola', half: [x, y, z] | radius, halfHeight, round,
//     position: [x, y, z], rotation: [x, y, z, w], material, tag, sensor?, action?, conveyor? }
//   tag: 'pared' (no se pisa: la bola rebota y, si se para encima, está fuera) o 'suelo'.
//   sensor: zona que no choca (solo detecta); action: acción del tipo que se ejecuta con la bola.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const IDENTITY = [0, 0, 0, 1];

export function createBody(movil) {
  return { movil, parts: [], colliders: [] };
}

// Cuaternión [x, y, z, w] de un giro de "angle" radianes alrededor del eje 'x', 'y' o 'z'
export function axisRotation(axis, angle) {
  const s = Math.sin(angle / 2);
  const c = Math.cos(angle / 2);
  return [axis === 'x' ? s : 0, axis === 'y' ? s : 0, axis === 'z' ? s : 0, c];
}

function place(geometry, position, rotation) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion(...rotation),
    new THREE.Vector3(1, 1, 1),
  );
  return geometry.applyMatrix4(matrix);
}

// Caja de tamaño size = [ancho (x), alto (y), fondo (z)] centrada en "at".
// round: radio del redondeo de las aristas (en el dibujo y en la física)
// action: nombre de la acción del tipo que se ejecuta cuando la bola choca con ella (seta…)
// conveyor: { speed, drag } si es una cinta transportadora (arrastra hacia su norte local)
export function addBox(body, { size, at = [0, 0, 0], rotation = IDENTITY, tag, material = 'madera', surface = 'pared', round = 0, solid = true, action, conveyor }) {
  const geometry = round > 0 ? new RoundedBoxGeometry(...size, 2, round) : new THREE.BoxGeometry(...size);
  body.parts.push({ tag, geometry: place(geometry, at, rotation) });
  if (solid) {
    body.colliders.push({
      shape: 'caja',
      half: size.map((s) => s / 2 - round), // en Rapier el redondeo se suma por fuera
      round,
      position: at,
      rotation,
      material,
      tag: surface,
      action,
      conveyor,
    });
  }
}

// Solo el colisionador de una caja (sin dibujo): para los aspectos (prompt 15) que dibujan algo
// más detallado (una reja, una hoja de hacha) pero chocan como una caja sencilla
// (prompt 17b: también con action y conveyor, para la vía de vagoneta, que choca como la cinta)
export function addCollider(body, { size, at = [0, 0, 0], rotation = IDENTITY, material = 'madera', surface = 'pared', round = 0, action, conveyor }) {
  body.colliders.push({ shape: 'caja', half: size.map((s) => s / 2 - round), round, position: at, rotation, material, tag: surface, action, conveyor });
}

// Zona invisible (sensor): no choca, solo detecta que la bola está dentro y ejecuta "action"
// en cada paso (acelerador, trampolín, viento del ventilador, portal, boca del cañón…)
export function addZone(body, { size, at = [0, 0, 0], rotation = IDENTITY, action }) {
  body.colliders.push({ shape: 'caja', half: size.map((s) => s / 2), round: 0, position: at, rotation, material: 'madera', sensor: true, action });
}

// Cilindro vertical (eje Y) de radio "radius" y alto "height" centrado en "at"
export function addCylinder(body, { radius, height, at = [0, 0, 0], rotation = IDENTITY, tag, material = 'madera', surface = 'pared', solid = true, segments = 16, action }) {
  body.parts.push({ tag, geometry: place(new THREE.CylinderGeometry(radius, radius, height, segments), at, rotation) });
  if (solid) body.colliders.push({ shape: 'cilindro', radius, halfHeight: height / 2, position: at, rotation, material, tag: surface, action });
}

export function addSphere(body, { radius, at = [0, 0, 0], tag, material = 'madera', surface = 'pared', solid = true }) {
  body.parts.push({ tag, geometry: place(new THREE.SphereGeometry(radius, 20, 14), at, IDENTITY) });
  if (solid) body.colliders.push({ shape: 'bola', radius, position: at, rotation: IDENTITY, material, tag: surface });
}

// Solo decoración (no choca): cualquier geometría colocada en "at"
export function addDecoration(body, { geometry, at = [0, 0, 0], rotation = IDENTITY, tag }) {
  body.parts.push({ tag, geometry: place(geometry, at, rotation) });
}

// Caja a rayas (barras de peligro, barreras): varios tramos alternando dos tags, a lo largo de x.
// La física es una sola caja.
export function addStripedBox(body, { size, at = [0, 0, 0], tags, stripe = 0.2, round = 0, material = 'madera', surface = 'pared' }) {
  const [width, height, depth] = size;
  const count = Math.max(1, Math.round(width / stripe));
  for (let i = 0; i < count; i++) {
    const x = at[0] - width / 2 + (width / count) * (i + 0.5);
    body.parts.push({ tag: tags[i % 2], geometry: place(new THREE.BoxGeometry(width / count, height, depth), [x, at[1], at[2]], IDENTITY) });
  }
  body.colliders.push({ shape: 'caja', half: size.map((s) => s / 2 - round), round, position: at, rotation: IDENTITY, material, tag: surface });
}

// Interpolación suave entre 0 y 1 (acelera al principio y frena al final)
export function ease(u) {
  const clamped = Math.min(Math.max(u, 0), 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

// Solo el colisionador de un cilindro vertical o de una bola (sin dibujo): para los aspectos del prompt 23b
export function addCylinderCollider(body, { radius, height, at = [0, 0, 0], rotation = IDENTITY, material = 'madera', surface = 'pared', action }) {
  body.colliders.push({ shape: 'cilindro', radius, halfHeight: height / 2, position: at, rotation, material, tag: surface, action });
}
export function addSphereCollider(body, { radius, at = [0, 0, 0], material = 'madera', surface = 'pared' }) {
  body.colliders.push({ shape: 'bola', radius, position: at, rotation: IDENTITY, material, tag: surface });
}
