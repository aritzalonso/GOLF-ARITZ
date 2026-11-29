// Pruebas de los premios (prompt 25, npm run test:awards): módulo puro, en Node, sin servidor.
//   - hoyo en uno → aureola; atajo → medalla (con y sin rutaAtajo);
//   - ganar la partida → corona (no si juegas solo); último → bufón (no si empatas en último ni si todos empatan);
//   - bajo par en un recorrido completo → estela dorada (no si faltó algún hoyo);
//   - el catálogo: ids válidos e inválidos, premios bloqueados, azar solo entre lo desbloqueado.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { awardsForHole, awardsForMatch, isShortcut } from '../shared/awards.js';
import { COSMETICS, validateCosmetics, missingAward, randomCosmetics, findCosmetic, AWARD_NAMES } from '../shared/cosmetics.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// --- Premios de un hoyo ---
const ruta4 = [{}, {}, {}, {}]; // camino seguro de 4 golpes
const atajo2 = [{}, {}]; // atajo de 2
check('Hoyo en uno → aureola (y medalla si el hoyo tiene atajo)', same(awardsForHole({ term: 'Hoyo en uno', strokes: 1, rutaPrueba: ruta4, rutaAtajo: atajo2 }), ['aureola', 'medalla']));
check('Hoyo en uno en un hoyo sin atajo → solo aureola', same(awardsForHole({ term: 'Hoyo en uno', strokes: 1, rutaPrueba: ruta4 }), ['aureola']));
check('Atajo: 2 golpes con camino seguro de 4 → medalla', same(awardsForHole({ term: 'Eagle', strokes: 2, rutaPrueba: ruta4, rutaAtajo: atajo2 }), ['medalla']));
check('Camino seguro (4 golpes) → ningún premio', awardsForHole({ term: 'Par', strokes: 4, rutaPrueba: ruta4, rutaAtajo: atajo2 }).length === 0);
check('Más golpes que el atajo declarado (3 de 2) → no es atajo', !isShortcut({ strokes: 3, rutaPrueba: ruta4, rutaAtajo: atajo2 }));
check('Hoyo sin atajo declarado → nunca medalla', awardsForHole({ term: 'Eagle', strokes: 2, rutaPrueba: ruta4 }).length === 0);
check('Datos raros no rompen nada', awardsForHole({}).length === 0 && !isShortcut({ strokes: 'x', rutaPrueba: 5, rutaAtajo: null }));

// --- Premios de la partida ---
const table = (...rows) => rows.map(([id, total, diferencia, posicion]) => ({ id, total, diferencia, posicion }));
check('Ganar la partida → corona', awardsForMatch({ clasificacion: table(['p1', 20, 2, 1], ['p2', 25, 7, 2], ['p3', 30, 12, 3]), myId: 'p1' }).includes('corona'));
check('Empatar en primer puesto → corona para los dos', awardsForMatch({ clasificacion: table(['p1', 20, 2, 1], ['p2', 20, 2, 1]), myId: 'p2' }).includes('corona'));
check('Jugando solo no se gana la corona ni el bufón', awardsForMatch({ clasificacion: table(['p1', 20, 2, 1]), myId: 'p1' }).length === 0);
check('Quedar el último → bufón (y no corona)', same(awardsForMatch({ clasificacion: table(['p1', 20, 2, 1], ['p2', 25, 7, 2], ['p3', 30, 12, 3]), myId: 'p3' }), ['bufon']));
check('Empatar en último → sin bufón', !awardsForMatch({ clasificacion: table(['p1', 20, 2, 1], ['p2', 30, 12, 2], ['p3', 30, 12, 2]), myId: 'p3' }).includes('bufon'));
check('Todos empatados → sin bufón', !awardsForMatch({ clasificacion: table(['p1', 20, 2, 1], ['p2', 20, 2, 1]), myId: 'p1' }).includes('bufon'));
check('Bajo par en un recorrido completo → estela dorada', awardsForMatch({ clasificacion: table(['p1', 24, -3, 1], ['p2', 30, 3, 2]), myId: 'p1' }).includes('estelaDorada'));
check('Justo en el par → sin estela dorada', !awardsForMatch({ clasificacion: table(['p1', 27, 0, 1], ['p2', 30, 3, 2]), myId: 'p1' }).includes('estelaDorada'));
check('Bajo par pero sin jugar todos los hoyos → sin estela dorada', !awardsForMatch({ clasificacion: table(['p1', 20, -3, 1], ['p2', 30, 3, 2]), myId: 'p1', completo: false }).includes('estelaDorada'));
check('Un jugador que no está en la clasificación → nada', awardsForMatch({ clasificacion: table(['p1', 20, 2, 1]), myId: 'p9' }).length === 0);

