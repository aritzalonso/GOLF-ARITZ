// Nombre del resultado de un hoyo según los golpes y el par (tabla del golf real).
// "Hoyo en uno" tiene prioridad sobre todo lo demás.

const TERMS_BY_DIFFERENCE = {
  '-4': 'Cóndor',
  '-3': 'Albatros',
  '-2': 'Eagle',
  '-1': 'Birdie',
  0: 'Par',
  1: 'Bogey',
  2: 'Doble bogey',
  3: 'Triple bogey',
};

export function scoreTerm(strokes, par) {
  if (strokes === 1) return 'Hoyo en uno';
  const difference = strokes - par;
  if (difference in TERMS_BY_DIFFERENCE) return TERMS_BY_DIFFERENCE[difference];
  // Más allá de la tabla: "+4", "+5"… (o "-5" en hoyos de par muy alto)
  return difference > 0 ? `+${difference}` : String(difference);
}
