// Soportes bajo el recorrido (prompt 13): en vez de un zócalo de tierra hasta el fondo ("mesetas"),
// cada pieza lleva solo un borde fino (BASE_RIM) y debajo, hasta el terreno, un soporte:
// - roca: un acantilado natural (estratos, salientes) que en los lados con pared sale un poco más
//   allá de ella, como una cornisa de hierba;
// - madera: pilares, vigas, travesaños en X y alguna escalera, como un minigolf construido.
// - muralla (prompt 15): sillería con contrafuertes y saeteras, para las partes altas del castillo.
// Se elige con soportes: 'roca' | 'madera' | 'muralla' | 'auto', en la pieza o en el hoyo (manda la
// pieza). El puente y el hueco no llevan soporte (salvo que la pieza lo pida).
// 'auto' decide según la altura y el entorno (ver styleOf).
//
// Los soportes tienen física (tags 'soporte-roca' y 'soporte-madera'): si la bola cae sobre ellos
// es que se ha salido del recorrido, y las reglas la sacan (como el terreno). Por eso NUNCA pueden
// invadir el juego:
// - empiezan BASE_RIM por debajo del suelo y no sobresalen en sus primeros 45 cm;
// - hacia una casilla vecina más baja (una caída, un aterrizaje) la roca queda metida INSET;
// - bajo la copa del hoyo, la tapa de la roca tiene un agujero (si no, la bola la tocaría al caer
//   en la copa: el fallo del prompt 11a).

import { TILE_SIZE, RAMP_RISE, BASE_RIM, WALL_THICKNESS } from '../constants.js';
import { SIDE_NAMES, SIDE_DIRS, cellKey, worldToLocalSide } from './grid.js';
import { hashString, createNoise2D, createRandom } from './random.js';
import { rockColumn, wallColumn, pillar, beam, cross, ladder } from './supportShapes.js';
import { NO_SUPPORT_PIECES, bridgeHalfWidth, bridgeOverWater } from './castlePieces.js';

const HALF = TILE_SIZE / 2;
const SINK = 0.3; // los soportes se hunden esto en el terreno
const LEDGE = WALL_THICKNESS + 0.3; // la roca sale más allá de la pared: cornisa de hierba
const INSET = 0.15; // hacia una casilla de juego más baja, la roca queda metida esto
const PILLAR_INSET = 0.1; // los pilares de madera, metidos esto desde el borde
const LOW = 0.7; // por debajo de esta altura sobre el terreno, roca (un escalón natural)
const TALL = 1.2; // zonas altas…
const BIG = 3; // …y grandes (casillas): acantilado de roca
const LADDER_HEIGHT = 1.5;

// Piezas estrechas: medio ancho de su soporte (en x local)
const NARROW = {
  pasarela: (p) => (TILE_SIZE * Math.min(Math.max(p.ancho ?? 0.5, 0.2), 1)) / 2,
  tubo: () => 0.34,
  puente: bridgeHalfWidth, // solo si se le piden soportes (por defecto no lleva)
};
// Lados (locales) de cada tipo que llevan su propia pared: ahí la roca hace cornisa
const OWN_WALLS = { rampa: [1, 3], curva: [0, 3], 'curva-peraltada': [0, 3], joroba: [1, 3], 'medio-tubo': [1, 3], 'rampa-salto': [1, 3], arco: [1, 3], tunel: [1, 3] };
const STONE = ['roca', 'muralla'];

