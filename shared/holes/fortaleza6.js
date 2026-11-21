// La Fortaleza, hoyo 6: "El asalto final". Par 5, el más largo y difícil del recorrido: un asedio.
// Desde el campamento, fuera del castillo, hasta lo alto de la torre del homenaje, cruzando el foso y
// dos murallas.
//
// Vista desde arriba (el norte, -Z, queda arriba). n = nivel (0,5 m); ▓ = lienzo de muralla:
//
//   z=-9  [▓][ verde n2 ][ verde ][ HOYO ][ verde ]       el patio de la torre (verde)
//   z=-8  [▓][ ▓ ][ ▓ ][ ▓ ][ ▓ ][caída↓ n3→2]             muralla interior y el salto
//   z=-7  [adarve n3][HACHA][ n3 ][HACHA][ n3 ]            adarve interior, con dos hachas
//   z=-6  [rampa↑ n2→3]
//   z=-5  [rampa↑ n1→2]
//   z=-4  [patio n1]
//   z=-3  [▓][TÚNEL + RASTRILLO][▓]                         muralla exterior y su puerta
//   z=-2  [~foso~][puente de cadenas][~foso~]
//   z=-1  [campamento][campamento][pasarela][CATAPULTA◄]    el campamento y la pasarela de asedio
//   z= 0             [SALIDA]
//          x=0        1          2      3       4       5
//
// Camino seguro (par 5): 1. por el puente y el rastrillo abierto, al patio; 2. las dos rampas hasta el
// adarve (la paja de enfrente la para); 3. por el adarve, entre las hachas, hasta la paja del fondo;
// 4. el salto: la caída de 1 m al patio de la torre (si te pasas, te caes por detrás); 5. putt.
// Atajo: por la pasarela de asedio (0,5 m, sin barandilla) a la catapulta, con la boca al oeste: lanza la bola por encima del foso y de las
// DOS murallas hasta el extremo oeste del verde, lejos del hoyo. Hay que entrar por la boca en línea.

const N1 = 1;
const N2 = 2;
const N3 = 3;
const N4 = 4;

const piedra = { material: 'piedra' };
const adoquin = { material: 'piedra', aspecto: 'adoquines' };
const muralla = (x, z, nivel) => ({ tipo: 'muralla', x, z, nivel, material: 'piedra', estiloPared: 'almena' });

// Ciclo común de 6 s: el rastrillo y las hachas van a la par
const RASTRILLO = { tipo: 'puerta', aspecto: 'rastrillo', tiempoAbierta: 3, tiempoCerrada: 1.85, velocidad: 0.8 };

