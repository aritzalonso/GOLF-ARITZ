// Tema "valle" (prompt 18a, Valle de los Molinos): la pradera con más ambiente rural. Copia de
// pradera.js con colores de campo más cálidos (finales de verano), más flores y matorral, menos
// pinos, y ovejas y vacas por los prados. Los molinos, vallas, campos de trigo y caminos de tierra
// los pone cada hoyo a mano (`decoracion`, ver client/holeDecor.js).

export default {
  name: 'valle',

  // Tarjeta del recorrido en la sala (prompt 15): color e icono (nombre de client/ui/icons.js)
  card: { color: '#5ee27a', icon: 'leaf' },

  course: {
    grassLight: 0x8fd35a, // franjas del césped
    grassDark: 0x70b844,
    wall: 0xc98a4b, // madera pintada de la baranda
    wallGrain: 0x9c6230, // vetas de la madera
    wallCap: 0xf6e7c8, // remate redondeado (bicolor)
    base: 0x8c5b35, // zócalo: tierra
    baseDark: 0x5e3b22,
    baseStone: 0xa59c8e,
    cup: 0x262626,
    ring: 0xffffff, // aro blanco alrededor del agujero
    tube: 0xbfe8ff, // tubos transparentes (prompt 12)
    tubeRing: 0xff8c42, // aros de los tubos
    flagPole: [0xe63946, 0xffffff], // rayas del mástil
    flagCloth: 0xffd23f,
    flagNumber: 0x3a2412,
    mat: 0x2f6b3a, // alfombrilla de salida
    matBorder: 0xe9f5db,
    marker: 0xff6b35, // marcadores de salida
    // Prompt 15: suelos de tablones, cuerdas y cadenas de los puentes
    planks: 0xc98a4b,
    planksGrain: 0x9c6230,
    rope: 0xd9c29a,
    chain: 0x5d6670,
  },

  // Piedra (prompt 15): losas, adoquines y sillería (paredes de piedra, murallas, arcos)
  stone: { light: 0x9c9a94, dark: 0x6f6d68, mortar: 0x434240, moss: 0x6f8f4a },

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
    zenith: 0x3d8fe3,
    horizon: 0xe3edf0, // también es el color de la niebla: así no se nota el corte
    sun: 0xfff3c9,
  },

  fog: { near: 45, far: 260 },

  light: {
    sunColor: 0xffe8c4,
    sunIntensity: 2.7,
    sunDirection: [0.55, 0.75, 0.35], // hacia dónde está el sol (no hace falta normalizar)
    hemiSky: 0xdcefff,
    hemiGround: 0x6b7f3c,
    hemiIntensity: 1.35,
    exposure: 1.05,
  },

  water: {
    shallow: 0x3fd0c4,
    deep: 0x1a6aa8,
  },

  terrain: {
    grass: 0x8cc650,
    grassDark: 0x6aa93d,
    dirt: 0x9a7247,
    sand: 0xead9a3,
    wetSand: 0xc9b47f,
    rock: 0x8e8b84,
  },

  // Soportes bajo el recorrido (prompt 13): roca en estratos y madera de estructura
  supports: {
    rock: [0xc2a98a, 0xa88f72, 0xd1bb9c, 0x957c63, 0xb49c80], // estratos de arenisca
    crack: 0x6b5644, // grietas
    ledge: 0x6fbf4a, // hierba de la cornisa
    wood: 0x9c6b3f, // tinte de la madera (más oscura que la baranda)
  },

  // Decoración: cuántos de cada tipo con la calidad más alta (la calidad elige una fracción)
  decoration: {
    pine: { count: 20, colors: [0x2f7d3b, 0x3a8f45, 0x2a6b36] },
    roundTree: { count: 55, colors: [0x4caf50, 0x6cc04a, 0x8bc34a, 0x3e9d4a] },
    bush: { count: 95, colors: [0x4e9f3d, 0x5fb34a, 0x3f8a36] },
    rock: { count: 45, colors: [0x9a968e, 0x85827c, 0xaaa59b] },
    borderRock: { count: 70 },
    flower: { count: 420, colors: [0xff5d73, 0xffd23f, 0xffffff, 0xb388ff, 0xff9f1c, 0x7fb3ff] },
    grassTuft: { count: 420, colors: [0x86d457, 0x93dc5f, 0x7cc84c] },
    // Prompt 15: decoración del castillo (aquí no hay)
    tower: { count: 0 },
    banner: { count: 0 },
    barrel: { count: 0 },
    crate: { count: 0 },
    // Prompt 18a: animales por los prados
    sheep: { count: 22, colors: [0xffffff, 0xf1ece0, 0xd9d2c4] },
    cow: { count: 9, colors: [0xffffff, 0x9a6440, 0x4a403a] },
  },

  // amount: fracción de las nubes de la calidad que se dibujan (0 = ninguna)
  clouds: { color: 0xffffff, amount: 1 },

  // Recinto de muros altos alrededor del hoyo (prompt 15, solo las mazmorras): null = sin recinto
  enclosure: null,

  // Prompt 17a: ayudas para ver en la oscuridad (ver mazmorras.js). Aquí, apagadas: se ve como siempre
  visibility: { ballGlow: 0, ballHalo: 0, ringOpacity: 0.7, arrowGlow: 0, edges: null, torchPools: 0, obstacleGlow: 0 },
};
