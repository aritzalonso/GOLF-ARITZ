// Paredes automáticas.
//
// Regla: un borde lleva pared si la pieza conecta por ese lado y NO hay vecino que conecte
// de vuelta a la misma altura absoluta. La pared va por fuera del borde (su cara interior
// coincide con él), así la zona jugable de cada pieza mide exactamente TILE_SIZE.
// Debajo de cada pared va un faldón fino (tag "base", BASE_RIM; más abajo, los soportes), y encima un remate
// redondeado (tag "remate", solo visual: la física sigue usando la caja de la pared).
// Cada pared lleva el material de paredes de su pieza (piece.wallMaterial).
//
// Lados abiertos (piece.open, por ejemplo el final de una rampa de salto): no llevan pared, solo
// un faldón visual pegado por dentro al borde para que el zócalo no se vea hueco.
// Lados de caída (borde { drop: true }, pieza 'caida'): conectan con un vecino MÁS BAJO, sin pared
// y sin aviso, por los dos lados; el de arriba lleva el mismo faldón que un lado abierto.

import { TILE_SIZE, RAMP_RISE, WALL_HEIGHT, WALL_THICKNESS, WATER_DROP, BASE_RIM } from '../constants.js';
import { block } from './geometry.js';
import { SIDE_NAMES, SIDE_DIRS, oppositeSide, pieceSide, cellKey, describePiece } from './grid.js';
import { wallCap, postCap, skirtTag } from './wallStyles.js';

export { CAP_RADIUS } from './wallStyles.js';

const HALF = TILE_SIZE / 2;

// Devuelve { pared: [{ material, style, geometry }], base, caps: { tag: [geometrías] }, walls }.
// En caps van también los faldones de las paredes de piedra (tag 'zocalo')
// caps: lo de encima de las paredes según su estilo (remate de madera o albardilla y almenas)
export function buildWalls(grid, pieces, warn) {
  const { walls, openEdges, dangerEdges } = findWalls(grid, pieces, warn);
  const pared = [];
  const base = [];
  const caps = {};
  const addCap = ({ tag, geometries }) => (caps[tag] ??= []).push(...geometries);

  const addWallBlock = (footprint, y, material, style) => {
    pared.push({ material, style, geometry: block({ ...footprint, bottom: y, top: y + WALL_HEIGHT, withBottom: false }) });
    const skirt = block({ ...footprint, bottom: y - BASE_RIM, top: y, withTop: false });
    if (skirtTag(style) === 'base') base.push(skirt);
    else addCap({ tag: 'zocalo', geometries: [skirt] });
  };

  for (const wall of walls.values()) {
    const footprint = wallFootprint(wall);
    addWallBlock(footprint, wall.y, wall.piece.wallMaterial, wall.piece.wallStyle);
    addCap(wallCap(capLine(footprint, wall.y + WALL_HEIGHT), wall.piece.wallStyle));
  }
  for (const post of findPosts(grid, walls).values()) {
    addWallBlock(post.footprint, post.y, post.material, post.style);
    const { x0, x1, z0, z1 } = post.footprint;
    addCap(postCap({ x: (x0 + x1) / 2, y: post.y + WALL_HEIGHT, z: (z0 + z1) / 2 }, post.style));
  }
  // Lado abierto: faldón fino por DENTRO del borde, que acaba un pelo por debajo del suelo
  for (const edge of openEdges) {
    const footprint = insideStrip(edge);
    base.push(block({ ...footprint, bottom: edge.y - BASE_RIM, top: edge.y - 0.002, withTop: false }));
  }

  // Prompt 17a: franjas de borde peligroso (tag 'borde', solo se ven) a ras del suelo, por dentro del
  // borde: en los lados abiertos y de caída, y donde la casilla linda con un hueco. La rampa de salto
  // no: su labio está más alto que el borde y ya lleva sus franjas de aviso
  const borde = [];
  for (const edge of [...openEdges, ...dangerEdges]) {
    if (edge.piece.tipo === 'rampa-salto') continue;
    borde.push(block({ ...insideStrip(edge, EDGE_WIDTH), bottom: edge.y, top: edge.y + EDGE_LIFT, withBottom: false }));
  }

  return { pared, base, caps, walls, borde };
}

const EDGE_WIDTH = 0.07; // ancho de la franja de borde peligroso
const EDGE_LIFT = 0.004; // un pelo por encima del suelo

