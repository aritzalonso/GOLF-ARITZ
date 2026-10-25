// Servidor de ARITZ GOLF: Express + Socket.IO + la sala, la física y las reglas del hoyo.
//
//   node server/index.js              → desarrollo (el juego lo sirve Vite en el puerto 5173)
//   node server/index.js --partida    → modo partida: sirve el juego ya empaquetado (dist/)
//   node server/index.js --port 3199  → otro puerto (lo usan las pruebas)
//   node server/index.js --silencioso → sin el recuadro de direcciones (pruebas)
//   node server/index.js --reconexion 400 → tiempo para volver tras desconectarse, en ms (pruebas)
//   node server/index.js --escala-tiempo 0.02 → tiempos de la partida mucho más cortos (pruebas)

import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import RAPIER from '@dimforge/rapier3d-compat';
import { createRoom } from './room.js';
import { printAddresses, localAddresses } from './addresses.js';
import { RECONNECT_MS } from '../shared/players.js';

const args = process.argv.slice(2);
const PRODUCTION = args.includes('--partida');
const QUIET = args.includes('--silencioso');
const portIndex = args.indexOf('--port');
const PORT = portIndex >= 0 ? Number(args[portIndex + 1]) : 3000;
const reconnectIndex = args.indexOf('--reconexion');
const RECONNECT = reconnectIndex >= 0 ? Number(args[reconnectIndex + 1]) : RECONNECT_MS;
const scaleIndex = args.indexOf('--escala-tiempo');
const TIME_SCALE = scaleIndex >= 0 ? Number(args[scaleIndex + 1]) : 1;
const VITE_PORT = 5173; // en desarrollo los jugadores entran por Vite, que reenvía /socket.io aquí
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

await RAPIER.init();

const app = express();
if (PRODUCTION) {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('No existe dist/: ejecuta "npm run build" antes, o usa "npm run partida".');
    process.exit(1);
  }
  app.use(express.static(dist));
} else {
  app.get('/', (_req, res) => {
    res.type('text').send(`Servidor de desarrollo de ARITZ GOLF. Abre el juego en el puerto ${VITE_PORT} (Vite).`);
  });
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, { serveClient: false });
const log = QUIET ? () => {} : (text) => console.log(`[servidor] ${text}`);
// Dirección para unirse que se enseña en la sala: la del Wi-Fi (o la primera red real)
const publicPort = PRODUCTION ? PORT : VITE_PORT;
const best = localAddresses().find((a) => !a.virtual);
const joinUrl = `http://${best?.address ?? 'localhost'}:${publicPort}`;
const room = createRoom({ RAPIER, io, devMode: !PRODUCTION, log, reconnectMs: RECONNECT, joinUrl, timeScale: TIME_SCALE });
io.on('connection', room.onConnection);

httpServer.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error(`El puerto ${PORT} ya está en uso: ¿hay otro servidor abierto?`);
  else console.error(error);
  process.exit(1);
});

// 0.0.0.0 = escucha en todas las redes del ordenador, no solo en localhost
httpServer.listen(PORT, '0.0.0.0', () => {
  if (!QUIET) printAddresses({ port: PRODUCTION ? PORT : VITE_PORT, mode: PRODUCTION ? 'partida' : 'desarrollo' });
  console.log(`Servidor listo en el puerto ${PORT}`);
});

// Ctrl+C: cerrar con orden
function shutdown() {
  room.close();
  io.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
