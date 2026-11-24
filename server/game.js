// La partida: máquina de estados, temporizador y marcador.
//
//   sala → cargando → jugando → resultados → (siguiente hoyo…) → final → sala
//   libre: solo desarrollo (cargar el laboratorio o un hoyo suelto), sin tiempo ni marcador.
//   editor → prueba → editor → sala (prompt 26a): el anfitrión crea hoyos en el editor (los demás esperan en la sala) y
//   los prueba él solo, en juego libre. Al embocar, el servidor repite sus golpes para comprobar la ruta de prueba.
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
import { S2C } from '../shared/protocol.js';

const READY_WAIT_MS = 10000; // espera máxima a que todos construyan el hoyo
const RESULTS_MS = 6000; // marcador entre hoyos
const EMPTY_MS = 5000; // sin nadie conectado tanto tiempo → la partida vuelve a la sala
const TICK_MS = 50;

// session: el hoyo en juego; lobby: jugadores y ajustes
// broadcast(): manda a todos el estado de la partida (y de la sala)
// sendWelcome(id): bienvenida al hoyo para ese jugador
// holes (prompt 26a): los hoyos propios (server/customHoles.js); sendCustomHoles(ids, aQuién?): manda sus datos;
// sendTo(id, tipo, datos): mensaje a un jugador
export function createGame({ session, lobby, log = console.log, broadcast, timeScale = 1, holes = null, sendCustomHoles = () => {}, sendTo = () => {} }) {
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
  let editorHost = null; // quién está en el editor (prompt 26a)
  let editorGone = null; // desde cuándo no está conectado
  let testHole = null; // el hoyo que se está probando
  let recording = null; // los golpes de la prueba: [{ angulo, velocidad, en }]
  const isCustom = (id) => typeof id === 'string' && id.startsWith('propio-');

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
    course = { ...chosen, hoyos: [...chosen.hoyos] }; // copia: si cambian los hoyos propios, esta partida no se entera
    const custom = course.hoyos.filter(isCustom);
    if (custom.length) sendCustomHoles(custom);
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
    endTestSession();
    editorHost = null;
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

  // --- Editor de hoyos (prompt 26a) ---

  function endTestSession() {
    session.setAudience(null);
    session.setListener(null);
    testHole = null;
    recording = null;
  }

  // La sala pasa a 'editor' (solo desde la sala): los demás esperan
  function openEditor(hostId) {
    if (state !== 'sala') return false;
    state = 'editor';
    editorHost = hostId;
    editorGone = null;
    broadcast();
    return true;
  }

  // Sale del editor (o de una prueba) a la sala
  function closeEditor() {
    if (state !== 'editor' && state !== 'prueba') return false;
    session.stop();
    endTestSession();
    editorHost = null;
    state = 'sala';
    broadcast();
    return true;
  }

  // Esc en la prueba: vuelve al editor (el hoyo en juego se quita)
  function backToEditor() {
    if (state !== 'prueba') return false;
    session.stop();
    endTestSession();
    state = 'editor';
    broadcast();
    return true;
  }

  // Juega `hole` (ya validado y registrado) SOLO el anfitrión, en juego libre y sin tiempo ni marcador
  function startTest(hole) {
    if ((state !== 'editor' && state !== 'prueba') || !editorHost) return false;
    session.stop();
    endTestSession();
    testHole = hole;
    recording = [];
    session.setAudience([editorHost]); // las instantáneas, eventos… solo a quien prueba
    session.setListener({
      shot: (id, { dir, velocidad, en }) => {
        if (id === editorHost) recording.push({ angulo: ((Math.atan2(dir.x, -dir.z) * 180) / Math.PI + 360) % 360, velocidad, en });
      },
      event: (event) => {
        if (event.type === 'embocada' && event.id === editorHost) finishTest();
      },
    });
    session.start(hole.id, [editorHost], { maxStrokes: 99, resetPenalty: false, ballCollision: false });
    state = 'prueba';
    broadcast();
    sendCustomHoles([hole.id], editorHost);
    session.sendWelcome(editorHost);
    return true;
  }

  // Embocó: se repiten sus golpes con la física de verdad; si la bola entra otra vez, esa es la ruta de prueba
  function finishTest() {
    if (!testHole || !recording) return;
    const golpes = recording.length;
    const route = holes?.checkRoute(testHole, recording.map((shot) => ({ ...shot })));
    sendTo(editorHost, S2C.EDITOR_TEST_RESULT, route ? { ok: true, golpes, rutaPrueba: route } : { ok: false, golpes, motivo: 'No se ha podido repetir tu recorrido: prueba otra vez sin pulsar R' });
    log(`Prueba del hoyo ${testHole.id}: ${route ? 'ruta comprobada' : 'ruta NO comprobada'} (${golpes} golpes).`);
  }

  // --- Jugadores que entran, vuelven o se van ---

  function onJoin(player, resumed) {
    if (state === 'prueba' && player.id === editorHost && testHole) {
      // El anfitrión vuelve (reconexión) a mitad de una prueba
      sendCustomHoles([testHole.id], player.id);
      session.sendWelcome(player.id);
      return;
    }
    if (inMatch() && course) {
      const custom = course.hoyos.filter(isCustom);
      if (custom.length) sendCustomHoles(custom, player.id); // los hoyos propios de esta partida
    }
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

    // Editor: si el anfitrión no está conectado un rato (o ya no es el anfitrión), la sala vuelve a la normalidad
    if (state === 'editor' || state === 'prueba') {
      if (isConnected(editorHost) && lobby.isHost(editorHost)) editorGone = null;
      else {
        editorGone ??= t;
        if (t - editorGone >= EMPTY_MS) {
          log('El anfitrión ha dejado el editor: vuelta a la sala.');
          closeEditor();
        }
      }
      return;
    }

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
      holeId: state === 'libre' ? freeHoleId : state === 'prueba' ? (testHole?.id ?? null) : (course?.hoyos[index] ?? null),
      editor: state === 'editor' || state === 'prueba' ? editorHost : null, // quién está en el editor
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
    openEditor,
    closeEditor,
    backToEditor,
    startTest,
    startFree,
    onJoin,
    onLeave,
    // ¿Se puede golpear ahora? (en la presentación o en los resultados, no)
    canPlay: () => state === 'jugando' || state === 'libre' || state === 'prueba',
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
