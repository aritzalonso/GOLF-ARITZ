// La partida: máquina de estados, temporizador y marcador.
//
//   sala → cargando → jugando → resultados → (siguiente hoyo…) → final → sala
//   libre: solo desarrollo (cargar el laboratorio o un hoyo suelto), sin tiempo ni marcador.
//
// - cargando: el hoyo se prepara (session.start) y cada cliente avisa 'listo' cuando lo ha
//   construido. Se espera a todos los conectados (como mucho READY_WAIT) y luego viene la
//   presentación (tarjeta y vuelo de cámara en el cliente; dura introDurationMs del hoyo: más en
//   los hoyos largos, ver shared/holes/intro.js).
// - jugando: hasta que todos los conectados acaban (embocado / máximo) o se agota el tiempo; a
//   quien sigue jugando se le apuntan los golpes máximos + 2 (estado 'tiempo').
// - resultados: el marcador unos segundos (el anfitrión puede pasar ya al siguiente).
// - final: clasificación; el anfitrión elige "Jugar otra vez" o "Volver a la sala".
//
// Marcador: marcador[jugador][hoyo] = { golpes, estado, perdido }
//   estado: 'embocado' | 'maximo' | 'tiempo' | 'ausente' (desconectado al acabar) | 'perdido'
//   perdido: no jugó ese hoyo (entró tarde o no había vuelto al empezarlo): se dibuja con "*"
//
// timeScale (solo pruebas) multiplica todos los tiempos (tiempo por hoyo, presentación…).

import { performance } from 'node:perf_hooks';
import { getCourse, isCourseAvailable } from '../shared/courses/index.js';
import { getHole } from '../shared/holes/index.js';
import { introDurationMs } from '../shared/holes/intro.js';

const READY_WAIT_MS = 10000; // espera máxima a que todos construyan el hoyo
const RESULTS_MS = 6000; // marcador entre hoyos
const EMPTY_MS = 5000; // sin nadie conectado tanto tiempo → la partida vuelve a la sala
const TICK_MS = 50;

