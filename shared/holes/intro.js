// Presentación de un hoyo (el vuelo de cámara del principio): por dónde pasa y cuánto dura.
// La usan el servidor (game.js, para saber cuándo empieza el hoyo) y el cliente (introCamera.js,
// para mover la cámara), así los dos están de acuerdo.
//
// Un hoyo puede llevar camara: [{ x, z, nivel }, …], casillas desde la bandera hasta la salida
// por el camino principal. Si no, el vuelo va en línea recta de la bandera a la salida.

import { TILE_SIZE, RAMP_RISE } from '../constants.js';

const BASE_MS = 3000; // un hoyo corto
const MAX_MS = 7000; // un hoyo muy largo
const SPEED = 12; // m/s: el vuelo recorre el camino a esta velocidad (además de los 3 s)

const toWorld = (p) => ({ x: p.x * TILE_SIZE, y: (p.nivel ?? 0) * RAMP_RISE, z: p.z * TILE_SIZE });

// Puntos del vuelo en el mundo, de la bandera a la salida
export function introPoints(holeData) {
  if (holeData.camara?.length >= 2) return holeData.camara.map(toWorld);
  const find = (tipo) => holeData.piezas.find((p) => p.tipo === tipo);
  const hole = find('hoyo');
  const tee = find('salida');
  if (!hole || !tee) return [];
  return [toWorld(hole), toWorld(tee)];
}

export function introDurationMs(holeData) {
  const points = introPoints(holeData);
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  // Los hoyos de siempre (cortos) se quedan en 3 s
  return Math.round(Math.min(MAX_MS, Math.max(BASE_MS, BASE_MS + ((length - 16) / SPEED) * 1000)));
}
