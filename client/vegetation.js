// Vegetación y decoración de la isla (solo se ve, no tiene física).
// Se coloca de forma determinista (siempre igual para el mismo hoyo) sobre el terreno, fuera
// del recorrido. Cada tipo es un único InstancedMesh: muchos árboles = una sola llamada de dibujo.
//
// Todos los ejemplares se generan con la densidad máxima y en orden aleatorio; la calidad solo
// elige cuántos de ellos se dibujan (mesh.count), así se puede cambiar en vivo.

import * as THREE from 'three';
import { createRandom } from '@shared/course/random.js';
import {
  pineGeometry,
  roundTreeGeometry,
  bushGeometry,
  rockGeometry,
  flowerGeometry,
  grassTuftGeometry,
} from './vegetationModels.js';
import { towerGeometry, bannerGeometry, barrelGeometry, crateGeometry } from './castleModels.js';
import { sheepGeometry, cowGeometry } from './ruralModels.js';

// Reglas de colocación de cada tipo:
//   margin: distancia mínima al recorrido (m); scale: [mín, máx]; sink: cuánto se entierra
//   (fracción de la altura); maxSlope: pendiente máxima; shore: altura mínima sobre el agua;
//   shadow: si proyecta sombra
const TYPES = {
  pine: { model: pineGeometry, margin: 3, scale: [0.8, 1.6], sink: 0.05, maxSlope: 0.45, shore: 0.6, shadow: true },
  roundTree: { model: roundTreeGeometry, margin: 3, scale: [0.8, 1.4], sink: 0.05, maxSlope: 0.45, shore: 0.6, shadow: true },
  bush: { model: bushGeometry, margin: 1.6, scale: [0.6, 1.3], sink: 0.15, maxSlope: 0.6, shore: 0.4, shadow: true },
  rock: { model: rockGeometry, margin: 1.4, scale: [0.4, 1.4], sink: 0.3, maxSlope: 2, shore: -0.6, shadow: true },
  flower: { model: flowerGeometry, margin: 0.7, scale: [0.8, 1.3], sink: 0, maxSlope: 0.5, shore: 0.45, shadow: false },
  grassTuft: { model: grassTuftGeometry, margin: 0.5, scale: [0.7, 1.4], sink: 0, maxSlope: 0.7, shore: 0.35, shadow: false, doubleSided: true },
  // Castillo (prompt 15): las torres, lejos del recorrido (son grandes y taparían la cámara)
  tower: { model: towerGeometry, margin: 7, scale: [0.8, 1.25], sink: 0.02, maxSlope: 0.3, shore: 0.8, shadow: true },
  banner: { model: bannerGeometry, margin: 3, scale: [0.9, 1.15], sink: 0, maxSlope: 0.5, shore: 0.5, shadow: true, doubleSided: true },
  barrel: { model: barrelGeometry, margin: 1, scale: [0.85, 1.15], sink: 0, maxSlope: 0.4, shore: 0.4, shadow: true },
  crate: { model: crateGeometry, margin: 1, scale: [0.8, 1.3], sink: 0, maxSlope: 0.4, shore: 0.4, shadow: true },
  // Valle de los Molinos (prompt 18a): ovejas y vacas por los prados, en llano y lejos del recorrido
  sheep: { model: sheepGeometry, margin: 2.5, scale: [0.85, 1.15], sink: 0, maxSlope: 0.3, shore: 0.6, shadow: true },
  cow: { model: cowGeometry, margin: 3.5, scale: [0.9, 1.1], sink: 0, maxSlope: 0.25, shore: 0.6, shadow: true },
};

const REFERENCE_ISLAND_AREA = 720; // m²: la isla del hoyo de pruebas (shared/holes/prueba.js)
const MAX_AMOUNT = 3;

