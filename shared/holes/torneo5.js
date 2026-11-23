// El Torneo, hoyo 5: "El mercado". Par 5. Calles estrechas entre puestos con toldos de colores: carros que van y
// vienen, un canal con un carro de transbordo, un tablón estrecho y una puerta de feriante escondida.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = 0…8; n = nivel (0,5 m); ≈ = canal:
//
//   z=-1  [  ][⛩ A ]                                                          callejón con la puerta de feriante A
//   z= 0  [SALIDA n3][ n3 ][CARRO↔][ n3 ][ n3 ][CARRO↔][ n3 ][ n3 ][ PA n3 ]  calle A →
//   z= 1                                                          [rampa ↓ n3→n2]
//   z= 2  [ n2 ][HOYO n2][ n2 ][ n2 ][ n2 ][≈ CARRO ≈][≈][ n2 ][ n2 ]         calle B ← (el carro de transbordo)
//   z= 3  [ n2 ][ n2 ][ n2 ][ n2 ][ n2 ][tablón][tablón][⛩ B ][ n2 ]          calle C ← (tablones de 1 m)
//
// Camino seguro (par 5; ciclo común de 10 s):
//   1. por la calle A, pasando los dos carros (momento), hasta la esquina PA;
//   2. al sur, hasta la esquina (8, 2) (paja);
//   3. al oeste: al carro de transbordo cuando está en este lado (momento): cruza el canal;
//   4. desde el carro, por la plaza, cerca del hoyo; 5. putt.
// Camino alternativo (5): de la esquina (8, 3) por los tablones de la calle C, sin esperar a nadie (puntería).
// Atajo: desde la salida, al nordeste por la puerta de feriante A del callejón (±4°): sale por la B, al otro lado
// de la ciudad, y cruza los tablones hacia la plaza: 3 golpes.

const N2 = 2;
const N3 = 3;
const CALLE = { aspecto: 'adoquines', material: 'piedra', soportes: 'madera' };
const CARRO = { tipo: 'ariete', aspecto: 'carro', amplitud: 55, periodo: 8 };

