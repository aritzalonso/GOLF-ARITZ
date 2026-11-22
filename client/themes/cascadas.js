// Tema "cascadas" (prompt 22a, Las Cascadas): bosque fresco con agua por todas partes. Copia de valle.js
// con césped más verde y fresco, agua turquesa, cielo claro y luminoso, una bruma azulada suave, muchos
// pinos y matorral, rocas, y sin animales de granja. Las cascadas, rocas musgosas, helechos, nenúfares y
// troncos los pone cada hoyo a mano (`decoracion`, ver client/holeDecor.js y client/waterfall.js).

export default {
  name: 'cascadas',

  // Tarjeta del recorrido en la sala (prompt 15): color e icono (nombre de client/ui/icons.js)
  card: { color: '#3fd0c4', icon: 'drop' },

  course: {
    grassLight: 0x7fd06a, // franjas del césped (verde fresco)
    grassDark: 0x5fb354,
    wall: 0x8a6a48, // madera vieja de la baranda
    wallGrain: 0x654a30, // vetas de la madera
    wallCap: 0xe3ddc8, // remate redondeado (bicolor)
    base: 0x6e5a42, // zócalo: tierra húmeda
    baseDark: 0x4a3c2c,
    baseStone: 0xa59c8e,
    cup: 0x262626,
    ring: 0xffffff, // aro blanco alrededor del agujero
    tube: 0xbfe8ff, // tubos transparentes (prompt 12)
    tubeRing: 0xff8c42, // aros de los tubos
    flagPole: [0xe63946, 0xffffff], // rayas del mástil
    flagCloth: 0x3fd0c4,
    flagNumber: 0x3a2412,
    mat: 0x1f6b6a, // alfombrilla de salida
    matBorder: 0xe9f5db,
    marker: 0xff6b35, // marcadores de salida
    // Prompt 15: suelos de tablones, cuerdas y cadenas de los puentes
    planks: 0xc98a4b,
    planksGrain: 0x9c6230,
    rope: 0xd9c29a,
    chain: 0x5d6670,
  },

  // Piedra (prompt 15): losas, adoquines y sillería (paredes de piedra, murallas, arcos)
  stone: { light: 0x9aa09c, dark: 0x6b726e, mortar: 0x3f4542, moss: 0x5f9248 }, // piedra de río con musgo

  // Alfombra (prompt 15): tela y dibujo
  carpet: { base: 0xb3262e, pattern: 0xe6b84a },

  // Obstáculos: un color por tag visual (ver shared/obstacles/types/)
  obstacles: {
    muro: 0xf7efe0, // paredes encaladas del molino
    tejado: 0xd9483b,
    madera: 0x9c6230,
    aspa: 0xfff4d6, // tela de las aspas
    metal: 0x9aa6b2,
    acento: 0xff6b35, // remates, luces
    peligro: 0xffc43d, // amarillo de las barras y cabezas
    peligroOscuro: 0x2b2b2b,
    rojo: 0xe63946,
    blanco: 0xffffff,
    plataforma: 0xb9824a,
    ventana: 0x6ec6ff,
    // Parte 2
    tallo: 0xf3e9d2, // seta
    sombrero: 0xe63946,
    lunares: 0xffffff,
    trampolin: 0xff5d73, // rosa: que no se confunda con el agua
    ventilador: 0x5fb3ff,
    aspaVentilador: 0xf2f2f2,
    portalMarco: 0x8e5bd6,
    piedra: 0x8f8a82, // búnker del cañón
    tubo: 0x3a3f47,
    // Prompt 15 (aspectos del castillo y obstáculos nuevos)
    hierro: 0x4a4f57,
    cadena: 0x5d646c,
    sillar: 0xb0ab9f,
    maderaOscura: 0x7a5232,
    hoja: 0xc9d1d9,
    runa: 0xffb347, // runas de los portales (prompt 17b): brillan solas
    paja: 0xe8c35a, // balas de paja (prompt 16b)
    cuerdaPaja: 0x8a6a3a,
    // Prompt 22a: tronco y hoja que flotan, piedras de la corriente
    corteza: 0x6b4a2f,
    anillo: 0xd9b98a,
    nenufar: 0x3f9b4a,
    flor: 0xff8fb1,
    roca: 0x8b8a84,
  },

  sky: {
    zenith: 0x2f9be8, // cielo claro y luminoso
    horizon: 0xdcf1ef, // bruma azulada (también es el color de la niebla)
    sun: 0xfff8de,
  },

  fog: { near: 38, far: 230 }, // un poco más cerca: bruma de la humedad del agua

  light: {
    sunColor: 0xfff2d8,
    sunIntensity: 2.8,
    sunDirection: [0.55, 0.75, 0.35], // hacia dónde está el sol (no hace falta normalizar)
    hemiSky: 0xd6f3f5,
    hemiGround: 0x4f7a4a,
    hemiIntensity: 1.4,
    exposure: 1.08,
  },

  water: {
    shallow: 0x4fe6d4, // turquesa
    deep: 0x138aa6,
  },

  terrain: {
    grass: 0x6fbf55,
    grassDark: 0x4f9c42,
    dirt: 0x7a6248,
    sand: 0xead9a3,
    wetSand: 0xc9b47f,
    rock: 0x8e8b84,
  },

  // Soportes bajo el recorrido (prompt 13): roca en estratos y madera de estructura
  supports: {
    rock: [0x9a9d96, 0x868a83, 0xaab0a8, 0x777b74, 0x8f958c], // roca gris de río
    crack: 0x4f5550, // grietas
    ledge: 0x5fae4a, // musgo de la cornisa
    wood: 0x7a5a3c, // tinte de la madera
  },

  // Decoración: cuántos de cada tipo con la calidad más alta (la calidad elige una fracción)
  decoration: {
    pine: { count: 75, colors: [0x2a7a45, 0x2f8a4e, 0x23663a] }, // bosque de pinos
    roundTree: { count: 30, colors: [0x3fa65a, 0x58b86a, 0x2f8f4c] },
    bush: { count: 120, colors: [0x3f9a4a, 0x4fae55, 0x2f7f3e] },
    rock: { count: 70, colors: [0x8f948d, 0x7d827b, 0xa3a8a0] },
    borderRock: { count: 90 },
    flower: { count: 260, colors: [0xffffff, 0xb388ff, 0x7fb3ff, 0xffd23f, 0xff8fb1] },
    grassTuft: { count: 460, colors: [0x6fcf5f, 0x7fdc6a, 0x5cbf54] },
    // Prompt 15: decoración del castillo (aquí no hay)
    tower: { count: 0 },
    banner: { count: 0 },
    barrel: { count: 0 },
    crate: { count: 0 },
    // Prompt 18a: animales por los prados (aquí, en el bosque, no hay)
    sheep: { count: 0 },
    cow: { count: 0 },
  },

  // amount: fracción de las nubes de la calidad que se dibujan (0 = ninguna)
  clouds: { color: 0xffffff, amount: 1 },

  // Recinto de muros altos alrededor del hoyo (prompt 15, solo las mazmorras): null = sin recinto
  enclosure: null,

  // Prompt 17a: ayudas para ver en la oscuridad (ver mazmorras.js). Aquí, apagadas: se ve como siempre
  visibility: { ballGlow: 0, ballHalo: 0, ringOpacity: 0.7, arrowGlow: 0, edges: null, torchPools: 0, obstacleGlow: 0 },
};
