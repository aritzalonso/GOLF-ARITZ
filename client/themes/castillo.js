// Tema "castillo" (prompt 15): exterior de una fortaleza medieval al atardecer. Piedra gris cálida,
// madera oscura, estandartes rojos y azules, cielo de tarde (cenit azul violeta y horizonte
// melocotón) y un foso de agua verdosa. Lo usan "La Fortaleza" y parte de "El Torneo".
// Tiene TODAS las claves de pradera.js (npm run check:themes lo comprueba).

export default {
  name: 'castillo',

  card: { color: '#9fb4cc', icon: 'castle' },

  course: {
    grassLight: 0x8cc45c, // césped algo más seco que el de la pradera
    grassDark: 0x74ad48,
    wall: 0x7a5232, // madera oscura (paredes de madera, soportes)
    wallGrain: 0x4e321c,
    wallCap: 0xe8dcc5,
    base: 0x8a7660, // borde: tierra con piedra
    baseDark: 0x5e4d3c,
    baseStone: 0xb0a898,
    cup: 0x262626,
    ring: 0xffffff,
    tube: 0xd6ecff,
    tubeRing: 0xe6b84a,
    flagPole: [0xb8322f, 0xf2e8d5],
    flagCloth: 0xe6b84a, // banderín dorado con el número en azul
    flagNumber: 0x2f4f9e,
    mat: 0x2f4f9e, // alfombrilla de salida azul con borde dorado
    matBorder: 0xe6b84a,
    marker: 0xb8322f,
    planks: 0x6b4a2e,
    planksGrain: 0x45301c,
    rope: 0xcdb48a,
    chain: 0x5d646c,
  },

  stone: { light: 0xbcb19f, dark: 0x857b6d, mortar: 0x5e564c, moss: 0x7f8f4a },

  carpet: { base: 0xa8232c, pattern: 0xe6b84a },

  obstacles: {
    muro: 0xe8dcc5,
    tejado: 0x2f4f9e, // tejados azules
    madera: 0x7a5232,
    aspa: 0xf2e8d5,
    metal: 0x8a939c,
    acento: 0xe6b84a, // remates dorados
    peligro: 0xffc43d,
    peligroOscuro: 0x2b2b2b,
    rojo: 0xb8322f,
    blanco: 0xf2e8d5,
    plataforma: 0x7a5232,
    ventana: 0x9fd3ff,
    tallo: 0xf3e9d2,
    sombrero: 0xb8322f,
    lunares: 0xffffff,
    trampolin: 0xff5d73,
    ventilador: 0x5f8fd0,
    aspaVentilador: 0xf2f2f2,
    portalMarco: 0x8e5bd6,
    piedra: 0x9c9385,
    tubo: 0x3a3f47,
    hierro: 0x4a4f57,
    cadena: 0x5d646c,
    sillar: 0xbcb19f,
    maderaOscura: 0x5e4026,
    hoja: 0xc9d1d9,
    runa: 0xffb347, // runas de los portales (prompt 17b): brillan solas
    paja: 0xe3bb52, // balas de paja (prompt 16b)
    cuerdaPaja: 0x7a5a30,
    // Prompt 22a: tronco y hoja que flotan, piedras de la corriente
    corteza: 0x6b4a2f,
    anillo: 0xd9b98a,
    nenufar: 0x3f9b4a,
    flor: 0xff8fb1,
    roca: 0x8b8a84,
  },

  sky: {
    zenith: 0x5a6fb5, // azul violeta
    horizon: 0xf6c49a, // melocotón (también la niebla)
    sun: 0xffd9a0,
  },

  fog: { near: 50, far: 240 },

  light: {
    sunColor: 0xffd2a0, // sol bajo de la tarde, anaranjado
    sunIntensity: 2.5,
    sunDirection: [-0.6, 0.38, 0.45],
    hemiSky: 0xd8d0f0,
    hemiGround: 0x6b6a3f,
    hemiIntensity: 1.2,
    exposure: 1.05,
  },

  // Foso de agua verdosa
  water: {
    shallow: 0x6fa37a,
    deep: 0x2c4a3a,
  },

  terrain: {
    grass: 0x8fb35a,
    grassDark: 0x7a9e48,
    dirt: 0x9a7a52,
    sand: 0xd9c69a,
    wetSand: 0xb5a27a,
    rock: 0x8f8a82,
  },

  supports: {
    rock: [0xb3aa9b, 0x9c9385, 0xc2b9aa, 0x8e8578, 0xa79e90], // roca gris cálida
    crack: 0x5e554a,
    ledge: 0x7fa94a,
    wood: 0x5e4026,
  },

  decoration: {
    pine: { count: 30, colors: [0x2f6b3b, 0x3a7d45, 0x2a5e36] },
    roundTree: { count: 22, colors: [0x5a9e45, 0x6fae4a, 0x87b04a] },
    bush: { count: 50, colors: [0x55913d, 0x63a14a, 0x4a7f36] },
    rock: { count: 40, colors: [0xa39b8e, 0x8f877b, 0xb3ab9e] },
    borderRock: { count: 60 },
    flower: { count: 120, colors: [0xffd23f, 0xffffff, 0xe6b84a] },
    grassTuft: { count: 300, colors: [0x93b85a, 0x9fc062, 0x86a94f] },
    tower: { count: 6, colors: [0xffffff, 0xf0e6d8] },
    banner: { count: 16, colors: [0xb8322f, 0x2f4f9e] },
    barrel: { count: 8, colors: [0xffffff, 0xe8d9c0] },
    crate: { count: 6, colors: [0xffffff, 0xe0cfb0] },
    // Prompt 18a: animales del Valle de los Molinos (aquí no hay)
    sheep: { count: 0 },
    cow: { count: 0 },
  },

  clouds: { color: 0xffe8d6, amount: 0.6 },

  enclosure: null,

  // Prompt 17a: ayudas para ver en la oscuridad (ver mazmorras.js). Aquí, apagadas: se ve como siempre
  visibility: { ballGlow: 0, ballHalo: 0, ringOpacity: 0.7, arrowGlow: 0, edges: null, torchPools: 0, obstacleGlow: 0 },
};
