// Dibuja un hoyo a partir de las partes que devuelve buildCourse(), con los colores y texturas
// del tema. Cada tag tiene su material. El sensor del hoyo no se dibuja.

import * as THREE from 'three';
import { CUP_RADIUS } from '@shared/constants.js';
import { createNoise2D } from '@shared/course/random.js';
import { grassMaps, woodMaps, sillarMaps, surfaceMaps, createRockMaterial, dirtTexture, matTexture, furrowMaps } from './textures.js';
import { createPoolWaterMaterial } from './poolWater.js';
import { createPoolShoreMap } from './shoreMap.js';

const GRASS_TILE = 2; // la textura del césped cubre 2 × 2 m
const RING_WIDTH = 0.035; // aro blanco alrededor del agujero

// Cómo se ven los suelos y paredes de materiales especiales: brillo (roughness) y cuánto relieve
// (normalScale) enseña su mapa de normales. El césped y la madera tienen los suyos más abajo
const SPECIAL_LOOKS = {
  hielo: { roughness: 0.2, normal: 0.6 },
  arena: { roughness: 0.95, normal: 0.9 },
  goma: { roughness: 0.55, normal: 1.0 },
  nieve: { roughness: 0.75, normal: 0.6 },
  piedra: { roughness: 0.85, normal: 1.2 },
  // Aspectos de suelo del prompt 15 (course.lookAt)
  losas: { roughness: 0.85, normal: 1.2 },
  adoquines: { roughness: 0.8, normal: 1.3 },
  tablones: { roughness: 0.8, normal: 1.0, tile: 1 }, // la madera cubre 1 × 1 m
  alfombra: { roughness: 1, normal: 0.6 },
  tierra: { roughness: 1, normal: 1 }, // prompt 18b
};
const SILLAR_TILE = 1; // la sillería cubre 1 × 1 m

// Material con color y relieve a partir de { map, normalMap } (textures/textureKit.js)
const surfaceMaterial = ({ map, normalMap }, { normal = 1, ...params }) =>
  new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(normal, normal), ...params });

