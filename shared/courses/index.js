// Recorridos: listas de hoyos que se juegan seguidos. El anfitrión elige uno en la sala.
// El laboratorio de física (shared/holes/lab.js) NO es un recorrido: es solo de depuración.

export const COURSES = {
  pradera: {
    id: 'pradera',
    nombre: 'Pradera',
    descripcion: 'Tres hoyos en una isla de verano: molinos, péndulos, cañones y lagos.',
    hoyos: ['hole01', 'hole02', 'hole03'],
  },
};

export function getCourse(id) {
  return COURSES[id] ?? null;
}