// walls: el mapa de paredes automáticas de buildWalls ("x,z,lado" → …); flatY: altura del terreno
// llano. Devuelve { roca: [geometrías], madera: [geometrías] }
// seedId y shift (prompt 24): la semilla y los metros desplazados del hoyo (campos `semilla` y `desplazamiento`)
export function buildSupports({ holeData, grid, pieces, walls, flatY, holePosition, seedId = holeData.id, shift = { x: 0, z: 0 } }) {
  const noise = createNoise2D(hashString(seedId) ^ 0x50c1);
  const random = createRandom(hashString(seedId) ^ 0x7a11);
  const bottom = flatY - SINK;
  const topOf = (piece) => piece.level * RAMP_RISE - BASE_RIM;
  const regions = levelRegions(grid, pieces, shift);
  const style = new Map(pieces.map((p) => [p, styleOf(p, holeData, topOf(p) - flatY, regions.get(p))]));

  const roca = [];
  const madera = [];
  const muralla = [];
  const saeteras = [];
  const pillars = new Map(); // pilares compartidos entre casillas: "x,z" → { x, z, top }
  const beams = new Map();

  for (const piece of pieces) {
    const top = topOf(piece);
    if (top - bottom < 0.05 || style.get(piece) === 'ninguno') continue;
    const cx = piece.x * TILE_SIZE;
    const cz = piece.z * TILE_SIZE;

    const chosen = style.get(piece);
    if (chosen === 'roca' || chosen === 'muralla') {
      // Cada lado: ¿qué hay al otro lado? Una columna de piedra (roca o muralla) igual de alta o más
      // tapa esa cara
      const sides = {};
      const offset = {};
      for (let side = 0; side < 4; side++) {
        const name = SIDE_NAMES[side];
        const { dx, dz } = SIDE_DIRS[side];
        const neighbor = grid.get(cellKey(piece.x + dx, piece.z + dz));
        if (neighbor) {
          const covered = STONE.includes(style.get(neighbor)) && topOf(neighbor) >= top;
          sides[name] = covered ? 'oculta' : 'metida';
          offset[name] = covered ? 0 : -INSET;
        } else if (hasWall(piece, side, walls)) {
          sides[name] = 'expuesta';
          // La muralla sigue la cara de fuera de la pared (como si el muro bajara hasta el suelo)
          offset[name] = chosen === 'roca' ? LEDGE : WALL_THICKNESS;
        } else {
          sides[name] = 'expuesta'; // borde abierto (salto, pasarela…): la roca, justo debajo
          offset[name] = 0;
        }
      }
      const rect = { x0: cx - HALF - offset.O, x1: cx + HALF + offset.E, z0: cz - HALF - offset.N, z1: cz + HALF + offset.S };
      const hole = piece.tipo === 'hoyo' && holePosition ? { x: holePosition.x, z: holePosition.z } : null;
      if (chosen === 'roca') roca.push(...rockColumn({ rect, sides, top, bottom, hole, noise, shift }));
      else {
        const { solid, slits } = wallColumn({ rect, sides, top, bottom, hole });
        muralla.push(...solid);
        saeteras.push(...slits);
      }
      continue;
    }

    // Madera: la planta de la pieza (estrecha en pasarelas y tubos), girada con la pieza
    const halfX = NARROW[piece.tipo]?.(piece.params) ?? HALF;
    const along = piece.rot % 180 === 0; // con rot 0 o 180 la pieza va de S a N
    const hx = (along ? halfX : HALF) - PILLAR_INSET;
    const hz = (along ? HALF : halfX) - PILLAR_INSET;
    const corners = [
      { x: cx - hx, z: cz - hz },
      { x: cx + hx, z: cz - hz },
      { x: cx + hx, z: cz + hz },
      { x: cx - hx, z: cz + hz },
    ];
    for (const c of corners) {
      const key = `${c.x.toFixed(2)},${c.z.toFixed(2)}`;
      if (!pillars.has(key) || pillars.get(key).top < top) pillars.set(key, { ...c, top });
    }
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const key = `${a.x.toFixed(2)},${a.z.toFixed(2)},${b.x.toFixed(2)},${b.z.toFixed(2)}`;
      beams.set(key, { a, b, top });
      // Travesaños en X en los lados que dan al exterior (si hay altura para verlos)
      const side = [0, 1, 2, 3][i]; // N, E, S, O en el mundo (las esquinas van en ese orden)
      const { dx, dz } = SIDE_DIRS[side];
      const exterior = !grid.has(cellKey(piece.x + dx, piece.z + dz));
      if (exterior && top - flatY > LOW) madera.push(...cross(a, b, top - 0.15, flatY + 0.05));
      if (exterior && top - flatY >= LADDER_HEIGHT && halfX === HALF && random() < 0.2) {
        const along2 = { x: (b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z), z: (b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z) };
        madera.push(...ladder({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, along2, { x: dx, z: dz }, top, flatY));
      }
    }
  }
  for (const p of pillars.values()) madera.push(pillar(p.x, p.z, p.top, bottom));
  for (const b of beams.values()) madera.push(beam(b.a, b.b, b.top));
  return { roca, madera, muralla, saeteras };
}

