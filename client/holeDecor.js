// Decoración puesta a mano en un hoyo (prompt 16a): campo `decoracion` de los datos del hoyo.
//   decoracion: [{ tipo: 'torre' | 'estandarte' | 'antorcha', x, z, nivel?, y?, rot?, escala?, color? }]
// - x, z en casillas (se permiten decimales); la altura: `y` en metros, o `nivel` (× RAMP_RISE), o, sin
//   ninguno de los dos, el terreno de la isla en ese punto (las torres "salen" del suelo);
// - rot en grados (horario, como las piezas); escala (1 por defecto);
// - color (estandarte): índice de theme.decoration.banner.colors (0 rojo, 1 azul en el castillo).
// Solo se ve: no tiene física (el servidor ni lo lee) y la cámara no choca con ella. Por eso hay que
// ponerla FUERA de las casillas de juego (en las esquinas, sobre las paredes, junto al camino).
// Un InstancedMesh por tipo (torres, estandartes, palos de antorcha) y las llamas de torches.js.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE_SIZE, RAMP_RISE } from '@shared/constants.js';
import { towerGeometry, bannerGeometry } from './castleModels.js';
import { createTorches } from './torches.js';

const TORCH_STAKE = 1.1; // alto del palo de la antorcha
const DEG = Math.PI / 180;

// Palo de madera oscura con un cuenco de hierro arriba (colores de vértice, como castleModels)
function torchStakeGeometry() {
  const paint = (g, hex) => {
    const geometry = g.toNonIndexed();
    const color = new THREE.Color(hex);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.deleteAttribute('uv');
    return geometry;
  };
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.035, 0.05, TORCH_STAKE, 6).translate(0, TORCH_STAKE / 2, 0), 0x4a3220),
    paint(new THREE.CylinderGeometry(0.11, 0.06, 0.14, 8).translate(0, TORCH_STAKE + 0.05, 0), 0x3e4248),
  ]);
}

const MODELS = { torre: towerGeometry, estandarte: bannerGeometry, antorcha: torchStakeGeometry };

export function createHoleDecor(holeData, course, theme) {
  const group = new THREE.Group();
  const items = holeData.decoracion ?? [];
  const heightOf = (item, x, z) => item.y ?? (item.nivel !== undefined ? item.nivel * RAMP_RISE : course.terrain.heightAt(x, z) - 0.2);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const flames = [];

  for (const [tipo, model] of Object.entries(MODELS)) {
    const list = items.filter((item) => item.tipo === tipo);
    if (list.length === 0) continue;
    const mesh = new THREE.InstancedMesh(model(), material, list.length);
    list.forEach((item, i) => {
      const x = item.x * TILE_SIZE;
      const z = item.z * TILE_SIZE;
      const y = heightOf(item, x, z);
      const scale = item.escala ?? 1;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -(item.rot ?? 0) * DEG, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const colors = theme.decoration.banner.colors ?? [0xffffff];
      color.setHex(tipo === 'estandarte' ? colors[(item.color ?? i) % colors.length] : 0xffffff);
      mesh.setColorAt(i, color);
      if (tipo === 'antorcha') flames.push({ x, y: y + (TORCH_STAKE + 0.1) * scale, z });
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `decoracion-${tipo}`;
    group.add(mesh);
  }
  // Avisa de tipos desconocidos (una falta de ortografía en el hoyo)
  for (const item of items) if (!MODELS[item.tipo]) console.warn(`Decoración "${item.tipo}" desconocida en ${holeData.id}`);

  const torches = createTorches(flames, { glowSize: 1.6 });
  group.add(torches.object);
  return { object: group, update: (time) => torches.update(time) };
}
