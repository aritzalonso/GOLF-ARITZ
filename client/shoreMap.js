// Mapa de orilla del agua (prompt 14): una textura pequeña, calculada UNA vez por hoyo, que le dice
// al shader del agua cuánta profundidad hay en cada punto del mundo (vista desde arriba, x/z).
// Con ella el agua se oscurece donde es más profunda y hace espuma donde toca algo.
//
// Se calcula "dibujando" en la CPU los triángulos reales del hoyo, así coincide con lo que se ve:
// - piscinas (piezas 'agua'): se marca todo lo que NO es agua y SOBRESALE de su superficie (suelo,
//   paredes, pilares…; la roca y la base que hay debajo del agua no cuentan) y se calcula la distancia de cada punto de agua a lo más cercano → espuma junto a orillas,
//   paredes y pilares de la pasarela. Se guarda en metros (hasta POOL_RANGE);
// - océano: se dibuja el terreno de la isla con su altura y se guarda cuánto por debajo del nivel del
//   mar queda cada punto (hasta OCEAN_RANGE): costa de verdad, no la elipse aproximada de antes.
// Textura de 8 bits, un canal, con filtrado suave: el shader la lee con la posición x/z del mundo.

import * as THREE from 'three';

export const POOL_RANGE = 1.5; // m: distancia a la orilla que guarda el mapa de piscinas
export const OCEAN_RANGE = 3; // m: profundidad que guarda el mapa del océano

// Qué partes del recorrido cuentan como "tierra" junto al agua de una piscina
const LAND_TAGS = ['suelo', 'pared', 'base', 'remate', 'soporte-roca', 'soporte-madera', 'soporte-muralla', 'albardilla', 'zocalo', 'copa', 'marcador'];
const SURFACE_MARGIN = 0.01; // m: lo que sobresale menos que esto del agua no cuenta
const POOL_PAD = 0.6; // m de margen alrededor del agua (para ver las paredes que la rodean)
const POOL_PIXELS_PER_METER = 16;
const OCEAN_PIXELS_PER_METER = 8;
const MAX_SIDE = 1024;

// Recorre los triángulos de una geometría: fn(ax, ay, az, bx, by, bz, cx, cy, cz)
function forEachTriangle(geometry, fn) {
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    fn(position.getX(a), position.getY(a), position.getZ(a), position.getX(b), position.getY(b), position.getZ(b), position.getX(c), position.getY(c), position.getZ(c));
  }
}

// Rejilla que cubre un rectángulo del mundo en x/z: pixel (i, j) ↔ x = origin.x + (i + 0.5) / scale
function createGrid(minX, minZ, maxX, maxZ, pixelsPerMeter) {
  const scale = Math.min(pixelsPerMeter, MAX_SIDE / Math.max(maxX - minX, maxZ - minZ, 1));
  const width = Math.max(2, Math.ceil((maxX - minX) * scale));
  const height = Math.max(2, Math.ceil((maxZ - minZ) * scale));
  return { minX, minZ, scale, width, height, sizeX: width / scale, sizeZ: height / scale };
}

// "Dibuja" un triángulo en la rejilla: para cada pixel cuyo centro cae dentro llama a write(índice, y),
// con y interpolada entre los tres vértices
function rasterTriangle(grid, ax, ay, az, bx, by, bz, cx, cy, cz, write) {
  const { minX, minZ, scale, width, height } = grid;
  const x0 = (ax - minX) * scale, z0 = (az - minZ) * scale;
  const x1 = (bx - minX) * scale, z1 = (bz - minZ) * scale;
  const x2 = (cx - minX) * scale, z2 = (cz - minZ) * scale;
  const area = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0);
  if (Math.abs(area) < 1e-9) return; // triángulo "de canto" (una pared vista desde arriba)
  const iMin = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 0.5));
  const iMax = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2) - 0.5));
  const jMin = Math.max(0, Math.floor(Math.min(z0, z1, z2) - 0.5));
  const jMax = Math.min(height - 1, Math.ceil(Math.max(z0, z1, z2) - 0.5));
  const inverse = 1 / area;
  const eps = -1e-4;
  for (let j = jMin; j <= jMax; j++) {
    const pz = j + 0.5;
    for (let i = iMin; i <= iMax; i++) {
      const px = i + 0.5;
      const w0 = ((x1 - px) * (z2 - pz) - (x2 - px) * (z1 - pz)) * inverse;
      const w1 = ((x2 - px) * (z0 - pz) - (x0 - px) * (z2 - pz)) * inverse;
      const w2 = 1 - w0 - w1;
      if (w0 >= eps && w1 >= eps && w2 >= eps) write(j * width + i, w0 * ay + w1 * by + w2 * cy);
    }
  }
}

