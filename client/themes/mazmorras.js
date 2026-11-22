// Tema "mazmorras" (prompt 15): el interior del castillo. SIN TECHO (la cámara chocaría con él): el
// hoyo queda rodeado de muros altos con antorchas (enclosure) y por encima solo hay oscuridad. El
// cielo y la niebla son casi negros y cálidos, así lo que queda lejos o arriba se pierde en lo oscuro
// y parece un sótano. Piedra húmeda con musgo, agua oscura y luz anaranjada, como de antorchas.
// Lo usan "Las Mazmorras" y parte de "El Torneo".
// Tiene TODAS las claves de pradera.js (npm run check:themes lo comprueba).

export default {
  name: 'mazmorras',

  card: { color: '#a97be0', icon: 'torch' },

  course: {
    grassLight: 0x5f8f45, // si un hoyo usa césped aquí, es musgoso y oscuro
    grassDark: 0x4f7d3a,
    wall: 0x6b4a2e,
    wallGrain: 0x45301c,
    wallCap: 0xb9a98c,
    base: 0x4a3d33,
    baseDark: 0x2e251e,
    baseStone: 0x6d665c,
    cup: 0x1a1a1a,
    ring: 0xe8dcc5,
    tube: 0xcfe0e8,
    tubeRing: 0xd98a3a,
    flagPole: [0x7a1f1f, 0xd9c9a3],
    flagCloth: 0xc9a227,
    flagNumber: 0x2a1a0e,
    mat: 0x5a1e1e,
    matBorder: 0xd9b45a,
    marker: 0xe07a2e,
    planks: 0x5b3d24,
    planksGrain: 0x3a2614,
    rope: 0xb59a6a,
    chain: 0x4b5058,
  },

  // Piedra húmeda: gris verdosa, con musgo en las juntas
  stone: { light: 0x868a80, dark: 0x4b4f49, mortar: 0x2c2e2a, moss: 0x4f6b3a },

  carpet: { base: 0x7a1a22, pattern: 0xc9a227 },

  obstacles: {
    muro: 0x8a857b,
    tejado: 0x5a3a2a,
    madera: 0x6b4a2e,
    aspa: 0xcbbd9e,
    metal: 0x6e757c,
    acento: 0xe07a2e,
    peligro: 0xd9a33a,
    peligroOscuro: 0x1a1512,
    rojo: 0x8e2323,
    blanco: 0xd9cfbd,
    plataforma: 0x6b4a2e,
    ventana: 0xffb35a, // ventanas con luz dentro
    tallo: 0xc9bda5,
    sombrero: 0x8e2323,
    lunares: 0xe8dcc5,
    trampolin: 0xb84a5a,
    ventilador: 0x5a7a8f,
    aspaVentilador: 0xbfbfbf,
    portalMarco: 0x7a4fb8,
    piedra: 0x6b6a62,
    tubo: 0x2a2d33,
    hierro: 0x6a7078, // prompt 17a: más claros que en el 15, para que se lean a oscuras
    cadena: 0x6e747c,
    sillar: 0x868a80,
    maderaOscura: 0x4a3220,
    hoja: 0xdde4ec,
    runa: 0xffb347, // runas de los portales (prompt 17b): brillan solas
    paja: 0xb89a4a, // balas de paja (prompt 16b)
    cuerdaPaja: 0x5e4626,
    // Prompt 22a: tronco y hoja que flotan, piedras de la corriente
    corteza: 0x4e3826,
    anillo: 0xd9b98a,
    nenufar: 0x2f6e3a,
    flor: 0xff8fb1,
    roca: 0x5c5a55,
  },

  // Cielo y niebla del mismo color casi negro: no se ve dónde acaba nada. El "sol" también, para que
  // no se vea ningún disco brillante arriba
  sky: {
    zenith: 0x0b0807,
    horizon: 0x1d1410,
    sun: 0x1d1410,
  },

  fog: { near: 10, far: 46 },

  // La luz que llega, cálida y de arriba (sombras cortas), como si viniera de las antorchas
  light: {
    sunColor: 0xffb070,
    sunIntensity: 1.7,
    sunDirection: [0.3, 0.9, 0.2],
    hemiSky: 0x6a4a35,
    hemiGround: 0x1a120c,
    hemiIntensity: 1.0,
    exposure: 1.15,
  },

  water: {
    shallow: 0x2f5a52,
    deep: 0x0e1f1c,
  },

  // El "terreno" es el suelo de la mazmorra: losas oscuras
  terrain: {
    grass: 0x3a3530,
    grassDark: 0x2e2a26,
    dirt: 0x3f3328,
    sand: 0x4a4238,
    wetSand: 0x332d27,
    rock: 0x55504a,
  },

  supports: {
    rock: [0x6b6860, 0x5c5951, 0x77746b, 0x524f48, 0x66625a],
    crack: 0x2a2724,
    ledge: 0x4f6b3a, // musgo
    wood: 0x5b3d24,
  },

  decoration: {
    pine: { count: 0 },
    roundTree: { count: 0 },
    bush: { count: 0 },
    rock: { count: 40, colors: [0x5c5951, 0x4b4842, 0x6b6860] },
    borderRock: { count: 60 },
    flower: { count: 0 },
    grassTuft: { count: 60, colors: [0x3e5a30, 0x4a6638] }, // matas de musgo
    tower: { count: 0 },
    banner: { count: 8, colors: [0x8e2323, 0x2f3f7a] },
    barrel: { count: 18, colors: [0xd9c9b0, 0xbfae95] },
    crate: { count: 14, colors: [0xd9c9b0, 0xbfae95] },
    // Prompt 18a: animales del Valle de los Molinos (aquí no hay)
    sheep: { count: 0 },
    cow: { count: 0 },
  },

  clouds: { color: 0x000000, amount: 0 },

  // Muros altos alrededor del hoyo (margin m de los límites del recorrido) con una antorcha cada
  // torchEvery metros
  enclosure: { height: 7, margin: 4, torchEvery: 5 },

  // Prompt 17a: ayudas para ver en la oscuridad.
  // - ballGlow: brillo propio de la bola, de su color (0 = ninguno);
  // - ballHalo: halo suave de su color alrededor de la bola;
  // - ringOpacity: opacidad del anillo de "lista";
  // - arrowGlow: contorno brillante bajo los chevrones de la flecha de apuntar;
  // - edges: color de los bordes peligrosos (caídas, huecos, pasarelas…); null = no se dibujan;
  // - torchPools: charcos de luz en el suelo bajo las antorchas del hoyo;
  // - obstacleGlow: brillo extra del hierro, las cadenas y las hojas de los obstáculos
  visibility: { ballGlow: 0.35, ballHalo: 0.55, ringOpacity: 1, arrowGlow: 0.6, edges: 0xd9a040, torchPools: 1, obstacleGlow: 0.15 },
};