// sunDirection: dirección del sol (para los brillos del agua de las piezas 'agua')
// Devuelve un grupo; group.userData.update(segundos) anima el agua
export function createCourseView(course, theme, { sunDirection } = {}) {
  const group = new THREE.Group();
  const c = theme.course;

  // material + cómo preparar la geometría de cada tag. Cada aspecto se crea la primera vez que un
  // tag lo pide (lookOf): un hoyo sin hielo ni roca no dibuja esas texturas
  const factories = {
    suelo: () => ({
      material: surfaceMaterial(grassMaps(theme), { normal: 0.5, roughness: 0.95 }),
      prepare: (g) => worldUV(g, GRASS_TILE),
    }),
    pared: () => ({
      material: surfaceMaterial(woodMaps(theme), { normal: 1, roughness: 0.75 }),
      prepare: (g) => boxUV(g, 1),
      castShadow: true,
    }),
    remate: () => ({
      material: new THREE.MeshStandardMaterial({ color: c.wallCap, roughness: 0.55 }),
      castShadow: true,
    }),
    base: () => ({
      material: new THREE.MeshStandardMaterial({ map: dirtTexture(theme), roughness: 1 }),
      prepare: (g) => boxUV(g, 1.2),
    }),
    copa: () => ({ material: new THREE.MeshStandardMaterial({ color: c.cup, roughness: 1 }) }),
    decoracion: () => ({
      // Alfombrilla de salida: un poco adelantada para que no parpadee contra el césped
      material: new THREE.MeshStandardMaterial({ map: matTexture(theme), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }),
      prepare: boundsUV,
    }),
    marcador: () => ({ material: new THREE.MeshStandardMaterial({ color: c.marker, roughness: 0.4 }), castShadow: true }),
    terreno: () => ({
      material: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      prepare: (g) => paintTerrain(g, course.terrain, theme),
    }),
    // Tubos (prompt 12): plástico transparente por las dos caras, para ver la bola dentro. No
    // escribe en el búfer de profundidad, así no tapa lo que hay detrás
    tubo: () => ({
      material: new THREE.MeshStandardMaterial({
        color: c.tube,
        roughness: 0.15,
        metalness: 0,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    }),
    aros: () => ({ material: new THREE.MeshStandardMaterial({ color: c.tubeRing, roughness: 0.5 }), castShadow: true }),
    // Soportes (prompt 13): roca con estratos de color por vértice y la textura en triplanar
    // (prompt 14), y madera de estructura
    'soporte-roca': () => ({
      material: createRockMaterial(),
      prepare: (g) => paintRock(g, theme),
      castShadow: true,
    }),
    'soporte-madera': () => ({
      material: surfaceMaterial(woodMaps(theme), { color: theme.supports.wood, normal: 1, roughness: 0.85 }),
      prepare: (g) => boxUV(g, 1),
      castShadow: true,
    }),
    // Castillo (prompt 15)
    'soporte-muralla': () => ({ ...stoneLook(), castShadow: true }),
    albardilla: () => ({ ...stoneLook({ lighter: 0.12 }), castShadow: true }),
    zocalo: () => stoneLook(), // faldón bajo las paredes de piedra
    saetera: () => ({ material: new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 1 }) }),
    tablas: () => ({
      material: surfaceMaterial(surfaceMaps('tablones', theme), { normal: 1, roughness: 0.85 }),
      prepare: (g) => boxUV(g, 1),
      castShadow: true,
    }),
    cuerda: () => ({ material: new THREE.MeshStandardMaterial({ color: c.rope, roughness: 0.9 }), castShadow: true }),
    cadena: () => ({ material: new THREE.MeshStandardMaterial({ color: c.chain, roughness: 0.45, metalness: 0.6 }), castShadow: true }),
    // Preparados para piezas futuras
    agua: () => ({ material: sunDirection ? createPoolWaterMaterial(theme, sunDirection, createPoolShoreMap(course)) : new THREE.MeshStandardMaterial({ color: theme.water.shallow, roughness: 0.2 }) }),
    // Prompt 18b: la zona-fuera de los trigales es tierra de labranza en surcos (el trigo va encima,
    // en holeDecor.js)
    'zona-fuera': () => ({ material: surfaceMaterial(furrowMaps(), { normal: 1, roughness: 1 }), prepare: (g) => worldUV(g, GRASS_TILE) }),
    // Prompt 23b: brasas de la herrería: carbón oscuro con grietas al rojo vivo, que brillan solas
    brasas: () => ({ material: coalMaterial(), prepare: (g) => worldUV(g, GRASS_TILE) }),
    // Prompt 17a: bordes peligrosos, solo en los temas que los piden (theme.visibility.edges). Brillan
    // un poco (emisivos) para que se lean en la oscuridad; sin color, no se dibujan
    borde:
      theme.visibility?.edges == null
        ? undefined
        : () => ({
            material: new THREE.MeshStandardMaterial({
              color: theme.visibility.edges,
              emissive: theme.visibility.edges,
              emissiveIntensity: 0.55,
              roughness: 0.6,
              polygonOffset: true,
              polygonOffsetFactor: -2,
            }),
          }),
  };
  const built = {};
  const lookOf = (tag) => (built[tag] ??= factories[tag]?.());

  // Suelos y paredes de materiales especiales (hielo, arena, goma…) y aspectos de suelo (losas,
  // adoquines…): textura y relieve de cada uno
  const special = new Map();
  const specialLook = (look) => {
    if (!special.has(look)) {
      const { roughness, normal } = SPECIAL_LOOKS[look] ?? SPECIAL_LOOKS.piedra;
      special.set(look, surfaceMaterial(surfaceMaps(look, theme), { roughness, normal }));
    }
    return special.get(look);
  };
  // Piedra de sillería (paredes de piedra y almenas, albardilla, murallas, arco y túnel)
  const stoneMaterials = new Map();
  function stoneLook({ lighter = 0 } = {}) {
    if (!stoneMaterials.has(lighter)) {
      const color = new THREE.Color().setScalar(1 + lighter); // la albardilla, un poco más clara
      stoneMaterials.set(lighter, surfaceMaterial(sillarMaps(theme), { color, normal: 1.1, roughness: 0.9 }));
    }
    return { material: stoneMaterials.get(lighter), prepare: (g) => boxUV(g, SILLAR_TILE) };
  }

  const roofs = []; // mallas del arco y del túnel (roofFade.js las vuelve transparentes)
  const addMesh = (name, geometry, look) => {
    const mesh = new THREE.Mesh(look.prepare ? look.prepare(geometry) : geometry, look.material);
    mesh.name = name;
    mesh.castShadow = Boolean(look.castShadow);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  for (const { tag, material, style, geometry } of course.parts) {
    if (tag === 'suelo') {
      // El suelo es una sola malla (para la física); para dibujarlo se separa por aspecto
      for (const [floorLook, part] of splitByMaterial(geometry, course.lookAt)) {
        const tile = SPECIAL_LOOKS[floorLook]?.tile ?? GRASS_TILE;
        const look = floorLook === 'cesped' ? lookOf('suelo') : { material: specialLook(floorLook), prepare: (g) => worldUV(g, tile) };
        addMesh(`suelo-${floorLook}`, part, look);
      }
      continue;
    }
    if (tag === 'pared' && style === 'techo') {
      // Arco y túnel: su propio material (se vuelve transparente si tapa la bola)
      const { material: stone, prepare } = stoneLook();
      const mesh = addMesh('techo', geometry, { material: stone.clone(), prepare, castShadow: true });
      roofs.push(mesh);
      continue;
    }
    if (tag === 'pared' && (style === 'piedra' || style === 'almena')) {
      addMesh(`pared-${style}-${material}`, geometry, { ...stoneLook(), castShadow: true });
      continue;
    }
    if (tag === 'pared' && material !== 'madera') {
      addMesh(`pared-${material}`, geometry, { ...lookOf('pared'), material: specialLook(material), prepare: (g) => boxUV(g, GRASS_TILE) });
      continue;
    }
    const look = lookOf(tag);
    if (!look) continue; // sensor-hoyo y cualquier tag sin aspecto: no se dibuja
    addMesh(tag, geometry, look);
  }

  // Aro blanco a ras del suelo alrededor del agujero
  if (course.hole) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(CUP_RADIUS, CUP_RADIUS + RING_WIDTH, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: c.ring, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    ring.position.copy(course.hole.position);
    ring.position.y += 0.002;
    ring.receiveShadow = true;
    group.add(ring);
  }

  group.userData.roofs = roofs;
  // El agua se mueve con el tiempo
  group.userData.update = (time) => {
    if (built.agua?.material.uniforms) built.agua.material.uniforms.uTime.value = time;
  };
  return group;
}

// --- Coordenadas de textura (UV) ---

// UV a partir de la posición en el mundo (x, z): la textura sigue continua de una pieza a otra.
// La geometría física comparte vértices entre piezas; para dibujar usamos una copia con los
// triángulos separados (la física no se toca).
// Carbón al rojo (prompt 23b): textura de 128 px con piedras negras y grietas naranjas; la misma imagen hace de
// color y de emisión, así las grietas brillan. Se genera una vez
let coalCache = null;
function coalMaterial() {
  if (coalCache) return coalCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#1b1411';
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgb(${30 + rnd() * 30}, ${22 + rnd() * 18}, ${18 + rnd() * 14})`;
    g.beginPath();
    g.arc(rnd() * size, rnd() * size, 3 + rnd() * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let x = rnd() * size;
    let y = rnd() * size;
    g.strokeStyle = i % 3 ? '#e8521a' : '#ffae3a';
    g.lineWidth = 1 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rnd() - 0.5) * 30;
      y += (rnd() - 0.5) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  coalCache = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xff5a1f, emissiveIntensity: 0.9, roughness: 1 });
  return coalCache;
}

function worldUV(geometry, tileSize) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals(); // sin vértices compartidos, cada triángulo queda plano
  const position = g.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / tileSize;
    uv[i * 2 + 1] = position.getZ(i) / tileSize;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Separa los triángulos del suelo por material (el de la casilla donde cae su centro).
// Devuelve Map material → geometría sin índice
function splitByMaterial(geometry, materialAt) {
  const flat = geometry.toNonIndexed();
  const position = flat.attributes.position;
  const byMaterial = new Map(); // material → [x, y, z, x, y, z…]
  for (let i = 0; i < position.count; i += 3) {
    const cx = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const cz = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const material = materialAt(cx, cz);
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    const list = byMaterial.get(material);
    for (let v = i; v < i + 3; v++) list.push(position.getX(v), position.getY(v), position.getZ(v));
  }
  const result = new Map();
  for (const [material, list] of byMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    result.set(material, g);
  }
  return result;
}

// UV "de caja": cada triángulo se proyecta desde el lado hacia el que mira (arriba, de frente o
// de lado), como si la textura se pegara desde fuera. Sirve para paredes y zócalo.
function boxUV(geometry, tileSize) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const position = g.attributes.position;
  const uv = new Float32Array(position.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    d.fromBufferAttribute(position, i + 2);
    normal.subVectors(b, a).cross(d.sub(a));
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);
    for (let v = i; v < i + 3; v++) {
      const x = position.getX(v);
      const y = position.getY(v);
      const z = position.getZ(v);
      // Arriba/abajo: (x, z); mirando a ±X: (z, y); mirando a ±Z: (x, y)
      const [u, w] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
      uv[v * 2] = u / tileSize;
      uv[v * 2 + 1] = w / tileSize;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// UV que estira la textura justo sobre la caja de la geometría (para la alfombrilla)
function boundsUV(geometry) {
  const g = geometry.clone();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const wide = max.x - min.x >= max.z - min.z; // la textura va a lo largo del lado largo
  const position = g.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const u = (position.getX(i) - min.x) / (max.x - min.x);
    const w = (position.getZ(i) - min.z) / (max.z - min.z);
    uv[i * 2] = wide ? u : w;
    uv[i * 2 + 1] = wide ? w : u;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// --- Colores del terreno ---

// Un color por triángulo (aspecto low-poly), según la altura y la pendiente:
// arena junto al agua, roca en pendientes fuertes y césped con manchas en el resto
// Roca de los soportes: bandas horizontales (estratos) que ondulan un poco, alguna grieta oscura y,
// en lo que mira hacia arriba (la cornisa), hierba. Cada triángulo de un color (aspecto low-poly)
function paintRock(geometry, theme) {
  const s = theme.supports;
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  const position = g.attributes.position;
  const normal = g.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const wave = createNoise2D(0x51a7a);
  const cracks = createNoise2D(0xc4ac5);
  const bands = s.rock.map((hex) => new THREE.Color(hex));
  const crack = new THREE.Color(s.crack);
  const ledge = new THREE.Color(s.ledge);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 3) {
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    if (normal.getY(i) > 0.7) color.copy(ledge);
    else {
      const band = Math.floor((y + (wave(x * 0.4 + z * 0.4, 0) - 0.5) * 0.25) / 0.22);
      color.copy(bands[((band % bands.length) + bands.length) % bands.length]);
      if (cracks(x * 1.3 + z * 0.9, y * 2.5) > 0.82) color.lerp(crack, 0.7);
    }
    for (let k = 0; k < 3; k++) colors.set([color.r, color.g, color.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function paintTerrain(geometry, terrain, theme) {
  const t = theme.terrain;
  const g = geometry.toNonIndexed();
  g.computeVertexNormals();
  const position = g.attributes.position;
  const normal = g.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const patches = createNoise2D(terrain.seed ^ 0x77);
  const speckle = createNoise2D(terrain.seed ^ 0x99);
  const palette = Object.fromEntries(Object.entries(t).map(([key, hex]) => [key, new THREE.Color(hex)]));
  const waterDeep = new THREE.Color(theme.water.shallow).lerp(new THREE.Color(theme.water.deep), 0.5);
  const color = new THREE.Color();

  for (let i = 0; i < position.count; i += 3) {
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const up = normal.getY(i); // 1 = llano, menos = más inclinado
    const aboveWater = y - terrain.waterLevel;

    if (aboveWater < -0.05) {
      // Bajo el agua: arena mojada que se funde con el color del agua al hacerse profundo
      color.copy(palette.wetSand).lerp(waterDeep, Math.min(1, -aboveWater / 1.6));
    } else if (aboveWater < 0.3) color.copy(palette.sand);
    else if (up < 0.8 && aboveWater > 0.5) color.copy(palette.rock).lerp(palette.dirt, patches(x * 0.3, z * 0.3) * 0.5);
    else if (up < 0.8) color.copy(palette.sand).lerp(palette.dirt, 0.3);
    else {
      // Césped con manchas de dos tonos y alguna calva de tierra
      color.copy(palette.grass).lerp(palette.grassDark, patches(x * 0.12, z * 0.12));
      if (speckle(x * 0.35, z * 0.35) > 0.84) color.lerp(palette.dirt, 0.3);
      // Transición suave entre arena y césped
      if (aboveWater < 0.55) color.lerp(palette.sand, (0.55 - aboveWater) / 0.25);
    }
    // Pequeña variación por triángulo, para que se noten las facetas
    color.multiplyScalar(0.93 + speckle(x * 3.1, z * 3.1) * 0.14);
    for (let v = i; v < i + 3; v++) color.toArray(colors, v * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
