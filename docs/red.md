# Servidor y red

Servidor autoritativo (`server/`), protocolo, instantáneas, reloj compartido, interpolación y reconexión. Movido tal cual desde CLAUDE.md en el prompt 24.

# Servidor autoritativo (`server/`, implementado en el prompt 6)
- Un ordenador (el mío) ejecuta el **servidor**. Los demás solo abren el navegador en
  `http://IP-DEL-SERVIDOR:3000` (modo partida) o `:5173` (desarrollo, a través de Vite).
- `index.js`: Express + HTTP + Socket.IO, escucha en `0.0.0.0` (puerto 3000; `--port N` para
  pruebas). Con `--partida` sirve `dist/` y desactiva los mensajes `debug:*`. Al arrancar muestra
  un recuadro con **todas las IPv4 de red local** (`addresses.js`: Wi-Fi primero; las virtuales
  —vEthernet/WSL, VirtualBox 192.168.56.x…— marcadas como tales) y la dirección completa.
- `room.js` (prompt 9): une los sockets con la sala (`lobby.js`) y el hoyo en juego
  (`session.js`). Ver "Sala de espera" más abajo.
- `session.js`: el hoyo en juego. Construye recorrido, física y reglas y no sabe nada de sockets:
  `room.js` le pasa los jugadores por id (`start(holeId, ids, config)`, `stop()`,
  `addPlayer`/`removePlayer`, `sendWelcome`, `shot`, `reset`, `replay`, `debug.*`) y las
  funciones para enviar (`emit`, `emitVolatile`, `sendTo`). Los ids de las bolas son los de los
  jugadores ('p1', 'p2'…), estables al reconectar.
- **Bucle**: `setInterval` de `1000 / SERVER_LOOP_RATE` (120: en Windows los temporizadores
  tienen ~15,6 ms de resolución; pidiendo 60 salían ~49 instantáneas/s) que mide el **tiempo
  real** con `performance.now()` (máx. 0,25 s) y se lo pasa a `rules.step(dt)`; la física lo
  convierte en pasos fijos de 1/120.
- **La física de todas las bolas se calcula en el servidor.** El cliente solo envía el golpe
  (dirección y velocidad) y el servidor valida todo: números finitos, dirección no nula,
  velocidad entre 0 y `MAX_SHOT_SPEED`, y después las reglas (bola parada, jugando…). Lo que no
  es válido se ignora.
- **Colisión entre bolas** (prompt 20, `shared/physics/ballCollisions.js`; se activa con el ajuste de la
  sala, `physics.setBallCollision(on)`, que llama `session.start`): ver "Colisión entre bolas" en el
  módulo de física.

# Red (implementada en el prompt 6)
- Socket.IO con todos los nombres de mensajes en `shared/protocol.js`:
  - cliente → servidor: `'golpe'` `{ dir: {x, z}, velocidad }`, `'reiniciar'`, `'ping'` (con
    respuesta), los de la sala y la partida (ver más abajo), y solo en desarrollo
    `'debug:colocar'`, `'debug:soltar'`, `'debug:fisica'` (`{ name, value }` o
    `{ surface, field, value }`), `'debug:reglas'`, `'debug:cargarHoyo'` (`{ holeId }`: el
    servidor rehace recorrido, física y reglas, conserva los ajustes y manda otra bienvenida a
    todos) y, del prompt 20b, `'debug:rebote'` (`{ preset }`: para todos, al momento; el servidor
    responde a todos con `'debug:parametros'`) y `'debug:tablaRebote'` (con respuesta: la tabla de
    medidas con los parámetros actuales, que `server/bounceWorker.js` calcula en un hilo aparte, ~1 s);
  - servidor → cliente: `'bienvenida'` `{ you, holeId, config, players, snapshot, tick,
    devParams }`, `'instantanea'`, `'evento'` (eventos de las reglas con `id` y `tick`, fiables)
    y `'jugadores'` `[{ id, number, strokes, maxStrokes, status, respawning }]`; en desarrollo,
    `'debug:datosGolpe'` (medidas de tu último golpe, al acabar).
- **Instantáneas** (`server/snapshot.js`), `SNAPSHOT_RATE` (60/s) con `volatile` (si se pierde
  una no pasa nada): `{ t, tick, bolas: [{ id, p (mm), q (cuaternión, 4 decimales), parada,
  embocada, oculta, fantasma, tp }] }` (`fantasma`, prompt 20: con colisión, aún no choca con las
  demás; el cliente la dibuja semitransparente, opacidad 0,45 y sin sombra). `tp` es el contador de **teletransportes** de la física (sube en
  `addBall` y `placeBall`): si cambia, el cliente no interpola.
- **Reloj compartido** (`client/network.js`): ping cada 2 s; desfase = horaServidor −
  (t0 + t1) / 2, quedándose con la medida de menor ida y vuelta de las últimas 10.