// session: el hoyo en juego; lobby: jugadores y ajustes
// broadcast(): manda a todos el estado de la partida (y de la sala)
// sendWelcome(id): bienvenida al hoyo para ese jugador
export function createGame({ session, lobby, log = console.log, broadcast, timeScale = 1 }) {
  const now = () => performance.now();
  const ms = (value) => value * timeScale;

  let state = 'sala';
  let course = null; // recorrido de la partida
  let index = 0; // hoyo actual (0, 1, 2…)
  let participants = new Set(); // quién juega el hoyo actual
  let ready = new Set(); // quién ha avisado 'listo'
  let readyDeadline = 0;
  let introEnd = null;
  let holeEnd = null;
  let resultsEnd = null;
  let endReason = null; // 'todos' | 'tiempo' | 'anfitrion' | 'saltado'
  let scores = new Map(); // id → [{ golpes, estado, perdido } | null, …] (uno por hoyo)
  let ranking = null;
  let freeHoleId = null; // hoyo del juego libre
  let emptySince = null;

  const maxStrokes = () => lobby.settings.maxStrokes;
  const missed = (estado) => ({ golpes: maxStrokes() + 2, estado, perdido: estado === 'perdido' });
  const holeConfig = () => ({
    maxStrokes: maxStrokes(),
    resetPenalty: lobby.settings.resetPenalty,
    removeFinished: true,
    ballCollision: lobby.settings.ballCollision, // prompt 20
  });
  const isConnected = (id) => Boolean(lobby.get(id)?.conectado);
  const inMatch = () => ['cargando', 'jugando', 'resultados'].includes(state);

  // --- Partida ---

  // Devuelve false si el recorrido elegido no se puede jugar (no existe o no tiene hoyos): así un
  // recorrido "próximamente" no deja la partida atascada
  function startCourse() {
    const chosen = getCourse(lobby.settings.course);
    if (!chosen || !isCourseAvailable(chosen)) return false;
    course = chosen;
    scores = new Map(lobby.list().map((p) => [p.id, new Array(course.hoyos.length).fill(null)]));
    ranking = null;
    index = 0;
    loadHole();
    return true;
  }

  function loadHole() {
    state = 'cargando';
    participants = new Set(lobby.connected().map((p) => p.id).filter((id) => scores.has(id)));
    ready = new Set();
    readyDeadline = now() + ms(READY_WAIT_MS);
    introEnd = null;
    holeEnd = null;
    resultsEnd = null;
    endReason = null;
    session.start(course.hoyos[index], [...participants], holeConfig());
    log(`Hoyo ${index + 1} de ${course.hoyos.length} (${course.hoyos[index]}).`);
    broadcast();
    for (const player of lobby.connected()) session.sendWelcome(player.id); // también a los espectadores
  }

  function markReady(id) {
    if (state !== 'cargando') return;
    ready.add(id);
  }

  function beginIntro() {
    introEnd = now() + ms(introDurationMs(getHole(course.hoyos[index])));
    broadcast();
  }

  function beginPlay() {
    state = 'jugando';
    holeEnd = now() + ms(lobby.settings.holeTime * 1000);
    broadcast();
  }

  // Termina el hoyo: se apuntan los golpes de todos
  function endHole(reason) {
    for (const id of participants) {
      if (session.status(id) === 'jugando') session.forceTimeout(id); // máximo + 2 (estado 'tiempo')
    }
    for (const [id, row] of scores) {
      if (!participants.has(id) || session.status(id) === null) {
        row[index] = missed('perdido');
        continue;
      }
      const { strokes, status } = session.player(id);
      // Desconectado al acabar sin haber terminado: máximo + 2 como ausente
      const absent = !isConnected(id) && status === 'tiempo';
      row[index] = absent ? missed('ausente') : { golpes: strokes, estado: status, perdido: false };
    }
    state = 'resultados';
    endReason = reason;
    resultsEnd = now() + ms(RESULTS_MS);
    log(`Fin del hoyo ${index + 1} (${reason}).`);
    broadcast();
  }

  function next() {
    if (state !== 'resultados') return;
    if (index + 1 < course.hoyos.length) {
      index++;
      loadHole();
    } else {
      finish();
    }
  }

  function finish() {
    state = 'final';
    ranking = computeRanking();
    session.stop();
    log('Fin de la partida.');
    broadcast();
  }

  // Clasificación por total de golpes; los empates comparten puesto (1, 1, 3…)
  function computeRanking() {
    const pars = course.hoyos.map((id) => getHole(id).par);
    const rows = [...scores].map(([id, row]) => {
      let total = 0;
      let par = 0;
      row.forEach((cell, i) => {
        if (!cell) return;
        total += cell.golpes;
        par += pars[i];
      });
      return { id, total, diferencia: total - par };
    });
    rows.sort((a, b) => a.total - b.total);
    return rows.map((row) => ({ ...row, posicion: 1 + rows.filter((other) => other.total < row.total).length }));
  }

  function backToLobby() {
    state = 'sala';
    session.stop();
    course = null;
    scores = new Map();
    ranking = null;
    participants = new Set();
    broadcast();
  }

  // Desarrollo: un hoyo suelto (o el laboratorio) sin tiempo ni marcador
  function startFree(holeId) {
    state = 'libre';
    freeHoleId = holeId;
    participants = new Set(lobby.connected().map((p) => p.id));
    session.start(holeId, [...participants], {
      maxStrokes: maxStrokes(),
      resetPenalty: lobby.settings.resetPenalty,
      ballCollision: lobby.settings.ballCollision,
    });
    broadcast();
    for (const player of lobby.connected()) session.sendWelcome(player.id);
  }

  // --- Jugadores que entran, vuelven o se van ---

  function onJoin(player, resumed) {
    if (state === 'libre') {
      session.addPlayer(player.id);
      session.sendWelcome(player.id);
      return;
    }
    if (!inMatch()) return; // en la sala o en la pantalla final no hay que hacer nada más
    if (!scores.has(player.id)) {
      // Nuevo a mitad: los hoyos ya jugados cuentan máximo + 2 con asterisco; este lo ve
      const row = new Array(course.hoyos.length).fill(null);
      for (let i = 0; i < index; i++) row[i] = missed('perdido');
      scores.set(player.id, row);
    } else if (resumed && !participants.has(player.id) && state !== 'resultados') {
      // Vuelve uno que no estaba al empezar el hoyo: entra a jugarlo desde la salida
      participants.add(player.id);
      session.addPlayer(player.id);
    }
    broadcast();
    session.sendWelcome(player.id);
  }

  // Se ha ido de verdad (pasó el tiempo de reconexión)
  function onLeave(id) {
    scores.delete(id);
    participants.delete(id);
    ready.delete(id);
    session.removePlayer(id);
    if (state !== 'sala') broadcast();
  }

  // --- Bucle ---

  function tick() {
    const t = now();
    // Sin nadie conectado un rato: la partida vuelve a la sala
    if (state !== 'sala' && lobby.connected().length === 0) {
      emptySince ??= t;
      if (t - emptySince >= EMPTY_MS) {
        log('No queda nadie conectado: vuelta a la sala.');
        backToLobby();
      }
      return;
    }
    emptySince = null;

    if (state === 'cargando') {
      const waitingFor = [...participants].filter((id) => isConnected(id) && !ready.has(id));
      if (introEnd === null && (waitingFor.length === 0 || t >= readyDeadline)) beginIntro();
      else if (introEnd !== null && t >= introEnd) beginPlay();
    } else if (state === 'jugando') {
      const stillPlaying = [...participants].filter((id) => isConnected(id) && session.status(id) === 'jugando');
      if (t >= holeEnd) endHole('tiempo');
      else if (stillPlaying.length === 0) endHole('todos');
    } else if (state === 'resultados' && t >= resultsEnd) {
      next();
    }
  }
  const loop = setInterval(tick, TICK_MS);

  // --- Lo que se envía a todos ---

  function publicState() {
    return {
      estado: state,
      recorrido: course?.id ?? null,
      hoyo: course ? index : null,
      holeId: state === 'libre' ? freeHoleId : (course?.hoyos[index] ?? null),
      totalHoyos: course?.hoyos.length ?? 0,
      pares: course ? course.hoyos.map((id) => getHole(id).par) : [],
      finPresentacion: introEnd,
      finHoyo: holeEnd,
      finResultados: resultsEnd,
      motivoFin: endReason,
      marcador: [...scores].map(([id, golpes]) => ({ id, golpes })),
      espectadores: inMatch() ? lobby.connected().map((p) => p.id).filter((id) => !participants.has(id)) : [],
      clasificacion: ranking,
    };
  }

  return {
    get state() {
      return state;
    },
    publicState,
    startCourse,
    markReady,
    next,
    // El anfitrión termina el hoyo: los que no han acabado se apuntan lo mismo que si se acabara el tiempo
    endHoleByHost() {
      if (state === 'cargando' || state === 'jugando') endHole('anfitrion');
    },
    backToLobby,
    startFree,
    onJoin,
    onLeave,
    // ¿Se puede golpear ahora? (en la presentación o en los resultados, no)
    canPlay: () => state === 'jugando' || state === 'libre',
    debug: {
      skipHole() {
        if (state === 'libre') startFree(freeHoleId);
        else if (state === 'cargando' || state === 'jugando') endHole('saltado');
      },
      setTime(seconds) {
        if (state === 'jugando' && Number.isFinite(seconds) && seconds >= 0 && seconds < 3600) {
          holeEnd = now() + seconds * 1000;
          broadcast();
        }
      },
      endGame() {
        if (state === 'cargando' || state === 'jugando') endHole('saltado');
        if (state === 'resultados') finish();
      },
    },
    close() {
      clearInterval(loop);
    },
  };
}
