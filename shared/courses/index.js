// Recorridos: listas de hoyos que se juegan seguidos. El anfitrión elige uno en la sala.
// El laboratorio de física (shared/holes/lab.js) NO es un recorrido: es solo de depuración.
//
// Cada recorrido: { id, nombre, descripcion, tema, dificultad (1-5), hoyos }.
// - tema: 'pradera' | 'castillo' | 'mazmorras' | 'mezcla'. Solo dice qué tarjeta se dibuja en la sala
//   (color e icono, en client/ui/courseThemes.js); el aspecto de cada hoyo lo da su propio `tema`.
// - Un recorrido sin hoyos sale en la sala como "próximamente" y no se puede elegir (ni validar en
//   el servidor). Se irán rellenando en los próximos prompts.
// El orden importa: el primero (Pradera) es el de por defecto y el que usan algunas pruebas.

import { getHole } from '../holes/index.js';

export const COURSE_THEMES = ['pradera', 'castillo', 'mazmorras', 'cascadas', 'torneo', 'mezcla'];

export const COURSES = {
  pradera: {
    id: 'pradera',
    nombre: 'Pradera',
    descripcion: 'Tres hoyos en una isla de verano: molinos, péndulos, cañones y lagos.',
    tema: 'pradera',
    dificultad: 2, // 18a: el más asequible (el primero que jugará la gente); el Valle es el siguiente
    hoyos: ['hole01', 'hole02', 'hole03'],
  },
  fortaleza: {
    id: 'fortaleza',
    nombre: 'La Fortaleza',
    descripcion: 'El castillo visto desde fuera: murallas, torres y puentes sobre el foso.',
    tema: 'castillo',
    dificultad: 4, // 16b: con los hoyos 4-6 (el asalto final) es más difícil que la Pradera
    hoyos: ['fortaleza1', 'fortaleza2', 'fortaleza3', 'fortaleza4', 'fortaleza5', 'fortaleza6'], // 16a: 1-3; 16b: 4-6
  },
  mazmorras: {
    id: 'mazmorras',
    nombre: 'Las Mazmorras',
    descripcion: 'Pasillos oscuros, antorchas y trampas bajo el castillo.',
    tema: 'mazmorras',
    dificultad: 4,
    hoyos: ['mazmorras1', 'mazmorras2', 'mazmorras3', 'mazmorras4', 'mazmorras5', 'mazmorras6'], // 17a: 1-3; 17b: 4-6
  },
  valle: {
    id: 'valle',
    nombre: 'Valle de los Molinos',
    descripcion: 'Un valle tranquilo con molinos gigantes y caminos entre colinas.',
    tema: 'pradera',
    dificultad: 3, // 18a: entre la Pradera y La Fortaleza
    hoyos: ['valle1', 'valle2', 'valle3', 'valle4', 'valle5', 'valle6'], // 18a: 1-3; 18b: 4-6
  },
  cascadas: {
    id: 'cascadas',
    nombre: 'Las Cascadas',
    descripcion: 'Un bosque con agua por todas partes: piedras en el río, corrientes, un lago de nenúfares, una cueva tras la cascada y el gran salto.',
    tema: 'cascadas',
    dificultad: 4,
    hoyos: ['cascadas1', 'cascadas2', 'cascadas3', 'cascadas4', 'cascadas5', 'cascadas6'], // 22a: 1-3; 22b: 4-6
  },
  torneo: {
    id: 'torneo',
    nombre: 'El Torneo',
    descripcion: 'Tiendas, justas y gradas ante el castillo: el recorrido de los campeones.',
    tema: 'torneo',
    dificultad: 5,
    hoyos: ['torneo1', 'torneo2', 'torneo3', 'torneo4', 'torneo5', 'torneo6'], // 23a: 1-3; 23b: 4-6
  },
  // Prompt 26a: los hoyos creados en el editor y PROBADOS (completados). Su lista cambia (setCustomCourse): el servidor la
  // rellena con los guardados y la manda en la sala; sin ninguno sale como "próximamente". `pares` lleva el par de cada
  // uno para que la tarjeta de la sala lo sepa aunque el cliente aún no tenga los datos del hoyo.
  propios: {
    id: 'propios',
    nombre: 'Hoyos propios',
    descripcion: 'Los hoyos que habéis creado en el editor y que ya se han probado.',
    tema: 'mezcla',
    dificultad: 3,
    hoyos: [],
    pares: {},
  },
};

// Pone los hoyos propios del recorrido "propios": [{ id, par }]
export function setCustomCourse(list) {
  const clean = Array.isArray(list) ? list.filter((h) => typeof h?.id === 'string' && Number.isInteger(h.par)) : [];
  COURSES.propios.hoyos = clean.map((h) => h.id);
  COURSES.propios.pares = Object.fromEntries(clean.map((h) => [h.id, h.par]));
}

export function getCourse(id) {
  return typeof id === 'string' && Object.hasOwn(COURSES, id) ? COURSES[id] : null; // nada heredado ('constructor'…)
}

// Número de hoyos y par total (un hoyo que no existe cuenta 0, y el recorrido no está disponible)
export function courseStats(course) {
  return { hoyos: course.hoyos.length, par: course.hoyos.reduce((total, id) => total + (getHole(id)?.par ?? course.pares?.[id] ?? 0), 0) };
}

// ¿Se puede jugar? Tiene hoyos y todos existen (en el cliente, un hoyo propio aún sin datos cuenta si se conoce su par)
export function isCourseAvailable(course) {
  return course.hoyos.length > 0 && course.hoyos.every((id) => getHole(id) || Object.hasOwn(course.pares ?? {}, id));
}
