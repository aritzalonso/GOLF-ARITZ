// Tema "cueva" (prompt 22b, Las Cascadas hoyo 5): el pasadizo tras la cascada. Copia de cascadas.js con
// el cielo y la niebla oscuros y verdosos (niebla cerca), luz tenue, roca gris oscura, agua turquesa
// apagada, sin árboles ni nubes ni mar, un recinto de roca con antorchas y las ayudas de visibilidad de
// las mazmorras (bola con brillo y halo, bordes ámbar). Solo lo usa cascadas5.
// Tiene TODAS las claves de pradera.js (npm run check:themes lo comprueba).

export default {
  name: 'cueva',

  // Tarjeta del recorrido en la sala (prompt 15): color e icono (nombre de client/ui/icons.js)
  card: { color: '#2a8f94', icon: 'drop' },

  course: {
    grassLight: 0x5a9a58, // césped húmedo y oscuro
    grassDark: 0x437c46,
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
  stone: { light: 0x7d8683, dark: 0x4f5755, mortar: 0x2c3230, moss: 0x4a7a40 }, // piedra de río con musgo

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
    zenith: 0x06100f,
    horizon: 0x0f2423, // también es el color de la niebla
    sun: 0x0f2423,
  },

  fog: { near: 12, far: 58 },

  light: {
    sunColor: 0xa8e6dc,
    sunIntensity: 1.5,
    sunDirection: [0.55, 0.75, 0.35], // hacia dónde está el sol (no hace falta normalizar)
    hemiSky: 0x7fb9b2,
    hemiGround: 0x2b3a35,
    hemiIntensity: 0.9,
    exposure: 1.0,
  },

  water: {
    shallow: 0x2fa8a0, // turquesa apagado
    deep: 0x0b4a5a,
  },

  terrain: {
    grass: 0x3f7a45,
    grassDark: 0x2f6038,
    dirt: 0x4f4034,
    sand: 0x8f8668,
    wetSand: 0x6e664f,
    rock: 0x5f6663,
  },

  // Soportes bajo el recorrido (prompt 13): roca en estratos y madera de estructura
  supports: {
    rock: [0x6f7773, 0x5c635f, 0x7d8580, 0x4f5652, 0x666d69], // roca oscura de cueva
    crack: 0x4f5550, // grietas
    ledge: 0x5fae4a, // musgo de la cornisa
    wood: 0x7a5a3c, // tinte de la madera
  },

  // Decoración: cuántos de cada tipo con la calidad más alta (la calidad elige una fracción)
  decoration: {
    pine: { count: 0 }, // bosque de pinos
    roundTree: { count: 0 },
    bush: { count: 0 },
    rock: { count: 40, colors: [0x6f7773, 0x5c635f, 0x7d8580] },
    borderRock: { count: 90 },
    flower: { count: 0 },
    grassTuft: { count: 0 },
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
  clouds: { color: 0x000000, amount: 0 },

  // Recinto de muros altos alrededor del hoyo (prompt 15, solo las mazmorras): null = sin recinto
  enclosure: { height: 7, margin: 4, torchEvery: 6 },

  // Prompt 17a: ayudas para ver en la oscuridad (ver mazmorras.js): aquí, encendidas
  visibility: { ballGlow: 0.35, ballHalo: 0.55, ringOpacity: 1, arrowGlow: 0.6, edges: 0xd9a040, torchPools: 1, obstacleGlow: 0.15 },
};
