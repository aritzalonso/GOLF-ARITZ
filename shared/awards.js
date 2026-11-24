// Premios de la personalización (prompt 25): funciones PURAS (sin navegador ni Node) que dicen qué premios se han
// ganado con lo que acaba de pasar. Se guardan en el navegador del jugador (client/awardsStore.js); no hace falta
// que sean a prueba de trampas.
//
//   'aureola'      hacer un hoyo en uno
//   'medalla'      embocar usando un atajo = en menos golpes que el camino seguro (y no más que el atajo declarado)
//   'corona'       ganar una partida (con 2 o más jugadores)
//   'bufon'        quedar el último en una partida (con 2 o más jugadores y sin empatar en el último puesto)
//   'estelaDorada' terminar un recorrido completo por debajo del par

// ¿Ha sido un atajo? Un hoyo con `rutaAtajo`: embocar en menos golpes que `rutaPrueba` (el camino seguro) y como mucho
// los golpes de `rutaAtajo`. Un hoyo en uno también cuenta (si el hoyo tiene atajo declarado)
export function isShortcut({ strokes, rutaPrueba, rutaAtajo }) {
  if (!Array.isArray(rutaPrueba) || !Array.isArray(rutaAtajo) || !(strokes >= 1)) return false;
  return strokes < rutaPrueba.length && strokes <= rutaAtajo.length;
}

// Lo que acaba de pasar en un hoyo: { term, strokes, rutaPrueba?, rutaAtajo? } (term, el de scoreTerm: 'Hoyo en uno'…)
export function awardsForHole({ term, strokes, rutaPrueba, rutaAtajo }) {
  const won = [];
  if (term === 'Hoyo en uno') won.push('aureola');
  if (isShortcut({ strokes, rutaPrueba, rutaAtajo })) won.push('medalla');
  return won;
}

// Al acabar la partida. clasificacion: [{ id, total, diferencia, posicion }] (como la del servidor);
// completo: el jugador jugó TODOS los hoyos (sin hoyos perdidos ni ausencias)
export function awardsForMatch({ clasificacion, myId, completo = true }) {
  const me = clasificacion?.find((row) => row.id === myId);
  if (!me) return [];
  const won = [];
  const many = clasificacion.length >= 2;
  if (many && me.posicion === 1) won.push('corona');
  const last = Math.max(...clasificacion.map((row) => row.posicion));
  const inLast = clasificacion.filter((row) => row.posicion === last).length;
  if (many && me.posicion === last && inLast === 1 && last > 1) won.push('bufon');
  if (completo && me.diferencia < 0) won.push('estelaDorada');
  return won;
}