// Bordes del agua: donde una pieza de agua linda con un suelo normal, el agua queda WATER_DROP más
// baja y se vería un hueco. Ponemos una franja vertical (tag "base", solo visual) por dentro del
// borde, desde el suelo de al lado hasta el agua.
// Casillas con agua a ras (WATER_DROP): las de agua y los puentes con un arroyo debajo (prompt 18a)
const isWater = (piece) => piece.tipo === 'agua' || (piece.tipo === 'puente' && piece.params?.fondo === 'agua');

export function buildWaterRims(grid, pieces) {
  const rims = [];
  for (const piece of pieces) {
    if (!isWater(piece)) continue;
    for (let side = 0; side < 4; side++) {
      const { dx, dz } = SIDE_DIRS[side];
      const neighbor = grid.get(cellKey(piece.x + dx, piece.z + dz));
      if (!neighbor || isWater(neighbor)) continue;
      const back = pieceSide(neighbor, oppositeSide(side));
      if (!back || neighbor.level + back.height !== piece.level) continue; // no conectan a ras
      const y = piece.level * RAMP_RISE;
      rims.push(block({ ...insideStrip({ piece, side }), bottom: y - WATER_DROP - 0.01, top: y - 0.001, withTop: false }));
    }
  }
  return rims;
}

// Línea del centro de la parte de arriba de una pared recta (de un extremo al otro)
function capLine({ x0, x1, z0, z1 }, y) {
  const alongX = x1 - x0 > z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  return alongX
    ? [{ x: x0, y, z: cz }, { x: x1, y, z: cz }]
    : [{ x: cx, y, z: z0 }, { x: cx, y, z: z1 }];
}

// Decide qué bordes llevan pared. Devuelve:
// - walls: Map "x,z,lado" → { piece, side, y }
// - openEdges: [{ piece, side, y }] bordes sin vecino que la pieza pide dejar abiertos
// - dangerEdges: [{ piece, side, y }] bordes de un suelo que linda con un hueco (prompt 17a)
function findWalls(grid, pieces, warn) {
  const walls = new Map();
  const openEdges = [];
  const dangerEdges = [];
  for (const piece of pieces) {
    for (let side = 0; side < 4; side++) {
      const edge = pieceSide(piece, side);
      if (!edge) continue; // este lado no conecta: la pieza ya trae su propia pared

      const { dx, dz } = SIDE_DIRS[side];
      const neighbor = grid.get(cellKey(piece.x + dx, piece.z + dz));
      const y = (piece.level + edge.height) * RAMP_RISE;
      if (neighbor) {
        const back = pieceSide(neighbor, oppositeSide(side));
        const here = piece.level + edge.height;
        const there = back ? neighbor.level + back.height : null;
        if (back && there === here) {
          // Conectan. Si la de al lado es un hueco (sin suelo), este borde es peligroso
          if (neighbor.tipo === 'hueco' && piece.tipo !== 'hueco') dangerEdges.push({ piece, side, y });
          continue;
        }
        // Caída: esta pieza baja a la de al lado (faldón), o la de al lado baja a esta (nada)
        if (back && edge.drop && there < here) {
          openEdges.push({ piece, side, y });
          continue;
        }
        if (back && back.drop && there > here) continue;
      }
      if (piece.open.has(SIDE_NAMES[side])) {
        openEdges.push({ piece, side, y });
        continue;
      }
      if (edge.drop) {
        warn(`${describePiece(piece)}: su lado de caída ${SIDE_NAMES[side]} no tiene debajo una pieza más baja; se deja abierto`);
        openEdges.push({ piece, side, y });
        continue;
      }
      // Junto a un lienzo de muralla (wallBlock), o en un lado marcado con `pared` (prompt 16b: en
      // esta pieza o en la vecina), la pared es a propósito: sin aviso
      const intended =
        neighbor?.type?.wallBlock ||
        piece.params.pared?.includes(SIDE_NAMES[side]) ||
        neighbor?.params.pared?.includes(SIDE_NAMES[oppositeSide(side)]);
      if (neighbor && !intended) {
        warn(
          `${describePiece(piece)} no encaja por su lado ${SIDE_NAMES[side]} con ` +
            `${describePiece(neighbor)}: se pone pared`,
        );
      }

      walls.set(wallKey(piece.x, piece.z, side), { piece, side, y });
    }
  }
  return { walls, openEdges, dangerEdges };
}

function wallKey(x, z, side) {
  return `${x},${z},${side}`;
}

