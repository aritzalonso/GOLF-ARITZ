// Página de prueba de conexión (prompt 24): /prueba se conecta a este "espacio" aparte de Socket.IO ('/prueba'),
// así no entra en la sala ni molesta a la partida. Contesta los pings y apunta en la consola quién se ha conectado
// y con qué ping, para saber el día de clase si un ordenador llega al servidor.

const LOG_EVERY_MS = 10000; // como mucho una línea cada 10 s por visitante (con su ping)

export function attachConnectionTest(io, log) {
  io.of('/prueba').on('connection', (socket) => {
    const address = String(socket.handshake.address ?? '?').replace(/^::ffff:/, '');
    let lastLog = 0;
    let first = true;
    socket.on('ping', (data, reply) => {
      try {
        if (typeof reply === 'function') reply(Date.now());
        const rtt = Number(data?.rtt);
        if (!Number.isFinite(rtt) || rtt < 0 || rtt > 60000) return;
        const now = Date.now();
        if (first || now - lastLog > LOG_EVERY_MS) {
          log(`[prueba] ${first ? 'Conectado' : 'Sigue conectado'} desde ${address} (ping ${Math.round(rtt)} ms).`);
          first = false;
          lastLog = now;
        }
      } catch (error) {
        log(`[aviso] Ping de prueba no válido desde ${address}: ${error?.message ?? error}`);
      }
    });
    socket.on('disconnect', () => log(`[prueba] ${address} ha cerrado la página de prueba.`));
  });
}