export default {
  id: 'torneo5',
  nombre: 'El mercado',
  par: 5,
  tema: 'torneo',
  terreno: { colinas: 1 },
  estiloPared: 'madera',
  piezas: [
    // Calle A (n3) y el callejón de la puerta A
    { tipo: 'salida', x: 0, z: 0, nivel: N3, ...CALLE },
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((x) => ({ tipo: 'suelo', x, z: 0, nivel: N3, ...CALLE })),
    { tipo: 'suelo', x: 1, z: -1, nivel: N3, ...CALLE },
    // Bajada a las calles B y C
    { tipo: 'rampa', x: 8, z: 1, nivel: N2, rot: 0, ...CALLE },
    { tipo: 'suelo', x: 8, z: 2, nivel: N2, material: 'arena', soportes: 'madera' }, // el puesto de arena del mercado: frena
    { tipo: 'suelo', x: 8, z: 3, nivel: N2, ...CALLE },
    // Calle B: el canal con el carro de transbordo (hueco con agua)
    { tipo: 'suelo', x: 7, z: 2, nivel: N2, ...CALLE },
    { tipo: 'hueco', x: 6, z: 2, nivel: N2, fondo: 'agua', abierto: ['S'] },
    { tipo: 'hueco', x: 5, z: 2, nivel: N2, fondo: 'agua', abierto: ['S'] },
    { tipo: 'suelo', x: 4, z: 2, nivel: N2, ...CALLE },
    // Calle C: tablones de 1 m sobre el canal y la puerta de feriante B
    { tipo: 'suelo', x: 7, z: 3, nivel: N2, ...CALLE },
    { tipo: 'pasarela', x: 6, z: 3, nivel: N2, rot: 90, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'pasarela', x: 5, z: 3, nivel: N2, rot: 90, ancho: 0.5, material: 'madera', soportes: 'madera' },
    { tipo: 'suelo', x: 4, z: 3, nivel: N2, ...CALLE },
    // La plaza (n2) y el hoyo
    ...[3, 2, 1, 0, -1, -2].flatMap((x) =>
      [2, 3].map((z) => ({
        tipo: x === -1 && z === 2 ? 'hoyo' : 'suelo',
        x,
        z,
        nivel: N2,
        ...CALLE,
      })),
    ),
  ],
  obstaculos: [
    // Carros de la calle A (periodo 5 s: dos pasadas por ciclo)
    { ...CARRO, x: 3, z: 0, nivel: N3, rot: 90, desfase: 0 },
    // El carro de transbordo: va de (6, 2) a (5, 2) en 2,3 s y espera 2,7 s en cada orilla
    { tipo: 'plataforma', aspecto: 'carro', x: 6, z: 2, nivel: N2, destino: { x: -1, z: 0, nivel: 0 }, duracion: 2.3, pausa: 2.7, material: 'arena', barandas: ['N', 'S'] },
    // Las dos puertas de feriante: la bola que entra por A sale por B
    { tipo: 'teletransporte', aspecto: 'feria', nombre: 'a', destino: 'b', x: 1, z: -1, nivel: N3, rot: 0 },
    { tipo: 'teletransporte', aspecto: 'feria', nombre: 'b', destino: '', x: 4, z: 3, nivel: N2, rot: 270 },
    // Topes de paja
    { tipo: 'paja', x: 8.39, z: 0, nivel: N3, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
    { tipo: 'paja', x: 8, z: 3.39, nivel: N2, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
    { tipo: 'paja', x: -2.39, z: 2, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
    { tipo: 'paja', x: -2.39, z: 3, nivel: N2, rot: 90, largo: 1.8, fondo: 0.45, alto: 0.9, aspecto: 'valla' },
  ],
  decoracion: [
    // Los puestos del mercado, con toldos de colores, a los dos lados de las calles; tiendas, banderines y barriles
    { tipo: 'puesto', x: 2, z: -1.55, rot: 0, color: 0, y: 1.5 },
    { tipo: 'puesto', x: 4.4, z: -1.55, rot: 0, color: 2, y: 1.5 },
    { tipo: 'puesto', x: 6.8, z: -1.55, rot: 0, color: 1, y: 1.5 },
    { tipo: 'tienda', x: 3.4, z: -3, rot: 8, color: 3, escala: 1.2, y: 1.5 },
    { tipo: 'tienda', x: 6.8, z: -3.2, rot: -10, color: 0, y: 1.5 },
    { tipo: 'banderin', x: 2.4, z: -0.85, rot: 0, y: 1.5 },
    { tipo: 'banderin', x: 5.2, z: -0.85, rot: 0, y: 1.5 },
    { tipo: 'banderin', x: 6, z: 4.8, rot: 0, y: 0.3 },
    { tipo: 'puesto', x: 5, z: 4.9, rot: 180, color: 3, y: 0.3 },
    { tipo: 'puesto', x: 2.6, z: 4.9, rot: 180, color: 1, y: 0.3 },
    { tipo: 'tienda', x: 0.4, z: 5.4, rot: 5, color: 2, y: 0.3 },
    { tipo: 'tienda', x: 8.6, z: 5, rot: -8, color: 0, y: 0.3 },
    { tipo: 'barril', x: 9.7, z: 0.5, y: 1.5 },
    { tipo: 'barril', x: 9.9, z: 1.3, y: 0.3 },
    { tipo: 'escudo', x: -0.9, z: 1, rot: 90, color: 1, y: 1.5 },
    { tipo: 'estandarte', x: -0.8, z: -0.8, y: 1.5, color: 0 },
    { tipo: 'estandarte', x: 9.6, z: -0.7, y: 1.5, color: 3 },
    { tipo: 'lanza', x: 8.9, z: 3.8, y: 0.3 },
    // Las gradas del fondo, con público, y el castillo
    { tipo: 'gradas', x: 1, z: 6.3, rot: 180, y: 0.1 },
    { tipo: 'torre', x: 5, z: 9, escala: 2.6 },
    { tipo: 'torre', x: -3.4, z: 2, escala: 2.1 },
  ],
  rutaPrueba: [
    { angulo: 90, velocidad: 9, momento: { periodo: 8, desde: 0.8, hasta: 1.6 } },
    { angulo: 180, velocidad: 3 },
    { angulo: 270, velocidad: 6, momento: { periodo: 10, desde: 0.3, hasta: 1.3 } },
    { angulo: 270, velocidad: 5, momento: { periodo: 10, desde: 5, hasta: 6 } },
    { objetivo: 'hoyo' },
  ],
  rutaAlternativa: [
    { angulo: 90, velocidad: 9, momento: { periodo: 8, desde: 0.8, hasta: 1.6 } },
    { angulo: 180, velocidad: 7 },
    { objetivo: { x: 5, z: 3 }, velocidad: 6.5 },
    { objetivo: 'hoyo' },
    { objetivo: 'hoyo' },
  ],
  rutaAtajo: [
    { angulo: 50, velocidad: 4 },
    { objetivo: 'hoyo', velocidad: 4 },
    { objetivo: 'hoyo' },
  ],
  camara: [
    { x: -1, z: 2, nivel: N2 },
    { x: 8, z: 3, nivel: N2 },
    { x: 8, z: 1, nivel: N2 },
    { x: 8, z: 0, nivel: N3 },
    { x: 4, z: 0, nivel: N3 },
    { x: 0, z: 0, nivel: N3 },
  ],
};
