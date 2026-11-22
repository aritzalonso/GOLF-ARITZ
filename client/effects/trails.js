// Estelas (prompt 21, solo cliente): detrás de cada bola que va rápido (> 2 m/s), una ristra de puntos
// del color de su jugador que se van apagando. Todas las bolas en un solo Points (1 llamada de dibujo).
// Cuántos puntos por bola, según la calidad.

import * as THREE from 'three';
import { createPointsMaterial, createPointsGeometry } from './pointsMaterial.js';

export const TRAIL_LENGTHS = { baja: 12, media: 24, alta: 32 };
const MAX_BALLS = 8;
const CAPACITY = MAX_BALLS * TRAIL_LENGTHS.alta;
const MIN_SPEED = 2; // m/s
const WHITE = new THREE.Color(0xffffff);
const LIFE = 0.5; // s que tarda en apagarse un punto
const SPACING = 0.04; // m entre puntos

export function createTrails(root, getBallColor) {
  const geometry = createPointsGeometry(CAPACITY);
  const material = createPointsMaterial();
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  root.add(points);
  const trails = new Map(); // id → { points: [{ x, y, z, age }], last, color }
  let length = TRAIL_LENGTHS.media;
  const color = new THREE.Color();

  // sample: Map id → { position, oculta, embocada } (lo que se dibuja)
  function update(sample, dt) {
    for (const [id, ball] of sample) {
      let trail = trails.get(id);
      if (!trail) trails.set(id, (trail = { points: [], last: ball.position.clone(), speed: 0 }));
      const moved = ball.position.distanceTo(trail.last);
      const speed = dt > 0 ? moved / dt : 0;
      trail.speed += (speed - trail.speed) * Math.min(1, dt * 10);
      // Un salto grande (teletransporte, reaparecer) corta la estela
      if (moved > 1.5) trail.points.length = 0;
      if (!ball.oculta && !ball.embocada && trail.speed > MIN_SPEED && moved > SPACING) {
        trail.points.push({ x: ball.position.x, y: ball.position.y, z: ball.position.z, age: 0 });
        if (trail.points.length > length) trail.points.shift();
      }
      if (moved > SPACING || moved > 1.5) trail.last.copy(ball.position);
    }
    for (const id of trails.keys()) if (!sample.has(id)) trails.delete(id);

    const pos = geometry.attributes.position.array;
    const col = geometry.attributes.color.array;
    const alpha = geometry.attributes.alpha.array;
    const size = geometry.attributes.size.array;
    let n = 0;
    for (const [id, trail] of trails) {
      // Un poco más clara que la bola: así se ve también sobre el césped (bola verde sobre verde)
      color.setHex(getBallColor(id)).lerp(WHITE, 0.35);
      trail.points = trail.points.filter((p) => (p.age += dt) < LIFE);
      const total = trail.points.length;
      trail.points.forEach((p, k) => {
        if (n >= CAPACITY) return;
        const fade = (1 - p.age / LIFE) ** 0.7 * (0.4 + (0.6 * (k + 1)) / total);
        pos[n * 3] = p.x;
        pos[n * 3 + 1] = p.y;
        pos[n * 3 + 2] = p.z;
        col[n * 3] = color.r;
        col[n * 3 + 1] = color.g;
        col[n * 3 + 2] = color.b;
        alpha[n] = 0.8 * fade;
        size[n] = 0.08 + 0.12 * fade; // de 8 a 20 cm (la bola mide 20)
        n++;
      });
    }
    geometry.setDrawRange(0, n);
    for (const name of ['position', 'color', 'alpha', 'size']) geometry.attributes[name].needsUpdate = true;
    points.visible = n > 0;
  }

  return {
    update,
    setQuality(name) {
      length = TRAIL_LENGTHS[name] ?? TRAIL_LENGTHS.media;
    },
    setViewportHeight(height) {
      material.uniforms.scale.value = height / 2;
    },
    get count() {
      return geometry.drawRange.count;
    },
    dispose() {
      root.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
