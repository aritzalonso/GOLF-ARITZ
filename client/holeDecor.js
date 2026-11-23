// Decoración puesta a mano en un hoyo (prompt 16a): campo `decoracion` de los datos del hoyo.
//   decoracion: [{ tipo: 'torre' | 'estandarte' | 'antorcha' | 'reja' | 'cadena' | 'barril', x, z, nivel?,
//                  y?, rot?, escala?, color?, alto? (cadena) }]
//   Prompt 17b: 'luz' (haz de luz de fuera). Prompt 18a (Valle de los Molinos): 'molino' (molino de
//   fondo, con las aspas girando), 'oveja', 'vaca', 'valla' (`largo` m de valla a lo largo de su rot,
//   en tramos de 2 m), 'campo' (parcela de trigo de `ancho` x `largo` m) y 'camino' (camino de tierra
//   de `ancho` m que pasa por `puntos: [{ x, z }]`, en casillas, pegado al terreno). Prompt 18b:
//   'granero' (paredes bajas de tablones, pilares y cerchas sin tejado alrededor de las casillas de
//   x0…x1 × z0…z1, con `margen` m de holgura y a la altura de su `nivel`). Además, las casillas
//   'trigal' y los lados de los 'sendero' se llenan solos de matas de trigo (fieldAt).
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
import { sheepGeometry, cowGeometry, fenceGeometry, windmillGeometry, windmillSailsGeometry, wheatGeometry, wheatLowGeometry, barnGeometry, WINDMILL_HUB } from './ruralModels.js';
import { fieldAt, FIELD_PIECES_TYPES } from '@shared/course/fieldPieces.js';
import { mossyRockGeometry, fernGeometry, lilyPadGeometry, fallenLogGeometry } from './natureModels.js'; // prompt 22a
import { createWaterfall } from './waterfall.js';
import { tentGeometry, stallGeometry, buntingGeometry, shieldGeometry, plantedLanceGeometry, bleachersGeometry } from './torneoModels.js'; // prompt 23a
import { createCrowd } from './crowd.js';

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
// Prompt 22a (Las Cascadas): roca musgosa, helecho, nenúfar (pequeño, sobre el agua) y tronco caído
const MODELS = {
  torre: towerGeometry,
  estandarte: bannerGeometry,
  antorcha: torchStakeGeometry,
  reja: gateGeometry,
  cadena: hangingChainGeometry,
  barril: barrelGeometry,
  molino: windmillGeometry,
  oveja: sheepGeometry,
  vaca: cowGeometry,
  roca: mossyRockGeometry,
  helecho: fernGeometry,
  nenufar: lilyPadGeometry,
  tronco: fallenLogGeometry,
  // Prompt 23a (El Torneo): tienda, puesto, escudo, lanza clavada y gradas (con público: ver createCrowd)
  tienda: tentGeometry,
  puesto: stallGeometry,
  escudo: shieldGeometry,
  lanza: plantedLanceGeometry,
  gradas: bleachersGeometry,
};
// Los que toman su color de la paleta de estandartes del tema (lona de la tienda, toldo, escudo, banderín de la lanza)
const PALETTE_TYPES = ['estandarte', 'tienda', 'puesto', 'escudo', 'lanza'];
// Tipos que no son un modelo suelto (se construyen aparte, más abajo). 'cascada' (prompt 22a): agua que
// cae de `alto` m con `ancho` m, desde x, z, nivel (arriba), mirando hacia su rot (0 = al norte)
const SPECIAL = ['luz', 'valla', 'campo', 'camino', 'granero', 'cascada', 'banderin'];
const COW_COLORS = [0xffffff, 0x9a6440, 0x4a403a];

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