export function createVegetation(theme, terrain, courseBounds) {
  const random = createRandom(terrain.seed ^ 0x5eed);
  const group = new THREE.Group();
  const meshes = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Las hojas de hierba son planas: se tienen que ver por las dos caras
  const doubleSidedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

  // Pendiente aproximada del terreno en (x, z)
  const slopeAt = (x, z) => {
    const step = 0.5;
    const dx = terrain.heightAt(x + step, z) - terrain.heightAt(x - step, z);
    const dz = terrain.heightAt(x, z + step) - terrain.heightAt(x, z - step);
    return Math.hypot(dx, dz) / (2 * step);
  };

  // Punto al azar dentro de la isla
  const randomPoint = () => {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 1.05;
    return {
      x: terrain.center.x + Math.cos(angle) * terrain.radii.x * r,
      z: terrain.center.z + Math.sin(angle) * terrain.radii.z * r,
    };
  };

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  function addType(name, rule, count, colors, pickPoint) {
    if (!count) return;
    const placed = [];
    for (let attempt = 0; attempt < count * 20 && placed.length < count; attempt++) {
      const { x, z } = pickPoint();
      const ground = terrain.heightAt(x, z);
      if (ground < terrain.waterLevel + rule.shore) continue;
      if (terrain.distanceToCourse(x, z) < rule.margin) continue;
      if (slopeAt(x, z) > rule.maxSlope) continue;
      placed.push({ x, z, ground });
    }
    const mesh = new THREE.InstancedMesh(rule.model(), rule.doubleSided ? doubleSidedMaterial : material, placed.length);
    placed.forEach(({ x, z, ground }, i) => {
      const scale = rule.scale[0] + random() * (rule.scale[1] - rule.scale[0]);
      dummy.position.set(x, ground - rule.sink * scale, z);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      dummy.scale.set(scale * (0.9 + random() * 0.2), scale, scale * (0.9 + random() * 0.2));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      // Color de este ejemplar: uno de la paleta del tema, con un poco de variación de brillo
      color.setHex(colors ? colors[Math.floor(random() * colors.length)] : 0xffffff);
      color.multiplyScalar(0.88 + random() * 0.24);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = rule.shadow;
    mesh.receiveShadow = true;
    mesh.userData.total = placed.length;
    mesh.name = name;
    group.add(mesh);
    meshes.push(mesh);
  }

  // Las cantidades del tema son para una isla como la del primer hoyo de pruebas: en islas más
  // grandes (hoyos largos) se ponen más, para que no quede despoblada (como mucho el triple)
  const islandArea = Math.PI * terrain.radii.x * terrain.radii.z;
  const amount = Math.min(Math.max(islandArea / REFERENCE_ISLAND_AREA, 1), MAX_AMOUNT);
  const deco = theme.decoration;
  for (const [name, rule] of Object.entries(TYPES)) {
    addType(name, rule, Math.round((deco[name]?.count ?? 0) * amount), deco[name]?.colors, randomPoint);
  }

  // Rocas de remate: pequeñas y medio enterradas al pie del zócalo, para que el recorrido
  // "encaje" con el terreno en vez de quedar sobre una línea recta perfecta
  const borderRule = { ...TYPES.rock, margin: 0, scale: [0.35, 0.8], sink: 0.3, maxSlope: 2, shore: -1 };
  const nearCourse = () => {
    for (;;) {
      const x = courseBounds.min.x - 1 + random() * (courseBounds.max.x - courseBounds.min.x + 2);
      const z = courseBounds.min.z - 1 + random() * (courseBounds.max.z - courseBounds.min.z + 2);
      const d = terrain.distanceToCourse(x, z);
      if (d > 0.02 && d < 0.45) return { x, z };
    }
  };
  addType('borderRock', borderRule, Math.round((deco.borderRock?.count ?? 0) * amount), deco.rock?.colors, nearCourse);

  return {
    object: group,
    // density: fracción (0..1) de ejemplares que se dibujan
    setDensity(density) {
      for (const mesh of meshes) mesh.count = Math.round(mesh.userData.total * density);
    },
  };
}
