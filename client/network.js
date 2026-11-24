// Conexión con el servidor (Socket.IO) y reloj compartido.
//
// - Se conecta a la misma dirección de la página (en desarrollo, Vite reenvía /socket.io al
//   servidor; en modo partida, el propio servidor sirve la página).
// - Reloj compartido: cada cierto tiempo se pregunta la hora al servidor ("ping"):
//     ida y vuelta = t1 − t0;   desfase = horaServidor − (t0 + t1) / 2
//   y se usa la medida con MENOR ida y vuelta de las últimas (es la más fiable).
//   serverNow() = hora local + desfase ≈ hora del servidor.
// - Simulador de mala red (solo para pruebas): retrasa o pierde instantáneas al recibirlas.

import { io } from 'socket.io-client';
import { C2S, S2C } from '@shared/protocol.js';

const PING_INTERVAL_MS = 2000;
const CLOCK_SAMPLES = 10;

// handlers: { onConnect, onLobby, onChat, onGame, onWelcome, onSnapshot, onEvent, onPlayers, onDisconnect,
// onShotStats?, onCustomHoles?, onTestResult? } (onShotStats: medidas de tu último golpe; el servidor solo las manda en
// desarrollo; onCustomHoles y onTestResult: prompt 26a, hoyos propios y editor)
export function createNetwork(handlers) {
  const socket = io({ transports: ['websocket'] });
  const simulator = { delayMs: 0, lossPercent: 0 };
  let samples = [];
  let offset = 0;
  let lastRtt = null;
  let snapshotsThisSecond = 0;
  let snapshotRate = 0;

  function measureClock() {
    if (!socket.connected) return;
    const t0 = performance.now();
    // Se manda también el último ping medido, para que la sala lo enseñe
    socket.timeout(2000).emit(C2S.PING, { rtt: lastRtt }, (error, serverTime) => {
      if (error || typeof serverTime !== 'number') return;
      const t1 = performance.now();
      lastRtt = t1 - t0;
      samples.push({ rtt: lastRtt, offset: serverTime - (t0 + t1) / 2 });
      if (samples.length > CLOCK_SAMPLES) samples.shift();
      offset = samples.reduce((best, s) => (s.rtt < best.rtt ? s : best)).offset;
    });
  }

  socket.on('connect', () => {
    samples = []; // si el servidor se ha reiniciado, su reloj empieza de nuevo
    // Unas cuantas medidas seguidas al conectar, para tener pronto un buen desfase
    for (let i = 0; i < 5; i++) setTimeout(measureClock, i * 120);
    handlers.onConnect?.();
  });
  setInterval(measureClock, PING_INTERVAL_MS);

  socket.on(S2C.WELCOME, (welcome) => {
    // Primera estimación del reloj (sin descontar el viaje) hasta que llegue el primer ping
    if (samples.length === 0) offset = welcome.snapshot.t - performance.now();
    handlers.onWelcome(welcome);
  });

  socket.on(S2C.SNAPSHOT, (snapshot) => {
    if (simulator.lossPercent > 0 && Math.random() * 100 < simulator.lossPercent) return; // perdida
    snapshotsThisSecond++;
    if (simulator.delayMs > 0) setTimeout(() => handlers.onSnapshot(snapshot), simulator.delayMs);
    else handlers.onSnapshot(snapshot);
  });

  socket.on(S2C.LOBBY, (state) => handlers.onLobby(state));
  socket.on(S2C.CHAT, (message) => handlers.onChat(message));
  socket.on(S2C.GAME, (state) => handlers.onGame(state));
  socket.on(S2C.EVENT, (event) => handlers.onEvent(event));
  socket.on(S2C.PLAYERS, (players) => handlers.onPlayers(players));
  socket.on(S2C.DEBUG_SHOT_STATS, (stats) => handlers.onShotStats?.(stats));
  socket.on(S2C.DEBUG_PARAMS, (params) => handlers.onDevParams?.(params)); // prompt 20b
  socket.on(S2C.CUSTOM_HOLES, (data) => handlers.onCustomHoles?.(data)); // prompt 26a: datos de hoyos propios
  socket.on(S2C.EDITOR_TEST_RESULT, (result) => handlers.onTestResult?.(result)); // prompt 26a: ¿emboca la prueba del editor?
  socket.on('disconnect', () => handlers.onDisconnect());

  setInterval(() => {
    snapshotRate = snapshotsThisSecond;
    snapshotsThisSecond = 0;
  }, 1000);

  return {
    send(type, data) {
      socket.emit(type, data);
    },
    // Mensaje con respuesta del servidor: devuelve una promesa (con error si tarda más de timeout ms)
    request(type, data, timeout = 5000) {
      return new Promise((resolve) => {
        socket.timeout(timeout).emit(type, data, (error, reply) => resolve(error ? { ok: false, error: 'El servidor no responde' } : reply));
      });
    },
    // Hora estimada del servidor (ms)
    serverNow: () => performance.now() + offset,
    get connected() {
      return socket.connected;
    },
    simulator,
    stats: {
      get ping() {
        return lastRtt;
      },
      get offset() {
        return offset;
      },
      get snapshotRate() {
        return snapshotRate;
      },
    },
  };
}