// Bordes de una casilla en coordenadas del mundo
function cellEdges(x, z) {
  const cx = x * TILE_SIZE;
  const cz = z * TILE_SIZE;
  return { minX: cx - HALF, maxX: cx + HALF, minZ: cz - HALF, maxZ: cz + HALF };
}

// Franja de grosor WALL_THICKNESS pegada por fuera al borde de la casilla
function wallFootprint({ piece, side }) {
  const e = cellEdges(piece.x, piece.z);
  const t = WALL_THICKNESS;
  switch (SIDE_NAMES[side]) {
    case 'N':
      return { x0: e.minX, x1: e.maxX, z0: e.minZ - t, z1: e.minZ };
    case 'S':
      return { x0: e.minX, x1: e.maxX, z0: e.maxZ, z1: e.maxZ + t };
    case 'E':
      return { x0: e.maxX, x1: e.maxX + t, z0: e.minZ, z1: e.maxZ };
    default: // 'O'
      return { x0: e.minX - t, x1: e.minX, z0: e.minZ, z1: e.maxZ };
  }
}

// Franja fina pegada por DENTRO al borde de la casilla (para el faldón de un lado abierto), de
// grosor t
function insideStrip({ piece, side }, t = 0.02) {
  const e = cellEdges(piece.x, piece.z);
  switch (SIDE_NAMES[side]) {
    case 'N':
      return { x0: e.minX, x1: e.maxX, z0: e.minZ, z1: e.minZ + t };
    case 'S':
      return { x0: e.minX, x1: e.maxX, z0: e.maxZ - t, z1: e.maxZ };
    case 'E':
      return { x0: e.maxX - t, x1: e.maxX, z0: e.minZ, z1: e.maxZ };
    default: // 'O'
      return { x0: e.minX, x1: e.minX + t, z0: e.minZ, z1: e.maxZ };
  }
}

// ¿Hay ya una pared por el lado "side" de la casilla (x, z)?
// Cuenta tanto una pared automática como un lado cerrado de la propia pieza (rampa, curva).
function hasWall(grid, walls, x, z, side) {
  if (walls.has(wallKey(x, z, side))) return true;
  const piece = grid.get(cellKey(x, z));
  return Boolean(piece) && pieceSide(piece, side) === null;
}

// Postes para las esquinas exteriores.
//
// En cada extremo de una pared miramos el cuadradito de WALL_THICKNESS × WALL_THICKNESS
// que queda justo después de la esquina, por fuera. Se pone un poste ahí si:
// - no lo cubre ya la pared de la casilla de al lado que sigue en línea recta, y
// - no cae dentro de una casilla ocupada (invadiría la zona de juego de otra pieza).
// En las esquinas interiores las paredes ya se solapan solas y no hace falta poste.
function findPosts(grid, walls) {
  const posts = new Map();
  const t = WALL_THICKNESS;

  for (const { piece, side, y } of walls.values()) {
    const material = piece.wallMaterial;
    const style = piece.wallStyle;
    const out = SIDE_DIRS[side];
    // Los dos extremos de la pared están en las direcciones perpendiculares al lado
    for (const along of [(side + 1) % 4, (side + 3) % 4]) {
      const dir = SIDE_DIRS[along];
      if (grid.has(cellKey(piece.x + out.dx + dir.dx, piece.z + out.dz + dir.dz))) continue;
      if (hasWall(grid, walls, piece.x + dir.dx, piece.z + dir.dz, side)) continue;

      // Esquina de la casilla en ese extremo, y el cuadradito que sale de ella hacia fuera
      const cornerX = piece.x * TILE_SIZE + HALF * (out.dx + dir.dx);
      const cornerZ = piece.z * TILE_SIZE + HALF * (out.dz + dir.dz);
      const farX = cornerX + t * (out.dx + dir.dx);
      const farZ = cornerZ + t * (out.dz + dir.dz);
      const footprint = {
        x0: Math.min(cornerX, farX),
        x1: Math.max(cornerX, farX),
        z0: Math.min(cornerZ, farZ),
        z1: Math.max(cornerZ, farZ),
      };

      // Dos paredes que forman la misma esquina piden el mismo poste: solo se pone uno
      const key = `${footprint.x0.toFixed(3)},${footprint.z0.toFixed(3)}`;
      const existing = posts.get(key);
      if (!existing || existing.y < y) posts.set(key, { footprint, y, material, style });
    }
  }
  return posts;
}
