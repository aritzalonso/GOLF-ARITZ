// Medidor de un golpe (o de una caída): lo que ha hecho la bola desde que empezó a moverse.
// La física lo actualiza en cada paso fijo (1/120 s), así que mide lo mismo en el servidor que en
// los scripts de Node.
//
// - distance:  distancia total recorrida (la suma de todos los trocitos de camino)
// - straight:  distancia en línea recta, en horizontal, desde el punto de salida
// - maxHeight: altura máxima por encima del punto de salida
// - airTime:   tiempo en el aire (sin tocar nada) en tramos de al menos MIN_AIR_TIME
// - bounces:   botes: veces que despega tras un toque breve (no cuenta despegar tras rodar,
//              por ejemplo al salir de una rampa, ni los microsaltos de menos de MIN_AIR_TIME)
// - time:      segundos desde el golpe; al terminar, tiempo hasta pararse (o embocar, o salir)
// - end:       null mientras se mueve; 'parada', 'embocada' o 'fuera' al terminar

const MIN_AIR_TIME = 0.025; // un "vuelo" más corto no cuenta (separaciones de un paso al rodar)
const MAX_TOUCH_TIME = 0.05; // un toque más corto que esto antes de despegar = bote

export function createShotStats(start) {
  const stats = { distance: 0, straight: 0, maxHeight: 0, airTime: 0, bounces: 0, time: 0, end: null };
  let last = { x: start.x, y: start.y, z: start.z };
  let airRun = 0; // tiempo seguido sin tocar nada
  let touchRun = 0; // tiempo seguido tocando algo (los microsaltos no lo cortan)
  let touchedBefore = false; // si ha tocado algo desde que empezó
  let takeoffTouch = 0; // cuánto duró el toque justo antes de despegar

  function update(position, touching, dt) {
    if (stats.end) return;
    stats.time += dt;
    stats.distance += Math.hypot(position.x - last.x, position.y - last.y, position.z - last.z);
    stats.straight = Math.hypot(position.x - start.x, position.z - start.z);
    stats.maxHeight = Math.max(stats.maxHeight, position.y - start.y);
    last = { x: position.x, y: position.y, z: position.z };

    if (touching) {
      if (airRun >= MIN_AIR_TIME) {
        stats.airTime += airRun; // acaba un vuelo de verdad
        touchRun = 0;
      } else {
        touchRun += airRun; // microsalto: sigue contando como el mismo toque
      }
      airRun = 0;
      touchRun += dt;
      touchedBefore = true;
      return;
    }

    if (airRun === 0) takeoffTouch = touchRun;
    const wasShort = airRun < MIN_AIR_TIME;
    airRun += dt;
    // Justo al pasar MIN_AIR_TIME en el aire: ¿era un bote (toque breve) o un despegue tras rodar?
    if (wasShort && airRun >= MIN_AIR_TIME && touchedBefore && takeoffTouch < MAX_TOUCH_TIME) stats.bounces++;
  }

  function finish(end) {
    if (stats.end) return;
    if (airRun >= MIN_AIR_TIME) stats.airTime += airRun;
    airRun = 0;
    stats.end = end;
  }

  return { update, finish, result: () => ({ ...stats }) };
}
