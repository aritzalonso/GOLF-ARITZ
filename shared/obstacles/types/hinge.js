// Ayudas comunes de los obstáculos con bisagra del castillo (prompt 15): el puente levadizo y la
// trampilla. Los dos giran un tablero alrededor de una bisagra con un ciclo
//   quieto (cerrado) → se abre → quieto (abierto) → se cierra → …
// y los dos van encima de una casilla 'hueco' (sin suelo): cerrados hacen de suelo; abiertos,
// dejan caer la bola.

import { ease } from '../parts.js';

// Fracción abierta (0 = cerrado, 1 = abierto del todo) en el instante t.
// closed / open: segundos quieto en cada posición; move: segundos que tarda en moverse
export function hingeCycle(t, { closed, open, move }) {
  const period = closed + move + open + move;
  let u = ((t % period) + period) % period;
  if (u < closed) return 0;
  if ((u -= closed) < move) return ease(u / move);
  if ((u -= move) < open) return 1;
  return 1 - ease((u - open) / move);
}

// Tablones de madera oscura con dos flejes de hierro, de ancho × fondo, entre y = -thick y 0,
// centrados en (cx, cz). Solo se ven: el colisionador lo pone quien lo usa (una caja)
export function planksDecoration(THREE, addDecoration, body, { width, depth, thick, cx = 0, cz = 0, alongX = false }) {
  const count = Math.max(2, Math.round((alongX ? depth : width) / 0.25));
  for (let i = 0; i < count; i++) {
    const size = alongX ? [width, thick, depth / count - 0.012] : [width / count - 0.012, thick, depth];
    const offset = (i + 0.5) / count - 0.5;
    const at = alongX ? [cx, -thick / 2, cz + offset * depth] : [cx + offset * width, -thick / 2, cz];
    addDecoration(body, { geometry: new THREE.BoxGeometry(...size), at, tag: 'maderaOscura' });
  }
  for (const f of [0.22, 0.78]) {
    const size = alongX ? [0.05, 0.012, depth] : [width, 0.012, 0.05];
    const at = alongX ? [cx - width / 2 + width * f, 0.004, cz] : [cx, 0.004, cz - depth / 2 + depth * f];
    addDecoration(body, { geometry: new THREE.BoxGeometry(...size), at, tag: 'hierro' });
  }
}
