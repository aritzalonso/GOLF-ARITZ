// Pruebas de los cosméticos en la red (prompt 25, npm run test:cosmetics), con un servidor de verdad:
//   1. ids inválidos rechazados (al entrar y al cambiar), sin tumbar al servidor;
//   2. un premio sin desbloquear se rechaza; con el premio en `desbloqueados`, se acepta;
//   3. los cosméticos llegan a todos por la sala (S2C.LOBBY), también el de quien entra después;
//   4. la reconexión con la misma llave los conserva;
//   5. el límite de cambios (ráfaga de 4 y luego 2 por segundo);
//   6. durante un hoyo se rechazan.

import './lib/salida.js'; // filtro de salida (prompt 27): --detalle para verlo todo
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { C2S, S2C } from '../shared/protocol.js';
import { COSMETICS_BURST } from '../shared/players.js';

const PORT = 3193;
const RECONNECT_MS = 400;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (condition()) return true;
    await sleep(20);
  }
  return condition();
}

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const server = spawn(process.execPath, ['server/index.js', '--port', String(PORT), '--silencioso', '--reconexion', String(RECONNECT_MS), '--escala-tiempo', '0.2'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
server.stdout.on('data', (c) => (output += c));
server.stderr.on('data', (c) => (output += c));

const connect = () => {
  const socket = io(`http://localhost:${PORT}`, { transports: ['websocket'], reconnection: false, forceNew: true });
  socket.lobby = null;
  socket.on(S2C.LOBBY, (state) => (socket.lobby = state));
  return socket;
};
const emit = (socket, event, data) => new Promise((resolve) => socket.emit(event, data, resolve));
const lobbyOf = (socket, id) => socket.lobby?.jugadores.find((p) => p.id === id);
const key = (n) => `llave-cosmeticos-${n}-12345`;

try {
  await waitFor(() => output.includes('Servidor listo'), 15000);

  // 1. Entrar con cosméticos inválidos y válidos
  const a = connect();
  await waitFor(() => a.connected && a.lobby);
  const badJoin = await emit(a, C2S.JOIN, { nombre: 'Ana', color: 'rojo', llave: key('a'), cosmeticos: { gorro: 'nope' } });
  check('Entrar con un gorro que no existe → rechazado', !badJoin.ok && badJoin.error === 'cosmeticos', badJoin.detail);
  const lockedJoin = await emit(a, C2S.JOIN, { nombre: 'Ana', color: 'rojo', llave: key('a'), cosmeticos: { gorro: 'corona' } });
  check('Entrar con un premio sin desbloquear → rechazado', !lockedJoin.ok && lockedJoin.error === 'cosmeticos', lockedJoin.detail);
  const garbageJoin = await emit(a, C2S.JOIN, { nombre: 'Ana', color: 'rojo', llave: key('a'), cosmeticos: 'hola' });
  check('Entrar con cosméticos que no son un objeto → rechazado', !garbageJoin.ok);
  const joinA = await emit(a, C2S.JOIN, { nombre: 'Ana', color: 'rojo', llave: key('a'), cosmeticos: { dibujo: 'rayas', gorro: 'mago', estela: 'fuego' } });
  check('Entrar con cosméticos válidos', joinA.ok);
  const idA = joinA.you;
  await waitFor(() => lobbyOf(a, idA)?.cosmeticos?.gorro === 'mago');
  check('La sala lleva los cosméticos de quien entra', JSON.stringify(lobbyOf(a, idA)?.cosmeticos) === JSON.stringify({ dibujo: 'rayas', gorro: 'mago', estela: 'fuego' }));
  const plain = connect();
  await waitFor(() => plain.connected);
  const joinPlain = await emit(plain, C2S.JOIN, { nombre: 'Sin', color: 'verde', llave: key('p') });
  await waitFor(() => lobbyOf(plain, joinPlain.you));
  check('Sin cosméticos se entra con los de siempre', JSON.stringify(lobbyOf(plain, joinPlain.you)?.cosmeticos) === JSON.stringify({ dibujo: 'lisa', gorro: 'ninguno', estela: 'normal' }));
  plain.close();

  // 2. Cambios inválidos y premios
  await sleep(2200); // fichas llenas
  const invalid = [null, 'x', 5, [], { gorro: 'nope' }, { dibujo: 'mago' }, { gorro: '__proto__' }, { gorro: 'constructor' }, { estela: {} }];
  let accepted = 0;
  for (const data of invalid) {
    const reply = await emit(a, C2S.COSMETICS, data);
    if (reply?.ok) accepted++;
    await sleep(520); // sin gastar el límite de cambios
  }
  check('Ids inválidos rechazados', accepted === 0, `${invalid.length} casos`);
  check('Y lo que llevaba puesto no ha cambiado', lobbyOf(a, idA)?.cosmeticos.gorro === 'mago');
  const noPrize = await emit(a, C2S.COSMETICS, { dibujo: 'lisa', gorro: 'corona', estela: 'normal', desbloqueados: [] });
  await sleep(520);
  check('Un premio sin desbloquear → rechazado', !noPrize.ok && /premio/.test(noPrize.error ?? ''), noPrize.error);
  const wrongPrize = await emit(a, C2S.COSMETICS, { dibujo: 'lisa', gorro: 'corona', estela: 'normal', desbloqueados: ['aureola'] });
  await sleep(520);
  check('Con el premio equivocado → rechazado', !wrongPrize.ok);
  const withPrize = await emit(a, C2S.COSMETICS, { dibujo: 'estrellas', gorro: 'corona', estela: 'dorada', desbloqueados: ['corona', 'estelaDorada'] });
  check('Con sus premios desbloqueados → aceptado', withPrize.ok, withPrize.error);

  // 3. Llegan a todos
  const b = connect();
  await waitFor(() => b.connected);
  const joinB = await emit(b, C2S.JOIN, { nombre: 'Beto', color: 'azul', llave: key('b'), cosmeticos: { dibujo: 'espiral', gorro: 'chef', estela: 'burbujas' } });
  await waitFor(() => lobbyOf(b, idA)?.cosmeticos?.gorro === 'corona' && lobbyOf(a, joinB.you)?.cosmeticos?.gorro === 'chef');
  check('Los dos ven los cosméticos del otro', lobbyOf(b, idA)?.cosmeticos.estela === 'dorada' && lobbyOf(a, joinB.you)?.cosmeticos.dibujo === 'espiral');
  await sleep(1200);
  await emit(b, C2S.COSMETICS, { dibujo: 'carita', gorro: 'vikingo', estela: 'hojas' });
  await waitFor(() => lobbyOf(a, joinB.you)?.cosmeticos?.gorro === 'vikingo');
  check('Un cambio llega a todos al momento', lobbyOf(a, joinB.you)?.cosmeticos.dibujo === 'carita');

  // El color también se cambia desde la sala
  await sleep(1200);
  const taken = await emit(b, C2S.COSMETICS, { color: 'rojo', dibujo: 'carita', gorro: 'vikingo', estela: 'hojas' });
  check('Cambiar a un color de otro jugador → rechazado', !taken.ok && /color/.test(taken.error ?? ''), taken.error);
  await sleep(520);
  const nocolor = await emit(b, C2S.COSMETICS, { color: 'fucsia', dibujo: 'carita', gorro: 'vikingo', estela: 'hojas' });
  check('Cambiar a un color que no existe → rechazado', !nocolor.ok);
  await sleep(520);
  const freeColor = await emit(b, C2S.COSMETICS, { color: 'rosa', dibujo: 'carita', gorro: 'vikingo', estela: 'hojas' });
  await waitFor(() => lobbyOf(a, joinB.you)?.color === 'rosa');
  check('Cambiar a un color libre → llega a todos', freeColor.ok && lobbyOf(a, joinB.you)?.color === 'rosa');

  // 4. Reconexión
  b.close();
  await waitFor(() => lobbyOf(a, joinB.you)?.conectado === false);
  const b2 = connect();
  await waitFor(() => b2.connected);
  const again = await emit(b2, C2S.JOIN, { nombre: 'Beto', color: 'azul', llave: key('b') });
  await waitFor(() => lobbyOf(b2, joinB.you)?.conectado);
  check('La reconexión con la misma llave conserva los cosméticos', again.ok && again.resumed && JSON.stringify(lobbyOf(b2, joinB.you)?.cosmeticos) === JSON.stringify({ dibujo: 'carita', gorro: 'vikingo', estela: 'hojas' }) && lobbyOf(b2, joinB.you)?.color === 'rosa');

  // 5. Límite de cambios
  await sleep(2200);
  const burst = [];
  for (let i = 0; i < COSMETICS_BURST + 4; i++) burst.push(await emit(a, C2S.COSMETICS, { dibujo: i % 2 ? 'lisa' : 'rayas', gorro: 'gorra', estela: 'normal' }));
  const okCount = burst.filter((r) => r.ok).length;
  check(`El límite de cambios funciona (${COSMETICS_BURST} seguidos y luego se frena)`, okCount >= COSMETICS_BURST && okCount <= COSMETICS_BURST + 1 && burst.slice(-1)[0].ok === false, `${okCount} de ${burst.length} aceptados`);
  await sleep(1100);
  const later = await emit(a, C2S.COSMETICS, { dibujo: 'lisa', gorro: 'gorra', estela: 'normal' });
  check('Y después de esperar, se puede cambiar otra vez', later.ok);

  // 6. Durante un hoyo
  await sleep(2200);
  a.emit(C2S.START);
  await waitFor(() => a.lobby?.estado !== 'sala');
  const during = await emit(a, C2S.COSMETICS, { dibujo: 'lisa', gorro: 'gorra', estela: 'normal' });
  check('Durante un hoyo los cosméticos no se cambian', !during.ok, during.error);

  const alive = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 2000);
    a.emit(C2S.PING, { rtt: 1 }, () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
  check('El servidor sigue vivo', alive && !/\[error\]/.test(output));
  a.close();
  b2.close();
} catch (error) {
  check('La prueba se ha ejecutado', false, error?.stack ?? String(error));
} finally {
  server.kill();
}
console.log(failed ? `\n${failed} FALLO(S)` : '\nOK: los cosméticos en la red');
process.exit(failed ? 1 : 0);