// ¿Lleva pared la pieza por este lado del mundo? (automática o suya)
function hasWall(piece, side, walls) {
  if (walls.has(`${piece.x},${piece.z},${side}`)) return true;
  const own = OWN_WALLS[piece.tipo];
  return Boolean(own?.includes(worldToLocalSide(side, piece.rot)));
}

// Roca, madera o muralla para una pieza ('ninguno': el puente y el hueco, si no se pide otro).
// 'muralla' solo si se pide: 'auto' nunca la elige
function styleOf(piece, holeData, height, region) {
  const own = piece.params.soportes;
  // El puente con un arroyo debajo (prompt 18a) sí lleva soportes, como una pieza de agua
  if (own === undefined && NO_SUPPORT_PIECES.includes(piece.tipo) && !bridgeOverWater(piece)) return 'ninguno';
  if (piece.tipo === 'hueco') return 'ninguno'; // sin suelo, nunca lleva soporte
  const chosen = own ?? piece.type?.defaultSupport ?? holeData.soportes ?? 'auto'; // el lienzo de muralla, sobre muralla
  if (chosen === 'roca' || chosen === 'madera' || chosen === 'muralla') return chosen;
  if (NARROW[piece.tipo]) return 'madera';
  if (height < LOW) return 'roca';
  if (region.size >= BIG && height >= TALL) return 'roca';
  if (region.size <= 2 || region.nearGap) return 'madera';
  return region.seed % 2 === 0 ? 'roca' : 'madera';
}

// Zonas: casillas vecinas del mismo nivel (sin contar pasarelas ni tubos). Para cada pieza, su zona:
// { size, nearGap (junto a un hueco entre dos casillas, como el de un salto), seed }
function levelRegions(grid, pieces, shift = { x: 0, z: 0 }) {
  const result = new Map();
  const solid = (p) => p && !NARROW[p.tipo] && p.tipo !== 'hueco';
  for (const start of pieces) {
    if (result.has(start) || !solid(start)) continue;
    const members = [];
    const queue = [start];
    const seen = new Set([start]);
    while (queue.length) {
      const piece = queue.shift();
      members.push(piece);
      for (const { dx, dz } of SIDE_DIRS) {
        const next = grid.get(cellKey(piece.x + dx, piece.z + dz));
        if (solid(next) && next.level === start.level && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    const nearGap = members.some((p) =>
      SIDE_DIRS.some(({ dx, dz }) => !grid.has(cellKey(p.x + dx, p.z + dz)) && grid.has(cellKey(p.x + 2 * dx, p.z + 2 * dz))),
    );
    const region = {
      size: members.length,
      nearGap,
      seed: hashString(`${start.x - shift.x / TILE_SIZE},${start.z - shift.z / TILE_SIZE}`),
    };
    for (const p of members) result.set(p, region);
  }
  // Las piezas estrechas no tienen zona (siempre madera)
  for (const p of pieces) if (!result.has(p)) result.set(p, { size: 1, nearGap: true, seed: 0 });
  return result;
}
