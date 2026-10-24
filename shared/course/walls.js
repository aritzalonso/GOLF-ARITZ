// Paredes automáticas.
//
// Regla: un borde lleva pared si la pieza conecta por ese lado y NO hay vecino que conecte
// de vuelta a la misma altura absoluta. La pared va por fuera del borde (su cara interior
// coincide con él), así la zona jugable de cada pieza mide exactamente TILE_SIZE.
// Debajo de cada pared va un faldón (tag "base") hasta el fondo del zócalo, y encima un remate
// redondeado (tag "remate", solo visual: la física sigue usando la caja de la pared).

import { TILE_SIZE, RAMP_RISE, WALL_HEIGHT, WALL_THICKNESS } from '../constants.js';
import { block, cylinderBetween, sphereAt } from './geometry.js';
import { SIDE_NAMES, SIDE_DIRS, oppositeSide, pieceSide, cellKey, describePiece } from './grid.js';

const HALF = TILE_SIZE / 2;
export const CAP_RADIUS = WALL_THICKNESS / 2;

export function buildWalls(grid, pieces, bottomY, warn) {
  const walls = findWalls(grid, pieces, warn);
  const pared = [];
  const base = [];
  const remate = [];

  const addWallBlock = (footprint, y) => {
    pared.push(block({ ...footprint, bottom: y, top: y + WALL_HEIGHT, withBottom: false }));
    base.push(block({ ...footprint, bottom: bottomY, top: y, withTop: false }));
  };

  for (const wall of walls.values()) {
    const footprint = wallFootprint(wall);
    addWallBlock(footprint, wall.y);
    remate.push(capAlong(footprint, wall.y + WALL_HEIGHT));
  }
  for (const post of findPosts(grid, walls).values()) {
    addWallBlock(post.footprint, post.y);
    const { x0, x1, z0, z1 } = post.footprint;
    remate.push(sphereAt({ x: (x0 + x1) / 2, y: post.y + WALL_HEIGHT, z: (z0 + z1) / 2 }, CAP_RADIUS));
  }

  return { pared, base, remate };
}

// Remate redondeado: un cilindro a lo largo del centro de la parte de arriba de la pared
function capAlong({ x0, x1, z0, z1 }, y) {
  const alongX = x1 - x0 > z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  return alongX
    ? cylinderBetween({ x: x0, y, z: cz }, { x: x1, y, z: cz }, CAP_RADIUS)
    : cylinderBetween({ x: cx, y, z: z0 }, { x: cx, y, z: z1 }, CAP_RADIUS);
}

// Decide qué bordes llevan pared. Devuelve un Map "x,z,lado" → { piece, side, y }
function findWalls(grid, pieces, warn) {
  const walls = new Map();
  for (const piece of pieces) {
    for (let side = 0; side < 4; side++) {
      const edge = pieceSide(piece, side);
      if (!edge) continue; // este lado no conecta: la pieza ya trae su propia pared

      const { dx, dz } = SIDE_DIRS[side];
      const neighbor = grid.get(cellKey(piece.x + dx, piece.z + dz));
      if (neighbor) {
        const back = pieceSide(neighbor, oppositeSide(side));
        if (back && neighbor.level + back.height === piece.level + edge.height) continue; // conectan
        warn(
          `${describePiece(piece)} no encaja por su lado ${SIDE_NAMES[side]} con ` +
            `${describePiece(neighbor)}: se pone pared`,
        );
      }

      walls.set(wallKey(piece.x, piece.z, side), {
        piece,
        side,
        y: (piece.level + edge.height) * RAMP_RISE,
      });
    }
  }
  return walls;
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
      if (!existing || existing.y < y) posts.set(key, { footprint, y });
    }
  }
  return posts;
}
