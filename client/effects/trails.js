// Estelas (prompt 21, solo cliente): detrás de cada bola que va rápido (> 2 m/s), una ristra de puntos
// del color de su jugador que se van apagando. Todas las bolas en un solo Points (1 llamada de dibujo).
// Cuántos puntos por bola, según la calidad.
//
// Prompt 25: cada jugador elige su estela (normal, ninguna, arcoíris, estrellas, fuego, burbujas, hojas, chispas
// y dorada). Siguen siendo UN solo Points con la misma capacidad: lo que cambia es la receta de cada punto
// (cosmetics/trailStyles.js) y su forma (estrella, hoja, burbuja en el sombreador de pointsMaterial.js).

import * as THREE from 'three';
import { createPointsMaterial, createPointsGeometry } from './pointsMaterial.js';
import { pointLook, trailDraws } from '../cosmetics/trailStyles.js';

export const TRAIL_LENGTHS = { baja: 12, media: 24, alta: 32 };
const MAX_BALLS = 8;
const CAPACITY = MAX_BALLS * TRAIL_LENGTHS.alta;
const MIN_SPEED = 2; // m/s
const WHITE = new THREE.Color(0xffffff);
const LIFE = 0.5; // s que tarda en apagarse un punto
const SPACING = 0.04; // m entre puntos

// getTrailStyle(id) (prompt 25): la estela elegida por esa bola ('normal' si no se sabe)
export function createTrails(root, getBallColor, getTrailStyle = () => 'normal') {
  const geometry = createPointsGeometry(CAPACITY, { withShape: true });
  const material = createPointsMaterial();
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  root.add(points);
  const trails = new Map(); // id → { points: [{ x, y, z, age, seed }], last, speed }
  let length = TRAIL_LENGTHS.media;
  let time = 0;
  const color = new THREE.Color();
  // Lo que se reutiliza en cada punto (sin crear objetos nuevos por fotograma)
  const point = { age: 0, life: LIFE, k: 0, seed: 0, time: 0, base: { r: 0, g: 0, b: 0 } };
  const look = { r: 0, g: 0, b: 0, alpha: 0, size: 0, shape: 0, dx: 0, dy: 0, dz: 0 };

  // sample: Map id → { position, oculta, embocada } (lo que se dibuja)
  function update(sample, dt) {
    time += dt;
    for (const [id, ball] of sample) {
      let trail = trails.get(id);
      if (!trail) trails.set(id, (trail = { points: [], last: ball.position.clone(), speed: 0 }));
      const moved = ball.position.distanceTo(trail.last);
      const speed = dt > 0 ? moved / dt : 0;
      trail.speed += (speed - trail.speed) * Math.min(1, dt * 10);
      // Un salto grande (teletransporte, reaparecer) corta la estela
      if (moved > 1.5) trail.points.length = 0;
      if (!ball.oculta && !ball.embocada && trail.speed > MIN_SPEED && moved > SPACING && trailDraws(getTrailStyle(id))) {
        trail.points.push({ x: ball.position.x, y: ball.position.y, z: ball.position.z, age: 0, seed: Math.random() });
        if (trail.points.length > length) trail.points.shift();
      }
      if (moved > SPACING || moved > 1.5) trail.last.copy(ball.position);
    }
    for (const id of trails.keys()) if (!sample.has(id)) trails.delete(id);

    const pos = geometry.attributes.position.array;
    const col = geometry.attributes.color.array;
    const alpha = geometry.attributes.alpha.array;
    const size = geometry.attributes.size.array;
    const shape = geometry.attributes.shape.array;
    let n = 0;
    for (const [id, trail] of trails) {
      const style = getTrailStyle(id);
      // Un poco más clara que la bola: así se ve también sobre el césped (bola verde sobre verde)
      color.setHex(getBallColor(id)).lerp(WHITE, 0.35);
      point.base.r = color.r;
      point.base.g = color.g;
      point.base.b = color.b;
      point.time = time;
      trail.points = trail.points.filter((p) => (p.age += dt) < LIFE);
      const total = trail.points.length;
      trail.points.forEach((p, k) => {
        if (n >= CAPACITY) return;
        point.age = p.age;
        point.seed = p.seed;
        point.k = (k + 1) / total;
        pointLook(style, point, look);
        pos[n * 3] = p.x + look.dx;
        pos[n * 3 + 1] = p.y + look.dy;
        pos[n * 3 + 2] = p.z + look.dz;
        col[n * 3] = look.r;
        col[n * 3 + 1] = look.g;
        col[n * 3 + 2] = look.b;
        alpha[n] = look.alpha;
        size[n] = look.size; // en metros (la bola mide 20)
        shape[n] = look.shape;
        n++;
      });
    }
    geometry.setDrawRange(0, n);
    for (const name of ['position', 'color', 'alpha', 'size', 'shape']) geometry.attributes[name].needsUpdate = true;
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
