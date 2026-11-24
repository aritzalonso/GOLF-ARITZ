// Terreno: una isla low-poly alrededor del recorrido, generada de forma determinista con una
// semilla que sale del id del hoyo (siempre igual en el cliente y en el servidor).
//
// - Junto al recorrido es llano y queda algo por debajo de su suelo (el zócalo se entierra).
// - Al alejarse aparecen colinas suaves.
// - En los bordes baja hasta el agua: una costa con forma de elipse deformada con ruido.
//
// La misma malla (pocos triángulos) sirve para dibujar y como colisionador: si la bola la toca,
// las reglas la sacan de límites.

import * as THREE from 'three';
import { TILE_SIZE, RAMP_RISE, WALL_THICKNESS, CUP_DEPTH } from '../constants.js';
import { hashString, createNoise2D, fractalNoise, smoothstep } from './random.js';

const CELL = 1.6; // tamaño mínimo de las casillas de la malla del terreno (m)
const MAX_CELLS = 1500; // en islas grandes las casillas crecen: como mucho ~3.000 triángulos
const FLAT_DISTANCE = 3; // hasta esta distancia al recorrido, el terreno es llano
const HILLS_FULL_DISTANCE = 12; // a partir de aquí las colinas tienen toda su altura
const HILL_HEIGHT = 2.6;
// El terreno llano queda esto por debajo del suelo más bajo. TIENE que quedar por debajo del fondo
// de las copas (con margen, más que el rayo de suelo de la bola, 5 cm): con 0,3 m, en un hoyo del
// nivel más bajo el fondo de la copa y el terreno estaban en el mismo plano, el rayo veía el
// terreno justo antes de que la bola tocara el sensor, y las reglas la sacaban "fuera" (prompt 11a)
export const BELOW_COURSE = CUP_DEPTH + 0.1;
const ISLAND_MARGIN = 10; // la costa queda a unos 10 m del recorrido
const WATER_BELOW = 0.6; // el agua está esto por debajo del terreno llano
const SEA_FLOOR_BELOW = 2.5; // fondo del mar, por debajo del agua
const GRID_EXTENT = 1.45; // la malla llega hasta 1.45 veces el tamaño de la isla
const JITTER = 0.3; // desorden de los vértices (fracción de casilla), para que no parezca una rejilla

// Altura del terreno llano junto al recorrido (la usan también los soportes)
export const terrainFlatY = (minLevel) => minLevel * RAMP_RISE - BELOW_COURSE;

// pieces: [{ x, z }] casillas ocupadas; minLevel: nivel más bajo del hoyo; hills (prompt 18a): cuánto
// más altas son las colinas (campo `terreno.colinas` del hoyo, 1 por defecto)
// shift (prompt 24): metros que se ha desplazado el hoyo (campo `desplazamiento`); el ruido se calcula en el
// sitio original, así un hoyo movido tiene EXACTAMENTE la misma isla
export function buildTerrain({ holeId, pieces, minLevel, hills: hillScale = 1, shift = { x: 0, z: 0 } }) {
  const seed = hashString(holeId);
  const hillNoise = createNoise2D(seed);
  const coastNoise = createNoise2D(seed ^ 0x9e3779b9);
  const jitterNoise = createNoise2D(seed ^ 0x85ebca6b);

  // Rectángulos de las casillas ocupadas (con el grosor de las paredes)
  const half = TILE_SIZE / 2 + WALL_THICKNESS;
  const cells = pieces.map((p) => ({ x: p.x * TILE_SIZE, z: p.z * TILE_SIZE }));
  const minX = Math.min(...cells.map((c) => c.x)) - half;
  const maxX = Math.max(...cells.map((c) => c.x)) + half;
  const minZ = Math.min(...cells.map((c) => c.z)) - half;
  const maxZ = Math.max(...cells.map((c) => c.z)) + half;

  const center = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
  const radii = { x: (maxX - minX) / 2 + ISLAND_MARGIN, z: (maxZ - minZ) / 2 + ISLAND_MARGIN };
  const flatY = terrainFlatY(minLevel);
  const waterLevel = flatY - WATER_BELOW;

  // Distancia horizontal desde (x, z) hasta la casilla ocupada más cercana (0 si está encima)
  function distanceToCourse(x, z) {
    let best = Infinity;
    for (const c of cells) {
      const dx = Math.max(Math.abs(x - c.x) - half, 0);
      const dz = Math.max(Math.abs(z - c.z) - half, 0);
      best = Math.min(best, dx * dx + dz * dz);
    }
    return Math.sqrt(best);
  }

  // 0 en el centro de la isla, ~1 en la costa (elipse deformada con ruido)
  function coastFactor(x, z) {
    const ex = (x - center.x) / radii.x;
    const ez = (z - center.z) / radii.z;
    return Math.hypot(ex, ez) + (coastNoise((x - shift.x) * 0.07, (z - shift.z) * 0.07) - 0.5) * 0.3;
  }

  function heightAt(x, z) {
    const hills = fractalNoise(hillNoise, (x - shift.x) * 0.09, (z - shift.z) * 0.09) ** 1.6 * HILL_HEIGHT * hillScale;
    let height = flatY + hills * smoothstep(FLAT_DISTANCE, HILLS_FULL_DISTANCE, distanceToCourse(x, z));
    // Hacia la costa baja hasta el fondo del mar
    const toSea = smoothstep(0.74, 1.15, coastFactor(x, z));
    height += (waterLevel - SEA_FLOOR_BELOW - height) * toSea;
    return height;
  }

  // Malla: cuadrícula con los vértices algo desordenados (aspecto low-poly)
  const sizeX = radii.x * GRID_EXTENT;
  const sizeZ = radii.z * GRID_EXTENT;
  const cell = Math.max(CELL, Math.sqrt((4 * sizeX * sizeZ) / MAX_CELLS));
  const columns = Math.ceil((2 * sizeX) / cell);
  const rows = Math.ceil((2 * sizeZ) / cell);
  const positions = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      let x = center.x - sizeX + (column * 2 * sizeX) / columns;
      let z = center.z - sizeZ + (row * 2 * sizeZ) / rows;
      // Los bordes de la malla no se mueven, para que quede rectangular
      if (row > 0 && row < rows && column > 0 && column < columns) {
        x += (jitterNoise(column * 0.71, row * 0.71) - 0.5) * 2 * JITTER * cell;
        z += (jitterNoise(column * 0.71 + 37, row * 0.71 + 11) - 0.5) * 2 * JITTER * cell;
      }
      positions.push(x, heightAt(x, z), z);
    }
  }
  const indices = [];
  const vertex = (column, row) => row * (columns + 1) + column;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = vertex(column, row);
      const b = vertex(column + 1, row);
      const c = vertex(column, row + 1);
      const d = vertex(column + 1, row + 1);
      // Dos triángulos por casilla, con la cara hacia arriba; la diagonal se alterna
      if ((row + column) % 2 === 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, c, d, a, d, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, heightAt, distanceToCourse, waterLevel, flatY, center, radii, seed };
}
