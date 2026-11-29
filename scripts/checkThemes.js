// Comprueba los temas visuales (prompt 15): npm run check:themes
//
// 1. Cada tema tiene TODAS las claves de pradera.js (y del mismo tipo: número, texto, lista…). Si
//    falta una, en el juego sale magenta o NaN.
// 2. Cada tema tiene un color para cada tag de color que usan los obstáculos, con todos sus
//    aspectos (se construye cada tipo con cada valor de 'aspecto' y de 'cabeza').
// 3. El icono de la tarjeta existe.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { THEMES } from '../client/themes/index.js';
import { OBSTACLE_TYPES } from '../shared/obstacles/index.js';
import { resolveParams } from '../shared/obstacles/params.js';

const failures = [];
const fail = (message) => failures.push(message);
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'lista' : typeof v);

// 1. Mismas claves que pradera (recorriendo los objetos; las listas solo se mira que sean listas).
// Una clave que en pradera vale null (enclosure) puede ser un objeto en otro tema
function compare(reference, theme, path, name) {
  for (const [key, value] of Object.entries(reference)) {
    const here = `${path}${key}`;
    if (!(key in theme)) {
      // Una decoración con count: 0 no necesita colores (no se pone ninguna)
      if (!(key === 'colors' && theme.count === 0)) fail(`${name}: falta la clave "${here}"`);
      continue;
    }
    const other = theme[key];
    if (value === null || other === null) continue;
    if (kind(value) !== kind(other)) fail(`${name}: "${here}" es ${kind(other)} y en pradera es ${kind(value)}`);
    else if (kind(value) === 'object') compare(value, other, `${here}.`, name);
  }
}
const reference = THEMES.pradera;
for (const [name, theme] of Object.entries(THEMES)) {
  if (theme.name !== name) fail(`${name}: su "name" es "${theme.name}"`);
  compare(reference, theme, '', name);
}

// 2. Tags de color de los obstáculos (con cada aspecto)
const SPECIAL_TAGS = ['flechas', 'cinta', 'portal', 'corriente']; // tienen material propio (obstaclesView.js)
const usedTags = new Map(); // tag → 'tipo (aspecto)'
for (const [tipo, type] of Object.entries(OBSTACLE_TYPES)) {
  const variants = [{}];
  for (const option of ['aspecto', 'cabeza']) {
    for (const value of type.params[option]?.options ?? []) variants.push({ [option]: value });
  }
  for (const variant of variants) {
    const params = resolveParams(type.params, variant, () => {}, tipo);
    const { cuerpos } = type.build(params);
    for (const body of Object.values(cuerpos)) {
      for (const { tag } of body.parts) if (!usedTags.has(tag)) usedTags.set(tag, `${tipo} ${JSON.stringify(variant)}`);
    }
  }
}
for (const [name, theme] of Object.entries(THEMES)) {
  for (const [tag, where] of usedTags) {
    if (SPECIAL_TAGS.includes(tag)) continue;
    if (theme.obstacles[tag] === undefined) fail(`${name}: falta el color de obstáculo "${tag}" (lo usa ${where})`);
  }
}

// 3. Icono de la tarjeta (los nombres de client/ui/icons.js; se leen del archivo para no cargar el DOM)
const { readFileSync } = await import('node:fs');
const iconsSource = readFileSync(new URL('../client/ui/icons.js', import.meta.url), 'utf8');
for (const [name, theme] of Object.entries(THEMES)) {
  if (!new RegExp(`\\b${theme.card.icon}\\s*:`).test(iconsSource)) fail(`${name}: el icono "${theme.card.icon}" no existe en ui/icons.js`);
}

console.log(`Temas: ${Object.keys(THEMES).join(', ')}`);
console.log(`Tags de obstáculos comprobados: ${usedTags.size}`);
if (failures.length) {
  for (const message of failures) console.log(`FALLO  ${message}`);
  process.exit(1);
}
console.log('OK     todos los temas tienen todas las claves y colores');
