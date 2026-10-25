// Hoyo de pruebas (era el hole01 hasta el prompt 12): usa los tipos de pieza básicos.
// No forma parte de ningún recorrido. Lo usan npm run test:rules, npm run sim y check:course,
// que dependen de sus coordenadas: no cambiarlo sin cambiar esas pruebas.
//
// Vista desde arriba (el norte, -Z, queda arriba). Entre paréntesis, (x, z):
//
//   z=-5:            [hoyo n1] [suelo n1] [curva n1]     x = 1, 2, 3
//   z=-4:                                 [rampa]        x = 3 (sube del nivel 0 al 1)
//   z=-3:                      [suelo]    [suelo]        x = 2, 3   ┐ zona ancha 2x2
//   z=-2:  [curva]  [suelo]    [suelo]    [suelo]        x = 0..3   ┘
//   z=-1:  [suelo]                                       x = 0
//   z= 0:  [salida]                                      x = 0
//
// La bola sale hacia el norte, gira al este en la primera curva, cruza la zona ancha,
// sube la rampa, gira al oeste en la segunda curva y llega al hoyo.

export default {
  id: 'prueba',
  nombre: 'Hoyo de pruebas',
  par: 4,
  tema: 'pradera',
  piezas: [
    { tipo: 'salida', x: 0, z: 0, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 0, z: -1, rot: 0, nivel: 0 },
    { tipo: 'curva', x: 0, z: -2, rot: 0, nivel: 0 }, // conecta S y E
    { tipo: 'suelo', x: 1, z: -2, rot: 0, nivel: 0 },

    // Zona ancha de 2x2
    { tipo: 'suelo', x: 2, z: -2, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 3, z: -2, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 2, z: -3, rot: 0, nivel: 0 },
    { tipo: 'suelo', x: 3, z: -3, rot: 0, nivel: 0 },

    { tipo: 'rampa', x: 3, z: -4, rot: 0, nivel: 0 }, // sube hacia el norte
    { tipo: 'curva', x: 3, z: -5, rot: 90, nivel: 1 }, // girada: conecta O y S
    { tipo: 'suelo', x: 2, z: -5, rot: 0, nivel: 1 },
    { tipo: 'hoyo', x: 1, z: -5, rot: 0, nivel: 1 },
  ],
  obstaculos: [],
};