// Camino de tierra (prompt 18a): cinta de `ancho` m por los puntos (casillas), muestreada cada 0,5 m
// y pegada al terreno de la isla (que junto al recorrido es llano). Sin física
const DIRT = 0xa98256;
function createDirtPath(item, heightOf) {
  const points = (item.puntos ?? []).map((p) => new THREE.Vector3(p.x * TILE_SIZE, 0, p.z * TILE_SIZE));
  const half = (item.ancho ?? 1) / 2;
  const positions = [];
  const colors = [];
  const base = new THREE.Color(DIRT);
  const tint = new THREE.Color();
  if (points.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const steps = Math.max(2, Math.round(curve.getLength() / 0.5));
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps);
      const t = curve.getTangentAt(i / steps);
      const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
      for (const s of [-1, 1]) {
        const x = p.x + side.x * half * s;
        const z = p.z + side.z * half * s;
        positions.push(x, heightOf({}, x, z) + 0.24, z); // sin y ni nivel, heightOf da el terreno menos 0,2: +4 cm
        tint.copy(base).multiplyScalar(0.9 + 0.2 * Math.abs(Math.sin(i * 1.7 + s)));
        colors.push(tint.r, tint.g, tint.b);
      }
    }
  }
  const index = [];
  for (let i = 0; i + 3 < positions.length / 3; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.receiveShadow = true;
  mesh.name = 'decoracion-camino';
  return mesh;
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
      if (PALETTE_TYPES.includes(tipo)) color.setHex(colors[(item.color ?? i) % colors.length]);
      else if (tipo === 'vaca') color.setHex(COW_COLORS[(item.color ?? i) % COW_COLORS.length]); // 18a: blanca, marrón o negra
      else color.setHex(0xffffff);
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
  // Prompt 18a: aspas de los molinos de fondo (un InstancedMesh; giran en update)
  const windmills = items.filter((i) => i.tipo === 'molino').map((item) => {
    const x = item.x * TILE_SIZE;
    const z = item.z * TILE_SIZE;
    return { x, y: heightOf(item, x, z), z, rot: -(item.rot ?? 0) * DEG, scale: item.escala ?? 1, speed: 0.12 + (Math.abs(item.x * 7 + item.z * 3) % 5) * 0.02 };
  });
  let sails = null;
  if (windmills.length) {
    sails = new THREE.InstancedMesh(windmillSailsGeometry(), material, windmills.length);
    sails.castShadow = true;
    sails.name = 'decoracion-aspas';
    group.add(sails);
  }
  const hub = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  const Y = new THREE.Vector3(0, 1, 0);
  const placeSails = (time) => {
    windmills.forEach((m, i) => {
      hub.copy(WINDMILL_HUB).multiplyScalar(m.scale).applyAxisAngle(Y, m.rot);
      dummy.position.set(m.x + hub.x, m.y + hub.y, m.z + hub.z);
      turn.setFromAxisAngle(Y, m.rot);
      spin.setFromAxisAngle(Z, -time * m.speed * 2 * Math.PI);
      dummy.quaternion.copy(turn).multiply(spin);
      dummy.scale.setScalar(m.scale);
      dummy.updateMatrix();
      sails.setMatrixAt(i, dummy.matrix);
    });
    sails.instanceMatrix.needsUpdate = true;
  };
  if (sails) placeSails(0);

  // Vallas: tramos de 2 m a lo largo de su rot (cada uno sobre el terreno de su sitio)
  const fences = [];
  for (const item of items.filter((i) => i.tipo === 'valla')) {
    const n = Math.max(1, Math.round((item.largo ?? 2) / 2));
    const angle = -(item.rot ?? 0) * DEG; // rot 0: la valla va de oeste a este
    for (let k = 0; k < n; k++) {
      const offset = (k - (n - 1) / 2) * 2;
      const x = item.x * TILE_SIZE + Math.cos(angle) * offset;
      const z = item.z * TILE_SIZE - Math.sin(angle) * offset;
      fences.push({ x, y: heightOf(item, x, z), z, angle });
    }
  }
  if (fences.length) {
    const mesh = new THREE.InstancedMesh(fenceGeometry(), material, fences.length);
    fences.forEach((f, i) => {
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.setHex(0xffffff));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'decoracion-valla';
    group.add(mesh);
  }

  // Campos de trigo: matas en hileras (con un poco de desorden), cada una sobre el terreno
  const wheat = [];
  for (const item of items.filter((i) => i.tipo === 'campo')) {
    const angle = -(item.rot ?? 0) * DEG;
    const w = item.ancho ?? 4;
    const l = item.largo ?? 4;
    let k = 0;
    for (let u = -w / 2; u <= w / 2; u += 0.42) {
      for (let v = -l / 2; v <= l / 2; v += 0.36) {
        const jitter = Math.sin(++k * 12.9898) * 0.08;
        const lx = u + jitter;
        const lz = v - jitter;
        const x = item.x * TILE_SIZE + Math.cos(angle) * lx + Math.sin(angle) * lz;
        const z = item.z * TILE_SIZE - Math.sin(angle) * lx + Math.cos(angle) * lz;
        wheat.push({ x, y: heightOf(item, x, z), z, turn: k * 1.7, scale: 0.85 + (Math.sin(k * 78.233) * 0.5 + 0.5) * 0.35 });
      }
    }
  }
  if (wheat.length) {
    const mesh = new THREE.InstancedMesh(wheatGeometry(), material, wheat.length);
    wheat.forEach((w, i) => {
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, w.turn, 0);
      dummy.scale.setScalar(w.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.setHex(0xffffff));
    });
    mesh.receiveShadow = true;
    mesh.name = 'decoracion-trigo';
    group.add(mesh);
  }

  // Prompt 18b: granero sin tejado alrededor de un rectángulo de casillas
  for (const item of items.filter((i) => i.tipo === 'granero')) {
    const m = item.margen ?? 0.5;
    const barn = new THREE.Mesh(
      barnGeometry({
        x0: (item.x0 - 0.5) * TILE_SIZE - m,
        x1: (item.x1 + 0.5) * TILE_SIZE + m,
        z0: (item.z0 - 0.5) * TILE_SIZE - m,
        z1: (item.z1 + 0.5) * TILE_SIZE + m,
        y: (item.nivel ?? 0) * RAMP_RISE - 0.2,
        wall: item.alto ?? 1.8,
      }),
      material,
    );
    barn.castShadow = true;
    barn.receiveShadow = true;
    barn.name = 'decoracion-granero';
    group.add(barn);
  }

  // Prompt 18b: matas de trigo en los trigales y a los lados de los senderos (rejilla de 0,5 m con un
  // poco de desorden; solo donde fieldAt dice que hay trigo, con la casilla girada)
  const crops = [];
  for (const piece of (holeData.piezas ?? []).filter((pc) => FIELD_PIECES_TYPES.includes(pc.tipo))) {
    const angle = ((piece.rot ?? 0) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const y = (piece.nivel ?? 0) * RAMP_RISE - 0.01;
    let k = 0;
    for (let lx = -0.75; lx <= 0.76; lx += 0.5) {
      for (let lz = -0.75; lz <= 0.76; lz += 0.5) {
        const jx = lx + Math.sin(++k * 12.9898 + piece.x * 3.1) * 0.1;
        const jz = lz + Math.sin(k * 78.233 + piece.z * 1.7) * 0.1;
        if (!fieldAt(piece.tipo, piece, jx, jz)) continue;
        // De local a mundo: giro en el sentido de las agujas del reloj, visto desde arriba
        crops.push({ x: piece.x * TILE_SIZE + jx * cos - jz * sin, y, z: piece.z * TILE_SIZE + jx * sin + jz * cos, turn: k * 1.3, scale: 0.85 + (Math.sin(k * 4.1 + piece.x) * 0.5 + 0.5) * 0.35 });
      }
    }
  }
  if (crops.length) {
    const mesh = new THREE.InstancedMesh(wheatLowGeometry(), material, crops.length);
    crops.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.turn, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.setHex(0xffffff));
    });
    mesh.name = 'decoracion-trigales';
    group.add(mesh);
  }

  // Caminos de tierra: una cinta que sigue el terreno (unos centímetros por encima)
  for (const item of items.filter((i) => i.tipo === 'camino')) group.add(createDirtPath(item, heightOf));

  // Avisa de tipos desconocidos (una falta de ortografía en el hoyo)
  for (const item of items) if (!MODELS[item.tipo] && !SPECIAL.includes(item.tipo)) console.warn(`Decoración "${item.tipo}" desconocida en ${holeData.id}`);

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
  // Prompt 23a: banderines que ondean (un InstancedMesh con su propio material: la punta de cada triángulo se mueve
  // en el vertex shader con el tiempo) y el público de las gradas
  const bunting = items.filter((i) => i.tipo === 'banderin');
  let buntingTime = null;
  if (bunting.length) {
    const buntingMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    buntingTime = { value: 0 };
    buntingMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = buntingTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', ['#include <common>', 'attribute float wave;', 'uniform float uTime;'].join('\n'))
        .replace(
          '#include <begin_vertex>',
          ['#include <begin_vertex>', 'transformed.x += sin(uTime * 4.0 + position.x * 3.0) * 0.07 * wave;', 'transformed.z += cos(uTime * 3.2 + position.x * 5.0) * 0.09 * wave;'].join('\n'),
        );
    };
    const mesh = new THREE.InstancedMesh(buntingGeometry(), buntingMaterial, bunting.length);
    bunting.forEach((item, i) => {
      const x = item.x * TILE_SIZE;
      const z = item.z * TILE_SIZE;
      dummy.position.set(x, heightOf(item, x, z), z);
      dummy.rotation.set(0, -(item.rot ?? 0) * DEG, 0);
      dummy.scale.setScalar(item.escala ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.name = 'decoracion-banderines';
    group.add(mesh);
  }
  const crowd = createCrowd(
    items
      .filter((i) => i.tipo === 'gradas' && i.publico !== false)
      .map((item) => {
        const x = item.x * TILE_SIZE;
        const z = item.z * TILE_SIZE;
        return { x, y: heightOf(item, x, z), z, rot: item.rot ?? 0, escala: item.escala ?? 1 };
      }),
  );
  if (crowd) group.add(crowd.object);

  // Prompt 22a: cascadas (cada una con su sonido continuo: soundSources, que usa world.js)
  const waterfalls = items
    .filter((i) => i.tipo === 'cascada')
    .map((item) => {
      const x = item.x * TILE_SIZE;
      const z = item.z * TILE_SIZE;
      const fall = createWaterfall({ x, y: heightOf(item, x, z), z, rot: item.rot ?? 0, ancho: item.ancho ?? 1.6, alto: item.alto ?? 2 });
      group.add(fall.object);
      return fall;
    });

  return {
    object: group,
    soundSources: waterfalls.map((fall) => ({ position: fall.soundPosition, sound: 'cascada' })),
    setViewportHeight: (height) => waterfalls.forEach((fall) => fall.setViewportHeight(height)),
    // Prompt 23a: el público celebra (lo llama el mundo cuando alguien emboca)
    cheer: (time) => crowd?.cheer(time),
    crowdCount: crowd?.count ?? 0,
    update: (time) => {
      if (buntingTime) buntingTime.value = time;
      crowd?.update(time);
      torches.update(time);
      if (sails) placeSails(time);
      for (const fall of waterfalls) fall.update(time);
    },
  };
}