// Distancia (en pixeles) de cada pixel al "sólido" más cercano, con dos pasadas (chamfer 1 / √2).
// solid: Uint8Array con 1 donde hay tierra. Los pixeles de tierra valen 0
function distanceTransform(solid, width, height) {
  const FAR = 1e6;
  const dist = new Float32Array(width * height);
  for (let i = 0; i < dist.length; i++) dist[i] = solid[i] ? 0 : FAR;
  const D = Math.SQRT2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 1);
      if (y > 0) {
        d = Math.min(d, dist[i - width] + 1);
        if (x > 0) d = Math.min(d, dist[i - width - 1] + D);
        if (x < width - 1) d = Math.min(d, dist[i - width + 1] + D);
      }
      dist[i] = d;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      let d = dist[i];
      if (x < width - 1) d = Math.min(d, dist[i + 1] + 1);
      if (y < height - 1) {
        d = Math.min(d, dist[i + width] + 1);
        if (x < width - 1) d = Math.min(d, dist[i + width + 1] + D);
        if (x > 0) d = Math.min(d, dist[i + width - 1] + D);
      }
      dist[i] = d;
    }
  }
  return dist;
}

function toShoreTexture(data, grid) {
  const texture = new THREE.DataTexture(data, grid.width, grid.height, THREE.RedFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.unpackAlignment = 1; // filas de bytes sueltos (el ancho no es múltiplo de 4)
  texture.needsUpdate = true;
  return texture;
}

// Lo que necesita el shader: { texture, origin: Vector2, size: Vector2, range }
const result = (texture, grid, range) => ({
  texture,
  origin: new THREE.Vector2(grid.minX, grid.minZ),
  size: new THREE.Vector2(grid.sizeX, grid.sizeZ),
  range,
});

// Mapa de las piscinas: distancia (m) del agua a la tierra más cercana
export function createPoolShoreMap(course) {
  const water = course.parts.filter((part) => part.tag === 'agua');
  if (water.length === 0) return null;
  const box = new THREE.Box3();
  for (const part of water) box.expandByObject(new THREE.Mesh(part.geometry));
  const grid = createGrid(box.min.x - POOL_PAD, box.min.z - POOL_PAD, box.max.x + POOL_PAD, box.max.z + POOL_PAD, POOL_PIXELS_PER_METER);

  // Altura de la superficie del agua: lo que queda por debajo (soportes, base) no es orilla
  let surface = -Infinity;
  for (const part of water) forEachTriangle(part.geometry, (ax, ay, az, bx, by, bz, cx, cy, cz) => (surface = Math.max(surface, ay, by, cy)));

  const solid = new Uint8Array(grid.width * grid.height);
  const mark = (i) => (solid[i] = 1);
  for (const part of course.parts) {
    if (!LAND_TAGS.includes(part.tag)) continue;
    forEachTriangle(part.geometry, (ax, ay, az, bx, by, bz, cx, cy, cz) => {
      if (Math.max(ay, by, cy) > surface + SURFACE_MARGIN) rasterTriangle(grid, ax, ay, az, bx, by, bz, cx, cy, cz, mark);
    });
  }
  const dist = distanceTransform(solid, grid.width, grid.height);
  const data = new Uint8Array(grid.width * grid.height);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(255, Math.round(((dist[i] / grid.scale) / POOL_RANGE) * 255));
  return result(toShoreTexture(data, grid), grid, POOL_RANGE);
}

// Mapa del océano: cuánto por debajo del nivel del mar queda el terreno (0 en la costa)
export function createOceanShoreMap(course) {
  const terrain = course.parts.find((part) => part.tag === 'terreno');
  if (!terrain) return null;
  const box = new THREE.Box3().setFromObject(new THREE.Mesh(terrain.geometry));
  const grid = createGrid(box.min.x, box.min.z, box.max.x, box.max.z, OCEAN_PIXELS_PER_METER);
  const level = course.terrain.waterLevel;

  const height = new Float32Array(grid.width * grid.height).fill(NaN);
  const write = (i, y) => (height[i] = y);
  forEachTriangle(terrain.geometry, (ax, ay, az, bx, by, bz, cx, cy, cz) => rasterTriangle(grid, ax, ay, az, bx, by, bz, cx, cy, cz, write));
  const data = new Uint8Array(grid.width * grid.height);
  for (let i = 0; i < data.length; i++) {
    // Sin terreno (hueco de la malla o fuera de ella): mar profundo
    const depth = Number.isNaN(height[i]) ? OCEAN_RANGE : Math.min(OCEAN_RANGE, Math.max(0, level - height[i]));
    data[i] = Math.round((depth / OCEAN_RANGE) * 255);
  }
  return result(toShoreTexture(data, grid), grid, OCEAN_RANGE);
}
