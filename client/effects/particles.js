// Partículas (prompt 21, solo cliente; no cambian la física): polvo o hierba al aterrizar, chispas en
// las paredes de piedra, gotas en las salpicaduras y confeti al embocar (más en un hoyo en uno).
// Un grupo fijo de partículas en un solo Points (1 llamada de dibujo). Cuántas, según la calidad.
//
//   const particles = createParticles(root)
//   particles.dust(posición, material, fuerza) / sparks(…) / droplets(…) / confetti(posición, grande)
//   particles.update(dt) / setQuality('baja' | 'media' | 'alta') / dispose()

import * as THREE from 'three';
import { createPointsMaterial, createPointsGeometry } from './pointsMaterial.js';

export const PARTICLE_LIMITS = { baja: 150, media: 400, alta: 800 };
const CAPACITY = PARTICLE_LIMITS.alta;
const SPAWN_SCALE = { baja: 0.4, media: 0.7, alta: 1 };

// Colores del polvo según el suelo
const DUST = {
  cesped: [0x5fa83a, 0x8bc34a, 0x6d8b3a],
  alfombra: [0x9c2f2f, 0xb84a3c],
  arena: [0xe8d39a, 0xd9bf7a, 0xc9a964],
  piedra: [0xa8a29a, 0x8e8880],
  madera: [0x9a7048, 0xb48a5c],
  nieve: [0xf4f8ff, 0xe1e9f5],
  hielo: [0xd8f0ff, 0xbfe3ff],
  goma: [0x444444, 0x666666],
};
const CONFETTI = [0xff4d4d, 0xffc94d, 0x4dd27a, 0x4da6ff, 0xc77dff, 0xffffff];

export function createParticles(root) {
  const geometry = createPointsGeometry(CAPACITY);
  const material = createPointsMaterial();
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  root.add(points);

  // Datos de cada partícula viva (arrays paralelos: sin crear objetos cada fotograma)
  const P = { x: [], y: [], z: [], vx: [], vy: [], vz: [], life: [], max: [], size: [], r: [], g: [], b: [], gravity: [], drag: [] };
  let count = 0;
  let limit = PARTICLE_LIMITS.media;
  let spawnScale = SPAWN_SCALE.media;
  const color = new THREE.Color();
  let seed = 1;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function spawn(p, { speed, up, life, size, colors, gravity = 9.8, drag = 1.5, spread = 1 }) {
    if (count >= limit) return;
    const i = count++;
    const angle = rand() * Math.PI * 2;
    const horizontal = speed * (0.3 + rand() * 0.7) * spread;
    P.x[i] = p.x;
    P.y[i] = p.y;
    P.z[i] = p.z;
    P.vx[i] = Math.cos(angle) * horizontal;
    P.vz[i] = Math.sin(angle) * horizontal;
    P.vy[i] = up * (0.5 + rand() * 0.5);
    P.life[i] = 0;
    P.max[i] = life * (0.7 + rand() * 0.6);
    P.size[i] = size * (0.7 + rand() * 0.6);
    color.setHex(colors[Math.floor(rand() * colors.length)]);
    P.r[i] = color.r;
    P.g[i] = color.g;
    P.b[i] = color.b;
    P.gravity[i] = gravity;
    P.drag[i] = drag;
  }
  const many = (n, fn) => {
    const total = Math.max(1, Math.round(n * spawnScale));
    for (let k = 0; k < total; k++) fn();
  };

  return {
    // Al aterrizar o chocar fuerte contra el suelo (strength: velocidad del choque, m/s)
    dust(p, materialName, strength) {
      const colors = DUST[materialName] ?? DUST.cesped;
      many(4 + strength * 2, () => spawn(p, { speed: 0.6 + strength * 0.15, up: 0.8 + strength * 0.2, life: 0.6, size: 0.05, colors, gravity: 4 }));
    },
    // Chispas en una pared de piedra
    sparks(p, strength) {
      many(5 + strength * 2, () => spawn(p, { speed: 1.5 + strength * 0.4, up: 1.2, life: 0.35, size: 0.025, colors: [0xfff1a8, 0xffc04d, 0xff8a3d], gravity: 7, drag: 0.5 }));
    },
    // Gotas de agua
    droplets(p, strength = 3) {
      many(10 + strength * 2, () => spawn(p, { speed: 0.8, up: 2 + strength * 0.3, life: 0.7, size: 0.04, colors: [0xe6f4ff, 0x9fd3ff, 0xffffff], gravity: 9.8, drag: 0.6 }));
    },
    // Confeti al embocar; más y más alto en un hoyo en uno
    confetti(p, big = false) {
      many(big ? 120 : 40, () =>
        spawn({ x: p.x, y: p.y + 0.05, z: p.z }, { speed: big ? 1.6 : 1, up: big ? 5 : 3.2, life: big ? 2.4 : 1.6, size: 0.09, colors: CONFETTI, gravity: 3.5, drag: 2.2 }),
      );
    },
    update(dt) {
      const pos = geometry.attributes.position.array;
      const col = geometry.attributes.color.array;
      const alpha = geometry.attributes.alpha.array;
      const size = geometry.attributes.size.array;
      let alive = 0;
      for (let i = 0; i < count; i++) {
        P.life[i] += dt;
        if (P.life[i] >= P.max[i]) continue;
        const k = Math.exp(-P.drag[i] * dt);
        P.vx[i] *= k;
        P.vz[i] *= k;
        P.vy[i] = P.vy[i] * k - P.gravity[i] * dt;
        P.x[i] += P.vx[i] * dt;
        P.y[i] += P.vy[i] * dt;
        P.z[i] += P.vz[i] * dt;
        // Compacta: la partícula viva pasa al hueco `alive` (los arrays no crecen)
        if (alive !== i) for (const key in P) P[key][alive] = P[key][i];
        const u = P.life[alive] / P.max[alive];
        pos[alive * 3] = P.x[alive];
        pos[alive * 3 + 1] = P.y[alive];
        pos[alive * 3 + 2] = P.z[alive];
        col[alive * 3] = P.r[alive];
        col[alive * 3 + 1] = P.g[alive];
        col[alive * 3 + 2] = P.b[alive];
        alpha[alive] = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        size[alive] = P.size[alive];
        alive++;
      }
      count = alive;
      geometry.setDrawRange(0, count);
      for (const name of ['position', 'color', 'alpha', 'size']) geometry.attributes[name].needsUpdate = true;
      points.visible = count > 0;
    },
    setQuality(name) {
      limit = PARTICLE_LIMITS[name] ?? PARTICLE_LIMITS.media;
      spawnScale = SPAWN_SCALE[name] ?? SPAWN_SCALE.media;
      count = Math.min(count, limit);
    },
    setViewportHeight(height) {
      material.uniforms.scale.value = height / 2;
    },
    get count() {
      return count;
    },
    dispose() {
      root.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