- **Interpolación** (`client/snapshotBuffer.js`): se dibuja en `serverNow() − INTERP_DELAY`
  (50 ms, en `client/settings.js`), lerp de posición y slerp de rotación entre las dos
  instantáneas que rodean ese momento; sin una más nueva se mantiene la última.
- El cliente **no ejecuta física ni reglas** (ya no carga Rapier: el paquete pasó de 4,8 MB a
  ~0,75 MB). HUD, avisos, anillo de "lista" y permiso para apuntar salen del estado y los eventos
  del servidor. Tras enviar un golpe no se puede volver a apuntar hasta ver moverse la bola (o
  0,6 s, por si el servidor lo rechaza).
- **Reconexión**: si se corta, "Reconectando…"; al volver, el cliente se vuelve a unir con su
  llave, recupera su jugador y llega otra bienvenida: todo se reconstruye sin recargar
  (`client/world.js` monta y desmonta el mundo del hoyo). Ver "Sala de espera".
- `npm run test:net`: servidor en el puerto 3199 (con `--reconexion 300`) + dos clientes que se
  unen a la sala (A empieza la partida); comprueba bienvenida e instantáneas, que los dos ven
  moverse la bola de A, **determinismo servidor = simulación local** (repitiendo en local los
  mismos `tick` de entrada y de golpe), golpe en movimiento ignorado y que, al desconectarse A,
  su bola desaparece pasado el tiempo de reconexión.
- **Obstáculos móviles** (prompt 7): su posición es una función pura del tiempo del hoyo,
  `pose(t)`. El servidor los mueve como cuerpos cinemáticos y el cliente los dibuja con la misma
  función. **No se envían por red**: la bienvenida y cada instantánea llevan `ht` (tiempo del
  hoyo de ese paso) y el cliente calcula `t = ht + (serverNow() − INTERP_DELAY − t_instantánea)`
  con la última instantánea anterior (`snapshotBuffer.holeTimeAt`). Es "inicio del hoyo + reloj
  compartido", corregido con cada instantánea (nunca se desincroniza aunque el servidor se
  atasque), y en el mismo instante en que se dibujan las bolas.
- **Golpe propio**: la animación del palo se ve al instante en tu pantalla. El movimiento de la
  bola llega del servidor, y en red local el retraso es imperceptible.

## Robustez y prueba de conexión (prompt 24)

- **Ningún mensaje de un cliente tumba el servidor**: en `room.js`, cada `socket.on` va por `on(evento, manejador)`,
  que lo envuelve en un try/catch (también las promesas). Si algo falla se apunta
  `[aviso] El mensaje 'golpe' de Aritz ha fallado: …`, como mucho una línea cada 5 s por cliente (con cuántas se han
  callado). El bucle del hoyo (`session.js`) también va en un try/catch (`[error] Fallo en el bucle del hoyo`, como
  mucho cada 5 s), e `index.js` recoge `uncaughtException` y `unhandledRejection` y sigue. Con `--silencioso` los
  `[aviso]` y `[error]` se escriben igual.
- **Validaciones añadidas**: `lobby.join` acepta cualquier cosa (null, números…) como vacío; los ajustes, los
  recorridos, los hoyos (`getHole`, `getCourse`) y los materiales de `debug:fisica` usan `Object.hasOwn`
  (`'constructor'` o `'__proto__'` ya no cuentan como ajuste, recorrido, hoyo o material: antes `debug:fisica` con
  `surface: '__proto__'` podía tocar `Object.prototype`).
- `npm run test:robust` (`scripts/testRobust.js`): un cliente manda basura (null, números enormes, textos de
  200.000 caracteres, objetos con `__proto__`, anidados 60 niveles, mensajes que no existen…) a TODOS los mensajes,
  antes y después de unirse (~5.500 mensajes), mientras otro juega. Comprueba que el servidor contesta, que el
  jugador bueno sigue golpeando, que no se contamina nada y que no hay `[error]`. Con el `lobby.join` antiguo sale un
  `[aviso]` y el servidor sigue vivo: la red de seguridad funciona.
- **Página de prueba** (`server/connectionTest.js`): `/prueba` se conecta al espacio `'/prueba'` de Socket.IO
  (no entra en la sala). Contesta los pings y apunta en la consola
  `[prueba] Conectado desde 192.168.1.50 (ping 4 ms)` (y "Sigue conectado" cada 10 s, y cuando se cierra).
- La sala (`S2C.LOBBY`) lleva también `otrasDirecciones`: las demás IP reales del servidor, por si la primera no
  sirve.

## Cosméticos de la bola (prompt 25)

- **Mensaje** `C2S.COSMETICS` (`'cosmeticos'`): `{ color?, dibujo, gorro, estela, desbloqueados: [premios] }` con
  respuesta `{ ok, error? }`. `C2S.JOIN` acepta también `cosmeticos` y `desbloqueados`.