export default {
  id: 'fortaleza6',
  nombre: 'El asalto final',
  par: 5,
  tema: 'castillo',
  estiloPared: 'piedra',
  soportes: 'muralla',
  piezas: [
    // El campamento (césped, fuera del castillo)
    { tipo: 'salida', x: 1, z: 0, nivel: N1, soportes: 'roca' },
    { tipo: 'suelo', x: 0, z: -1, nivel: N1, soportes: 'roca', estiloPared: 'madera' },
    { tipo: 'suelo', x: 1, z: -1, nivel: N1, soportes: 'roca', estiloPared: 'madera' },
    // La pasarela de asedio (0,5 m, sin barandilla) hasta la plataforma de la catapulta
    { tipo: 'pasarela', x: 2, z: -1, nivel: N1, rot: 90, ancho: 0.25, material: 'madera', soportes: 'madera' },
    { tipo: 'suelo', x: 3, z: -1, nivel: N1, soportes: 'madera', estiloPared: 'madera' },
    // El foso y el puente de cadenas (sin barandilla de verdad: si te sales, al agua)
    { tipo: 'hueco', x: 0, z: -2, nivel: N1, fondo: 'agua', abierto: ['E'] },
    { tipo: 'puente', x: 1, z: -2, nivel: N1, baranda: 'cadena' },
    { tipo: 'hueco', x: 2, z: -2, nivel: N1, fondo: 'agua', abierto: ['O', 'S'] },
    // La muralla exterior y su puerta (túnel con rastrillo)
    muralla(-1, -3, 5),
    muralla(0, -3, 5),
    { tipo: 'tunel', x: 1, z: -3, nivel: N1, ...adoquin },
    muralla(2, -3, 5),
    muralla(3, -3, 5),
    // El patio y las dos rampas al adarve
    { tipo: 'suelo', x: 1, z: -4, nivel: N1, ...adoquin },
    { tipo: 'rampa', x: 1, z: -5, nivel: N1, ...adoquin },
    { tipo: 'rampa', x: 1, z: -6, nivel: N2, ...adoquin },
    // El adarve interior, hacia el este
    { tipo: 'suelo', x: 1, z: -7, nivel: N3, ...piedra, estiloPared: 'almena' },
    { tipo: 'suelo', x: 2, z: -7, nivel: N3, ...piedra, estiloPared: 'almena' },
    { tipo: 'suelo', x: 3, z: -7, nivel: N3, ...piedra, estiloPared: 'almena' },
    { tipo: 'suelo', x: 4, z: -7, nivel: N3, ...piedra, estiloPared: 'almena' },
    { tipo: 'suelo', x: 5, z: -7, nivel: N3, ...piedra, estiloPared: 'almena' },
    // La muralla interior y la rampa al verde
    muralla(0, -8, 6),
    muralla(1, -8, 6),
    muralla(2, -8, 6),
    muralla(3, -8, 6),
    muralla(4, -8, 6),
    // El salto: el adarve acaba en una caída de 1 m al patio de la torre (el verde)
    { tipo: 'caida', x: 5, z: -8, nivel: N3, ...piedra, estiloPared: 'almena' },
    // El patio de la torre del homenaje: el verde. Abierto al norte en la casilla de la caída: si te
    // pasas, te caes por detrás
    muralla(1, -9, 6),
    { tipo: 'suelo', x: 2, z: -9, nivel: N2, estiloPared: 'almena' },
    { tipo: 'suelo', x: 3, z: -9, nivel: N2, estiloPared: 'almena' },
    { tipo: 'hoyo', x: 4, z: -9, nivel: N2, estiloPared: 'almena' },
    { tipo: 'suelo', x: 5, z: -9, nivel: N2, estiloPared: 'almena' },
  ],
  obstaculos: [
    { ...RASTRILLO, x: 1, z: -3, nivel: N1 },
    // Balas de paja contra la muralla en lo alto de las rampas (las dianas de los arqueros): paran la
    // bola en seco, así no rebota y baja rodando las rampas
    { tipo: 'paja', x: 1, z: -7.4, nivel: N3, largo: 1.7, fondo: 0.4 },
    { tipo: 'paja', x: 0.95, z: -7.4, nivel: 3.9, largo: 1, fondo: 0.4, rot: -5 },
    { tipo: 'paja', x: 5.4, z: -7, nivel: N3, rot: 90, largo: 1.7, fondo: 0.4 }, // y al fondo del adarve
    // Las hachas del adarve (cruzan el adarve de norte a sur)
    { tipo: 'pendulo', aspecto: 'hacha', x: 2, z: -7, nivel: N3, rot: 90, periodo: 3 },
    { tipo: 'pendulo', aspecto: 'hacha', x: 4, z: -7, nivel: N3, rot: 90, periodo: 3, desfase: 0.75 },
    // La catapulta del campamento, con la boca al oeste (rot 90) y disparando al norte
    { tipo: 'canon', aspecto: 'catapulta', x: 3, z: -1, nivel: N1, rot: 90, angulo: -90, inclinacion: 65, fuerza: 13.7, boca: 0.5, ancho: 1.5 },
  ],
  decoracion: [
    { tipo: 'estandarte', x: 0, z: -3.4, nivel: 5, color: 0 },
    { tipo: 'estandarte', x: 2, z: -3.4, nivel: 5, color: 1 },
    { tipo: 'estandarte', x: 3, z: -9.65, nivel: N2, color: 0 },
    { tipo: 'antorcha', x: 0.4, z: -3.6, nivel: N1 },
    { tipo: 'antorcha', x: 1.6, z: -3.6, nivel: N1 },
    { tipo: 'antorcha', x: 2.4, z: -9.6, nivel: N2 },
    { tipo: 'torre', x: -1, z: -8, escala: 1.1 },
    { tipo: 'torre', x: 4.5, z: -3, escala: 1 },
    { tipo: 'torre', x: 6.5, z: -9.5, escala: 1.2 },
  ],
  // Camino seguro (prompt 16b: cada golpe con una ventana de al menos el 15 %). Rastrillo cada 6 s
  // (abierto de 0 a 3 s), hachas cada 3 s
  rutaPrueba: [
    { angulo: 0, velocidad: 6.5, momento: { periodo: 6, desde: 0, hasta: 1 } }, // puente y rastrillo, al patio
    { angulo: 0, velocidad: 8 }, // rampas arriba hasta la paja del adarve
    { angulo: 90, velocidad: 7, momento: { periodo: 3, desde: 1.6, hasta: 2 } }, // entre las hachas, a la paja del fondo
    // El salto al patio de la torre (más fuerte, por encima de la muralla del fondo)
    { angulo: 0, velocidad: 4.25, salto: { nombre: 'Caída al patio de la torre', zona: { x0: 2, x1: 5, z0: -9, z1: -9, nivel: N2 } } },
    { objetivo: 'hoyo' },
  ],
  // Atajo: al borde del campamento, por la pasarela de asedio a la boca de la catapulta (±3,5°), que la
  // lanza por encima del foso y de las dos murallas hasta el verde; putt
  rutaAtajo: [
    { angulo: 0, velocidad: 2.25 },
    { angulo: 90, velocidad: 5 },
    { objetivo: 'hoyo' },
  ],
  // De la bandera a la salida por el camino principal
  camara: [
    { x: 4, z: -9, nivel: N2 },
    { x: 5, z: -9, nivel: N2 },
    { x: 5, z: -8, nivel: N3 },
    { x: 5, z: -7, nivel: N3 },
    { x: 3, z: -7, nivel: N3 },
    { x: 1, z: -7, nivel: N3 },
    { x: 1, z: -5, nivel: N2 },
    { x: 1, z: -3, nivel: N1 },
    { x: 1, z: -1, nivel: N1 },
    { x: 1, z: 0, nivel: N1 },
  ],
};
