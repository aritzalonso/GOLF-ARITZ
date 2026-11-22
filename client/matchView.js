// Lo que se ve de la partida (estado 'partida' del servidor, ver server/game.js):
// - cargando: tarjeta de presentación del hoyo (y el progreso del vuelo de cámara);
// - jugando: temporizador (m:ss, rojo los últimos 30 s) y el aviso "Quedan 30 segundos";
// - resultados: el marcador con la cuenta atrás y "Siguiente" para el anfitrión;
// - final: podio, tabla y botones;
// - con Tab (mantener) durante la partida: el marcador.
// Los tiempos llegan como hora del servidor: se comparan con serverNow() (reloj compartido).

import { createHoleIntro } from './ui/holeIntro.js';
import { createScoreboard } from './ui/scoreboard.js';
import { createFinalScreen } from './ui/finalScreen.js';
import { showSideNotice } from './ui/notices.js';
import { getHole } from '@shared/holes/index.js';

const MATCH_STATES = ['cargando', 'jugando', 'resultados'];

// onTick(segundos) (prompt 21): cada segundo de los últimos 30 del hoyo, para el tic de la cuenta atrás
export function createMatchView({ hud, onNext, onPlayAgain, onBackToLobby, onTick = () => {} }) {
  const intro = createHoleIntro();
  const scoreboard = createScoreboard({ onNext });
  const finalScreen = createFinalScreen({ onPlayAgain, onBackToLobby });
  let game = null;
  let introStartedAt = null; // serverNow() cuando empezó el vuelo de cámara
  let warned30 = false;
  let lastTick = null; // último segundo de la cuenta atrás que ha sonado

  // Llega un estado nuevo de la partida. Devuelve el estado al que se acaba de entrar (o null)
  function setGame(state) {
    const previous = game?.estado ?? null;
    const sameHole = game?.hoyo === state.hoyo && game?.holeId === state.holeId;
    game = state;
    if (state.estado === previous && sameHole) return null;
    if (state.estado === 'cargando') {
      introStartedAt = null;
      warned30 = false;
    }
    if (state.estado === 'resultados' && state.motivoFin === 'tiempo') showSideNotice('Se acabó el tiempo', { icon: 'warning', tone: 'red' });
    if (state.estado === 'resultados' && state.motivoFin === 'anfitrion') showSideNotice('El anfitrión ha terminado el hoyo', { icon: 'warning', tone: 'orange' });
    return state.estado;
  }

  // Cada fotograma. Devuelve el progreso del vuelo de cámara (0..1) mientras se carga, o null
  function update({ serverNow, jugadores, live, tabHeld, host }) {
    if (!game) return null;
    const estado = game.estado;
    const holeData = game.holeId ? getHole(game.holeId) : null;
    let introProgress = null;

    // Presentación del hoyo
    if (estado === 'cargando' && holeData) {
      intro.show({ numero: game.hoyo + 1, total: game.totalHoyos, nombre: holeData.nombre, par: holeData.par }, game.finPresentacion === null);
      if (game.finPresentacion === null) introProgress = 0;
      else {
        introStartedAt ??= serverNow;
        const span = Math.max(1, game.finPresentacion - introStartedAt);
        introProgress = Math.min(1, (serverNow - introStartedAt) / span);
      }
    } else {
      intro.hide();
    }

    // Temporizador
    if (estado === 'jugando' && game.finHoyo) {
      const remaining = (game.finHoyo - serverNow) / 1000;
      hud.setTimer(remaining);
      if (remaining <= 30 && remaining > 0 && !warned30) {
        warned30 = true;
        showSideNotice('Quedan 30 segundos', { icon: 'warning', tone: 'orange' });
      }
      const second = Math.ceil(remaining);
      if (second <= 30 && second > 0 && second !== lastTick) {
        lastTick = second;
        onTick(second);
      }
    } else {
      hud.setTimer(null);
    }

    // Marcador: entre hoyos (con cuenta atrás) o con Tab
    const data = { game, jugadores, live: estado === 'jugando' ? live : null };
    if (estado === 'resultados') {
      const seconds = Math.max(0, Math.ceil((game.finResultados - serverNow) / 1000));
      const last = game.hoyo + 1 >= game.totalHoyos;
      scoreboard.show(data, {
        titulo: `Resultados del hoyo ${game.hoyo + 1}`,
        cuentaAtras: `${last ? 'Clasificación final' : 'Siguiente hoyo'} en ${seconds} s`,
        anfitrion: host,
      });
    } else if (tabHeld && MATCH_STATES.includes(estado)) {
      scoreboard.show(data, { titulo: 'Marcador' });
    } else {
      scoreboard.hide();
    }

    // Pantalla final
    if (estado === 'final') finalScreen.show(game, jugadores, host);
    else finalScreen.hide();

    return introProgress;
  }

  return {
    setGame,
    update,
    get game() {
      return game;
    },
    hideAll() {
      intro.hide();
      scoreboard.hide();
      finalScreen.hide();
      hud.setTimer(null);
    },
  };
}
