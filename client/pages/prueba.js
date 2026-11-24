// Página /prueba (prompt 24): comprueba la conexión con el servidor sin entrar en la sala. Se conecta al espacio
// '/prueba' de Socket.IO (server/connectionTest.js), mide el ping cada segundo y se lo cuenta al servidor, que lo
// apunta en su consola.

import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '../ui/theme.css';
import '../ui/menu.css';
import './pages.css';
import { io } from 'socket.io-client';
import { logoHtml } from '../ui/logo.js';

document.querySelector('.prueba__logo').innerHTML = logoHtml();
const status = document.querySelector('.prueba__status');
const pingBox = document.querySelector('.prueba__ping');
const detail = document.querySelector('.prueba__detail');
const play = document.querySelector('.prueba__play');
play.hidden = true;

const socket = io('/prueba', { transports: ['websocket'], reconnectionDelayMax: 2000 });
let rtt = null;
let failTimer = setTimeout(showFailure, 6000);

function setStatus(text, tone) {
  status.textContent = text;
  status.className = `prueba__status is-${tone}`;
}

function showFailure() {
  setStatus('Sin conexión ✗', 'bad');
  pingBox.textContent = '';
  detail.innerHTML =
    'La página llega, pero la conexión del juego no. Prueba a recargar. Si sigue igual, pide al anfitrión que mire ' +
    '"No puedo conectarme" en la sala (cortafuegos, red privada…).';
  play.hidden = true;
}

function measure() {
  if (!socket.connected) return;
  const start = performance.now();
  socket.timeout(3000).emit('ping', { rtt }, (error) => {
    if (error) return;
    rtt = Math.round(performance.now() - start);
    pingBox.textContent = `Ping: ${rtt} ms`;
    pingBox.className = `prueba__ping ${rtt < 60 ? 'is-good' : rtt < 150 ? 'is-wait' : 'is-bad'}`;
  });
}

socket.on('connect', () => {
  clearTimeout(failTimer);
  setStatus('Conectado ✓', 'good');
  detail.textContent = `Servidor: ${location.host}`;
  play.hidden = false;
  measure();
});
socket.on('disconnect', () => {
  setStatus('Reconectando…', 'wait');
  failTimer = setTimeout(showFailure, 6000);
});
setInterval(measure, 1000);
