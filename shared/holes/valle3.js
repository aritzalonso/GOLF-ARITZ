// Valle de los Molinos, hoyo 3: "El gran molino". Par 5. El molino enorme es la pieza central: hay
// que pasar por el túnel de su base cuando las aspas lo permiten… o subir con la noria.
//
// Vista desde arriba (el norte, -Z, queda arriba). Columnas x = -1…3; n = nivel (0,5 m); ≈ = agua:
//
//   z=-8        [verde n1][HOYO n1 ][verde n1]      ← sin pared al norte junto al hoyo
//   z=-7        [verde n1][verde n1][verde n1]
//   z=-6        [caída n2↑][  ≈   ][  n1   ][ ]
//   z=-5        [bajada n3→n2][SALTO ↑ n1][rampa ↑ n0→n1][ ≈ ]
//   z=-4        [bajada n4→n3][rampa ↑ n0→n1][PUENTE][ ≈ ]   ← la balsa del molino
//   z=-3        [acueducto n4][prado de arena][curva-p → ↑]
//   z=-2  [≈ ]  [SALIDA de la noria n4][MOLINO GRANDE: túnel]
//   z=-1  [NORIA][entrada n0][arena: frente del molino]
//   z= 0  [≈ ]             [ n0 ]
//   z= 1                   [SALIDA n0]
//
// Camino seguro, por la base del molino (5 golpes):
//   1. de la salida a la arena del frente del molino;
//   2. por el túnel cuando no pasa un aspa (una cada 3,6 s), hasta la arena del prado de detrás;
//   3. al este: la curva peraltada la deja en el puente (sus barandas bajas la guardan);
//   4. rampa arriba, al verde;
//   5. putt.
// Camino de la noria (5 golpes, sin aspas; `rutaAlternativa`): de la arena, al cangilón de abajo
// cuando la noria está parada; en la parada siguiente el cangilón está arriba, junto al acueducto:
// fuera, y por el acueducto, las bajadas y la caída al verde.
// Atajo arriesgado (3 golpes): desde el prado, recto y fuerte, rampa arriba y salto por encima de la
// balsa, en línea con el hoyo: bien dado, emboca. Corto, al agua; largo, por el borde norte del verde.

const N0 = 0;
const N1 = 1;
const N2 = 2;
const N3 = 3;
const N4 = 4;
const CANAL = { tipo: 'hueco', nivel: N0, fondo: 'agua', profundidad: 0.3 };