// --- Catálogo ---
const counts = Object.fromEntries(Object.entries(COSMETICS).map(([k, v]) => [k, v.length]));
check('Catálogo: 8 dibujos, 14 gorros libres + 4 de premio, 8 estelas libres + 1 de premio', counts.dibujo === 8 && counts.gorro === 18 && counts.estela === 9 && COSMETICS.gorro.filter((c) => !c.bloqueado).length === 14, JSON.stringify(counts));
const all = Object.values(COSMETICS).flat();
check('Los ids no se repiten dentro de cada categoría', Object.values(COSMETICS).every((list) => new Set(list.map((c) => c.id)).size === list.length));
check('Todo premio de un cosmético tiene nombre', all.filter((c) => c.bloqueado).every((c) => AWARD_NAMES[c.bloqueado.premio] && c.bloqueado.texto));
check('Ids válidos aceptados; lo que falta se rellena', validateCosmetics({ gorro: 'mago' }).cosmeticos?.gorro === 'mago' && validateCosmetics({}).cosmeticos?.dibujo === 'lisa');
const bad = [null, 'x', 5, [], { gorro: 'nope' }, { dibujo: 'mago' }, { estela: 'lisa' }, { gorro: '__proto__' }, { gorro: 'constructor' }, { gorro: 7 }, { gorro: {} }, { dibujo: ['lisa'] }];
check('Ids inválidos rechazados', bad.every((d) => !validateCosmetics(d).ok), `${bad.length} casos`);
check('Categorías cruzadas no existen', findCosmetic('gorro', 'rayas') === null && findCosmetic('__proto__', 'lisa') === null && findCosmetic('toString', 'x') === null);
check('Un premio sin desbloquear se detecta', missingAward({ dibujo: 'lisa', gorro: 'corona', estela: 'normal' }, []) === 'corona' && missingAward({ dibujo: 'lisa', gorro: 'corona', estela: 'dorada' }, ['corona']) === 'estelaDorada');
check('Con el premio desbloqueado ya vale; lo raro se ignora', missingAward({ dibujo: 'lisa', gorro: 'corona', estela: 'normal' }, ['corona']) === null && missingAward({ dibujo: 'lisa', gorro: 'corona', estela: 'normal' }, [5, null, '__proto__']) === 'corona');
let seed = 1;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let leaks = 0;
for (let i = 0; i < 300; i++) {
  const r = randomCosmetics([], random);
  if (missingAward(r, []) || !validateCosmetics(r).ok) leaks++;
}
check('"Aleatorio" nunca da un premio sin desbloquear', leaks === 0, '300 intentos');
let sawPrize = false;
for (let i = 0; i < 400 && !sawPrize; i++) sawPrize = randomCosmetics(['corona', 'aureola', 'bufon', 'medalla', 'estelaDorada'], random).gorro.match(/^(corona|aureola|bufon|medalla)$/) !== null;
check('"Aleatorio" sí puede dar un premio desbloqueado', sawPrize);

console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: premios y catálogo');
process.exit(failed ? 1 : 0);
