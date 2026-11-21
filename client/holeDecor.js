// Decoración puesta a mano en un hoyo (prompt 16a): campo `decoracion` de los datos del hoyo.
//   decoracion: [{ tipo: 'torre' | 'estandarte' | 'antorcha' | 'reja' | 'cadena' | 'barril', x, z, nivel?,
//                  y?, rot?, escala?, color?, alto? (cadena) }]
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
import { towerGeometry, bannerGeometry, barrelGeometry, gateGeometry, hangingChainGeometry } from './castleModels.js';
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

// Prompt 17a (mazmorras): reja de celda, cadena que cuelga (`alto`: metros, de su `y`/`nivel` hacia
// arriba) y barril
const MODELS = { torre: towerGeometry, estandarte: bannerGeometry, antorcha: torchStakeGeometry, reja: gateGeometry, cadena: hangingChainGeometry, barril: barrelGeometry };

// Charco de luz bajo una antorcha (prompt 17a, theme.visibility.torchPools): disco naranja suave, de
// mezcla aditiva, a ras del suelo. Sin luces de verdad: no baja los FPS
const POOL_RADIUS = 2.4;
function poolTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,170,90,0.55)');
  g.addColorStop(0.45, 'rgba(255,150,70,0.22)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Haz de luz de fuera (prompt 17b, decoración 'luz': la salida de las mazmorras): un cono abierto de
// luz cálida que baja desde `alto` metros (mezcla aditiva, más intenso abajo y que se pierde arriba)
// y un charco claro en el suelo. Sin luces de verdad ni sombras: no baja los FPS
const DAYLIGHT = 0xffdb9a; // cálida: con blanco puro parecía una columna de cristal gris
function shaftTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128); // arriba (v = 1) → abajo (v = 0)
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.85, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0.2)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function createDaylight(x, y, z, height) {
  const light = new THREE.Group();
  light.name = 'decoracion-luz';
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.7, height, 24, 1, true).translate(0, height / 2, 0),
    new THREE.MeshBasicMaterial({ map: shaftTexture(), color: DAYLIGHT, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, toneMapped: false }),
  );
  cone.renderOrder = 2;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: poolTexture(), color: DAYLIGHT, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }),
  );
  pool.position.y = 0.02;
  pool.renderOrder = 1;
  light.add(cone, pool);
  light.position.set(x, y, z);
  return light;
}

export function createHoleDecor(holeData, course, theme) {
  const group = new THREE.Group();
  const items = holeData.decoracion ?? [];
  const heightOf = (item, x, z) => item.y ?? (item.nivel !== undefined ? item.nivel * RAMP_RISE : course.terrain.heightAt(x, z) - 0.2);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const flames = [];
  const pools = []; // bases de las antorchas (charcos de luz)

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
      if (tipo === 'cadena') dummy.scale.y = item.alto ?? 3; // la cadena mide 1 m: se estira
      if (tipo === 'antorcha') pools.push({ x, y, z });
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
  // Prompt 17b: haces de luz de fuera ('luz'), sueltos (habrá uno o dos por hoyo)
  for (const item of items.filter((i) => i.tipo === 'luz')) {
    const x = item.x * TILE_SIZE;
    const z = item.z * TILE_SIZE;
    group.add(createDaylight(x, heightOf(item, x, z), z, item.alto ?? 9));
  }
  // Avisa de tipos desconocidos (una falta de ortografía en el hoyo)
  for (const item of items) if (!MODELS[item.tipo] && item.tipo !== 'luz') console.warn(`Decoración "${item.tipo}" desconocida en ${holeData.id}`);

  const torches = createTorches(flames, { glowSize: 1.6 });
  group.add(torches.object);

  // Charcos de luz (un solo InstancedMesh): solo en los temas oscuros
  const poolStrength = theme.visibility?.torchPools ?? 0;
  if (poolStrength > 0 && pools.length > 0) {
    const poolMaterial = new THREE.MeshBasicMaterial({
      map: poolTexture(),
      transparent: true,
      opacity: poolStrength,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true, // por delante del suelo, para que no parpadee
      polygonOffsetFactor: -3,
    });
    const disc = new THREE.PlaneGeometry(POOL_RADIUS * 2, POOL_RADIUS * 2).rotateX(-Math.PI / 2);
    const poolMesh = new THREE.InstancedMesh(disc, poolMaterial, pools.length);
    pools.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 0.02, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);
    });
    poolMesh.renderOrder = 1;
    poolMesh.name = 'decoracion-charcos-de-luz';
    group.add(poolMesh);
  }
  return { object: group, update: (time) => torches.update(time) };
}