export default {
  id: 'valle3',
  nombre: 'El gran molino',
  par: 5,
  tema: 'valle',
  terreno: { colinas: 1.5 },
  piezas: [
    // Salida y la arena del frente del molino
    { tipo: 'salida', x: 1, z: 1, nivel: N0 },
    { tipo: 'suelo', x: 1, z: 0, nivel: N0 },
    { tipo: 'suelo', x: 1, z: -1, nivel: N0, material: 'arena' },
    // El molino grande (obstáculo) sobre su casilla y el prado de detrás
    { tipo: 'suelo', x: 1, z: -2, nivel: N0, pared: ['O'] },
    { tipo: 'suelo', x: 1, z: -3, nivel: N0, material: 'arena', pared: ['O'] },
    // El atajo: rampa (lo flojo vuelve al prado) y rampa de salto sobre la balsa
    { tipo: 'rampa', x: 1, z: -4, nivel: N0 },
    { tipo: 'rampa-salto', x: 1, z: -5, nivel: N1, inclinacion: 'fuerte' },
    { tipo: 'agua', x: 1, z: -6, nivel: N0, abierto: ['S'], pared: ['N', 'E', 'O'] }, // bajo el salto: sin pared al sur
    // Por el este: curva, puente sobre la balsa, rampa y el verde
    { tipo: 'curva-peraltada', x: 2, z: -3, nivel: N0, rot: 180 }, // entra por el O y sale al N
    { tipo: 'puente', x: 2, z: -4, nivel: N0, fondo: 'agua', baranda: 'baja', pared: ['O'] },
    { tipo: 'rampa', x: 2, z: -5, nivel: N0, pared: ['O'] },
    { tipo: 'suelo', x: 2, z: -6, nivel: N1, pared: ['O'] },
    { tipo: 'agua', x: 3, z: -4, nivel: N0 },
    { tipo: 'agua', x: 3, z: -5, nivel: N0, pared: ['O'] },
    // La noria: entrada, el canal (sin suelo, con agua) y la salida arriba
    { tipo: 'suelo', x: 0, z: -1, nivel: N0, pared: ['N'] },
    { ...CANAL, x: -1, z: 0 },
    { ...CANAL, x: -1, z: -1 },
    { ...CANAL, x: -1, z: -2, abierto: ['E'] },
    { tipo: 'suelo', x: 0, z: -2, nivel: N4, abierto: ['O'], pared: ['E', 'S'] }, // salida de la noria (el cangilón llega por el oeste)
    // El acueducto: al norte y abajo al verde
    { tipo: 'suelo', x: 0, z: -3, nivel: N4, pared: ['E'] },
    { tipo: 'rampa', x: 0, z: -4, nivel: N3, rot: 180, pared: ['E'] }, // baja hacia el norte
    { tipo: 'rampa', x: 0, z: -5, nivel: N2, rot: 180, pared: ['E'] },
    { tipo: 'caida', x: 0, z: -6, nivel: N2, pared: ['E'] },
    // El verde
    { tipo: 'suelo', x: 0, z: -7, nivel: N1 },
    { tipo: 'suelo', x: 1, z: -7, nivel: N1, abierto: ['S'] }, // aquí cae el atajo
    { tipo: 'suelo', x: 2, z: -7, nivel: N1 },
    { tipo: 'suelo', x: 0, z: -8, nivel: N1 },
    { tipo: 'hoyo', x: 1, z: -8, nivel: N1, abierto: ['N'] }, // sin pared al norte: el salto que se pasa, cae
    { tipo: 'suelo', x: 2, z: -8, nivel: N1 },
  ],
  obstaculos: [
    { tipo: 'molino-grande', x: 1, z: -2, nivel: N0, velocidad: 0.07 },
    // rot 270: la entrada y la salida quedan al este de la rueda; el cangilón de abajo sube por el norte
    { tipo: 'noria-grande', x: -1, z: -1, nivel: N0, rot: 270, radio: 2, duracion: 2, pausa: 4 },
  ],
  // Decoración (solo se ve): el molino grande ya domina la vista; trigo, vallas, ovejas y dos
  // molinos pequeños al fondo
  decoracion: [
    { tipo: 'campo', x: 4.6, z: -0.8, ancho: 4, largo: 6 },
    { tipo: 'valla', x: 3.4, z: -1, rot: 90, largo: 6 },
    { tipo: 'molino', x: -4.5, z: -8, escala: 0.55, rot: 120 },
    { tipo: 'molino', x: 6.5, z: -9, escala: 0.5, rot: 230 },
    { tipo: 'oveja', x: 3, z: 1.3, rot: 20 },
    { tipo: 'oveja', x: 3.6, z: 0.8, rot: 160 },
    { tipo: 'vaca', x: -3, z: -4, rot: 90, color: 1 },
    { tipo: 'camino', ancho: 1, puntos: [{ x: 1, z: 4 }, { x: 1.2, z: 2.6 }, { x: 1, z: 1.6 }] },
  ],
  rutaPrueba: [
    { angulo: 0, velocidad: 4 }, // a la arena del frente del molino
    // Por el túnel cuando no pasa un aspa (una cada 3,57 s): se queda en la arena del prado
    { angulo: 0, velocidad: 6.5, momento: { periodo: 3.5714, desde: 0.3, hasta: 1.8 } },
    { angulo: 90, velocidad: 6 }, // la curva peraltada la deja en el puente (las barandas bajas la guardan)
    { angulo: 0, velocidad: 5 }, // rampa arriba, al verde
    { objetivo: 'hoyo' },
  ],
  // Camino de la noria (prompt 18a, `rutaAlternativa`: test:holes la juega como la ruta de prueba)
  rutaAlternativa: [
    { angulo: 0, velocidad: 4 },
    // Al cangilón de abajo cuando la noria está parada (para de 2 a 6 s de cada 6; periodo 12 = dos
    // paradas, para que el golpe siguiente sea en la parada de después)
    { objetivo: { x: -1, z: -1 }, velocidad: 5.5, momento: { periodo: 12, desde: 2, hasta: 3 } },
    // En la parada siguiente el cangilón está arriba, junto al acueducto: fuera, al este
    { angulo: 90, velocidad: 4, momento: { periodo: 12, desde: 8.5, hasta: 10 } },
    { angulo: 0, velocidad: 6 }, // acueducto, bajadas y caída al verde
    { objetivo: 'hoyo' },
  ],
  // Atajo: desde el prado, rampa arriba y salto por encima de la balsa: si cae bien, emboca
  rutaAtajo: [
    { angulo: 0, velocidad: 4 },
    { angulo: 0, velocidad: 6.5, momento: { periodo: 3.5714, desde: 0.3, hasta: 1.8 } },
    { angulo: 0, velocidad: 8.1, salto: { nombre: 'Salto de la balsa', zona: { x0: 0, x1: 2, z0: -8, z1: -7, nivel: N1 } } },
  ],
  camara: [
    { x: 1, z: -7, nivel: N1 },
    { x: 2, z: -5, nivel: N0 },
    { x: 2, z: -3, nivel: N0 },
    { x: 1, z: -3, nivel: N0 },
    { x: 1, z: -1, nivel: N0 },
    { x: 1, z: 1, nivel: N0 },
  ],
};