- **`server/lobby.js`**: cada jugador guarda `cosmeticos` (se conservan al reconectar, como el color) y
  `publicState()` los manda en `jugadores[].cosmeticos`, así que llegan a todos por `S2C.LOBBY` (la sala se reenvía
  en cada cambio). `setCosmetics(id, datos)` rechaza ids que no existen o de otra categoría (`Object.hasOwn`:
  `'__proto__'`, `'constructor'`…), un premio que no esté en `desbloqueados` (lo que dice el cliente, sin más
  comprobación) y un color que no existe o que tiene otro jugador; y limita los cambios con un "cubo de fichas"
  (`COSMETICS_BURST` 4 seguidos y `COSMETICS_PER_SECOND` 2, en `shared/players.js`).
- **Solo en la sala**: `room.js` rechaza el mensaje fuera de `'sala'` ("Los cosméticos se cambian en la sala").
- `npm run test:cosmetics` (`scripts/testCosmetics.js`, servidor de verdad): ids inválidos rechazados (al entrar y
  al cambiar), premios sin desbloquear rechazados y aceptados con su premio, los cosméticos llegan a todos (también
  los de quien entra después), cambio de color (libre / ocupado / inexistente), la reconexión con la misma llave
  conserva cosméticos y color, el límite de cambios y que durante un hoyo se rechazan. `test:robust` también manda
  basura a este mensaje.

## Hoyos propios y editor (prompt 26a)

- **Estados nuevos** de la sala (`server/game.js`): `editor` (el anfitrión crea hoyos; los demás esperan en la sala con
  "El anfitrión está creando un hoyo en el editor…") y `prueba` (el anfitrión juega SOLO su hoyo, en juego libre y con
  `maxStrokes` 99). Se entra con `C2S.EDITOR_OPEN` (solo anfitrión y solo desde `sala`), se vuelve con `EDITOR_BACK` (de
  `prueba` a `editor`) y `EDITOR_CLOSE` (a la sala). `START`, `SETTINGS` y `COSMETICS` se rechazan mientras. Si el
  anfitrión deja de estar conectado 5 s (o deja de serlo), la sala vuelve sola a `sala`. `S2C.GAME` lleva `editor` (quién).
- **Mensajes** (`shared/protocol.js`, todos con respuesta `{ ok, errores? }`, solo el anfitrión, solo con el editor abierto y con
  un límite de 6 seguidos + 2/s —`--editor-rapido` lo quita en las pruebas—): `EDITOR_TEST { hoyo }`, `HOLES_LIST`,
  `HOLE_LOAD { id }`, `HOLE_SAVE { hoyo }`, `HOLE_DUPLICATE { id }`, `HOLE_RENAME { id, nombre }`, `HOLE_DELETE { id }`,
  `HOLE_IMPORT { texto }`. Guardar/duplicar/renombrar/importar contestan `{ ok, id, completado, jugable, avisos }`.
- **El servidor valida TODO** (`server/customHoles.js` + `validateHole`): guardar, importar y probar. Un hoyo inválido nunca
  se usa; uno con avisos de `buildCourse` se guarda como borrador pero no se puede probar ni jugar. Un id raro se cambia por
  uno nuevo; importar siempre da un id nuevo; no se puede borrar ni pisar un hoyo del juego. Máximo 200 guardados.
- **"Completado" no se fía del cliente**: al guardar, importar o arrancar, el servidor VUELVE A JUGAR la `rutaPrueba` con la
  física de verdad (`playShotsWith`, ≤ 15 golpes) y solo si emboca queda completado. Editar el hoyo y romper la ruta lo deja
  "sin probar". Al probar en el editor, el servidor graba los golpes (ángulo, fuerza y el instante `en`) y, al embocar, los
  repite y manda `S2C.EDITOR_TEST_RESULT { ok, golpes, rutaPrueba | motivo }` (con R la repetición no sale igual: avisa).
- **La prueba solo la ve el anfitrión**: `session.setAudience([id])` hace que instantáneas, eventos y jugadores vayan solo a él
  (`sendToVolatile` para las instantáneas); `session.setListener` avisa a `game.js` de los golpes, de R y de los eventos.
- **Los amigos reciben el hoyo**: `S2C.CUSTOM_HOLES { hoyos: [hoyo] }` antes de empezar una partida con hoyos propios (a todos),
  a quien entra o vuelve a mitad de partida y al anfitrión al probar; la bienvenida (`S2C.WELCOME`) lleva además `holeData` si el
  hoyo es propio. El cliente los registra (`registerCustomHole`) antes de `getHole`. La sala (`S2C.LOBBY`) lleva `propios:
  [{ id, nombre, par }]` (los completados), con lo que el cliente rellena `COURSES.propios`. `game.startCourse` congela una
  copia de la lista de hoyos.
- **Socket.IO** corta la conexión de quien manda más de 1 MB en un mensaje (un hoyo pesa como mucho 300 KB).
- `npm run test:customholes` (`scripts/testCustomHoles.js`; `--rapida` = solo el validador): ver "Pruebas" en
  `docs/cliente.md`. `test:robust` manda además 1.900 mensajes del editor con hoyos rotos, enormes y con `__proto__`.
