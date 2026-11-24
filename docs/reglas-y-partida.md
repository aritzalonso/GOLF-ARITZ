# Reglas, sala y partida

Módulo de reglas (`shared/rules/`), sala de espera (`server/lobby.js`, `server/room.js`), partida (`server/game.js`), flujo de una partida, reglas y ajustes de la sala. Movido tal cual desde CLAUDE.md en el prompt 24.

# Módulo de reglas compartido (`shared/rules/`)
- Igual que la física: sin DOM ni Node. Envuelve la física de un hoyo y lleva la cuenta de cada
  jugador. Ahora lo usa el cliente; en el prompt 6 lo usará el servidor tal cual.
- API (`holeRules.js`):
  ```js
  const rules = createHoleRules(physics, course, holeData, { maxStrokes: 15, resetPenalty: false });
  rules.addPlayer(id) / removePlayer(id)
  rules.hit(id, { x, z }, velocidad)   // solo 'jugando', bola parada y sin reaparecer
  rules.resetBall(id)                  // R: vuelve a lastShotPosition aunque se mueva (1 s de espera)
  const alpha = rules.step(dt)         // avanza física + reglas
  rules.getPlayers()                   // [{ id, strokes, maxStrokes, status, respawning, lastShotPosition }]
  rules.drainEvents()                  // eventos (ver abajo)
  rules.forceTimeout(id)               // se acabó el tiempo: estado 'tiempo', máximo + 2
  rules.config                         // { maxStrokes, resetPenalty, removeFinished }, en vivo
  ```
  (La física, además, da `physics.stepCount` y un contador de teletransportes por bola, que usa
  la red.)
- Estado del jugador: `'jugando' | 'embocado' | 'maximo' | 'tiempo'`, más `respawning` mientras
  reaparece. Con `removeFinished` (en las partidas), la bola de quien ha acabado desaparece del
  campo: embocada, a los 1,2 s (se ve caer en la copa); máximo o tiempo, al momento.
- Eventos: `'golpe'`, `'fuera'` (`reason`), `'reaparecida'` (`cause`: `'fuera'` | `'reinicio'`),
  `'embocada'` (`strokes`, `par`, `term`), `'maximo'`, `'tiempo'` (`strokes`) y `'obstaculo'`
  (reenviado de la física); prompt 20: `'empujada'` (`id`, `por`) y `'choqueBolas'` (reenviado); prompt 21:
  `'rebote'` (reenviado, ver "Sonido y efectos") y `'golpe'` lleva `velocidad`.
- **Fuera de límites** (`'fuera'`), con su motivo:
  - `'caida'`: la bola baja de `killY`;
  - `'pared'`: la bola se para encima de una pared;
  - `'terreno'` / `'zona-fuera'`: la bola **toca** (contactos de la física) o tiene justo debajo
    una superficie de `OUT_OF_BOUNDS_SURFACES`. El terreno de la isla saca la bola al instante;
  - `'agua'`: la bola se ha hundido en una pieza de agua (evento físico `'hundida'`);
  - `'atascada'`: más de `MAX_ROLL_TIME` (30 s) moviéndose sin parar.

  La bola desaparece de la física y, tras `REAPPEAR_DELAY` (0,8 s), reaparece parada en
  `lastShotPosition`. +1 golpe si `resetPenalty`.
- **R** (`resetBall`): igual penalización; no se permite embocado ni durante `RESET_COOLDOWN`.
- **Golpes máximos**: con `strokes ≥ maxStrokes` y la bola parada sin embocar → `'maximo'`.
- **Términos** (`scoreTerms.js`, tabla de golf real): "Hoyo en uno" (prioridad), Cóndor (−4),
  Albatros (−3), Eagle (−2), Birdie (−1), Par, Bogey (+1), Doble bogey (+2), Triple bogey (+3),
  y "+N" a partir de ahí.
- `npm run test:rules` comprueba los escenarios en Node (fuera, R, espera de R, máximo, embocar,
  golpe en movimiento, parada en pared y tabla de términos).

# Sala de espera (prompt 9)
- **Mensajes** (`shared/protocol.js`): cliente → servidor `'unirse'` `{ nombre, color, llave }`,
  `'ajustes'`, `'empezar'`, `'volverASala'` y `'chat'` `{ texto }` (con respuesta, salvo empezar y
  volver); servidor → cliente `'sala'` (estado público: `estado`, `anfitrion`, `ajustes`,
  `jugadores` con nombre, color, conectado, ping y anfitrión, `llena` y `direccion` para unirse)
  y `'chat'` `{ id, nombre, color, texto, sistema }`. `'ping'` lleva el último ping del cliente.
- **`server/lobby.js`** (solo lógica, sin sockets; reloj inyectable): jugadores `{ id ('p1'…),
  llave (secreta, nunca se envía), nombre, color, conectado, ping, desconectadoEn, orden }`.
  - `join`: si la llave es de un jugador desconectado, lo **recupera** (mismo id, nombre, color y,
    en el hoyo, mismos golpes y bola); si es de uno conectado → `'llave'` (el cliente genera
    otra: pasa al duplicar una pestaña). Si no: sala llena (`MAX_PLAYERS` = 8, contando a los que
    se están reconectando) → `'llena'`; nombre de 2 a 16 caracteres (`cleanName`: sin espacios
    en los extremos ni caracteres de control); nombre repetido (sin mayúsculas) → "Nombre (2)";
    color de otro → `'color'` ("Ese color ya lo tiene X").
  - **Anfitrión**: el primero que entra. Un desconectado tiene `RECONNECT_MS` (2 min) para volver;
    pasado ese tiempo se va de verdad (con su bola) y, si era el anfitrión, lo pasa a ser el
    conectado más antiguo.
  - **Ajustes** (`shared/lobbySettings.js`, el mismo esquema para validar y para dibujar el
    panel): solo el anfitrión, solo en la sala, rangos de la tabla de abajo. `maxStrokes`,
    `resetPenalty`, `holeTime` y `ballCollision` (prompt 20) se aplican a la partida (solo se cambian
    en la sala). No hay salto (se quitó en el prompt 11a).
  - **Chat**: `CHAT_MAX` (120) caracteres y "cubo de fichas" (`CHAT_BURST` 3 seguidos y luego
    `CHAT_PER_SECOND` 2 por segundo).
- **`server/room.js`**: todo socket recibe la sala al conectar (la entrada ve los colores ocupados
  y si está llena); al unirse entra en el grupo de Socket.IO "jugadores", que recibe el chat,
  el estado de la partida, las instantáneas y los eventos. Las órdenes del anfitrión (empezar,
  siguiente, otra vez, volver a la sala) las ejecuta `game.js`. Mensajes del sistema: "X se ha
  unido", "X ha vuelto", "X se ha ido", "X es el nuevo anfitrión". La sala se reenvía en cada
  cambio y cada 2 s (su `estado` es el de la partida).
- **Recorridos** (`shared/courses/index.js`, prompt 14): `COURSES` = { id, nombre, descripcion, tema
  ('pradera' | 'castillo' | 'mazmorras' | 'mezcla': solo elige el color e icono de la tarjeta),
  dificultad (1-5), hoyos }. Hay 6: **Pradera** (hole01–03, par 15, dificultad 2 desde el 18a: la más
  asequible; la primera y la de por defecto), **Valle de los Molinos** (prompts 18a y 18b: `valle1`–`6`, par 27,
  dificultad 3; tema `valle`; ver "Valle de los Molinos" en Notas), **La Fortaleza** (prompts 16a y 16b: `fortaleza1`–`6`, par 27, dificultad 4, el
  castillo por fuera; ver "La Fortaleza" en Notas), **Las Mazmorras** (prompts 17a y 17b: `mazmorras1`–`6`,
  par 27, dificultad 4, el interior oscuro; ver "Las Mazmorras" en Notas), **Las Cascadas** (prompts 22a y 22b:
  `cascadas1`–`6`, par 27, dificultad 4, temas `cascadas` y `cueva`; ver "Las Cascadas" en Notas) y **El Torneo**
  (prompts 23a y 23b: `torneo1`–`6`, par 27, dificultad 5, tema `torneo`; ver "El Torneo" en Notas). Desde el
  23a no queda ningún recorrido vacío (`test:lobby` solo prueba el rechazo de uno vacío si lo hay).
  `COURSE_THEMES` incluye `cascadas` y `torneo` (el tema `cueva` del hoyo 5 no es de recorrido). `courseStats(curso)` da `{ hoyos, par }` e
  `isCourseAvailable(curso)` dice si se puede jugar (tiene hoyos y todos existen). Un recorrido no
  disponible sale como "próximamente" y NO se puede elegir: `lobbySettings.js` lo rechaza
  ("Ese recorrido aún no está disponible") y `game.startCourse()` devuelve `false` si no se puede
  jugar (`room.js` avisa en el chat), así que nunca deja la partida atascada. El laboratorio no es
  un recorrido.
- **Estados**: los de la partida (ver "Partida", abajo).
- `npm run test:lobby` (7 pruebas, servidor con `--reconexion 400`): nombres repetidos y colores
  ocupados, anfitrión y ajustes (no válidos y recorridos vacíos rechazados), chat (llega a todos,
  recortado, límite), empezar y reconexión con la misma llave, cambio de anfitrión, sala llena y
  el catálogo de recorridos (metadatos válidos, Pradera disponible y primera, los vacíos no).

# Partida (`server/game.js`, prompt 10)
- **Máquina de estados**: `sala` → `cargando` → `jugando` → `resultados` → (siguiente hoyo…) →
  `final` → `sala`, y `libre` (solo desarrollo: `'debug:cargarHoyo'`, un hoyo suelto o el
  laboratorio, sin temporizador ni marcador).
  - `cargando`: `session.start` con los conectados; todos reciben la bienvenida y avisan `'listo'`
    al construir el hoyo; se espera a todos (máx. 10 s) y luego `finPresentacion` = +3 s (tarjeta
    y vuelo de cámara en el cliente). Los golpes se ignoran.
  - `jugando`: `finHoyo` = + tiempo por hoyo (hora del servidor; el cliente cuenta con el reloj
    compartido). Termina cuando todos los participantes **conectados** han acabado
    (`motivoFin: 'todos'`), se agota el tiempo (`'tiempo'`: a quien sigue jugando,
    `forceTimeout` → máximo + 2) o el anfitrión lo termina (`'anfitrion'`, mensaje
    `'terminarHoyo'`, lo mismo que si se acabara el tiempo; en el menú de pausa, con
    confirmación dentro del propio menú; todos ven "El anfitrión ha terminado el hoyo").
  - `resultados`: 6 s (`finResultados`); el anfitrión puede mandar `'siguiente'`.
  - `final`: clasificación por total (empates comparten puesto: 1, 1, 3); el anfitrión elige
    `'otraVez'` (mismo recorrido, todo a cero) o `'volverASala'`.
- **Marcador**: `marcador[jugador][hoyo] = { golpes, estado, perdido }`. Desconectado al acabar →
  máximo + 2 (`'ausente'`); no jugó el hoyo (entró a mitad o no había vuelto al empezarlo) →
  máximo + 2 con `perdido` (asterisco).
- **Casos especiales**: si vuelve durante el hoyo, sigue como estaba (si no estaba en ese hoyo,
  entra en la salida); un jugador nuevo a mitad es espectador y juega desde el siguiente; sin
  nadie conectado durante 5 s, la partida vuelve a la sala (así recargar la página estando solo
  no la rompe); si el anfitrión se va, el traspaso del prompt 9.
- **Mensajes**: `'partida'` (S2C.GAME) con todo el estado (`estado`, recorrido, `hoyo`, `holeId`,
  `totalHoyos`, `pares`, `finPresentacion`, `finHoyo`, `finResultados`, `motivoFin`,
  `marcador`, `espectadores`, `clasificacion`), en cada cambio y al unirse o reconectar;
  cliente → servidor `'listo'`, `'siguiente'`, `'otraVez'`, `'terminarHoyo'`.
- **Escala del tiempo** (solo pruebas): `--escala-tiempo 0.02` multiplica el tiempo por hoyo, la
  presentación, los resultados y la espera de `'listo'`.
- **Depuración**: `'debug:saltarHoyo'` (termina el hoyo ya; en `libre`, lo recarga),
  `'debug:tiempo'` `{ segundos }` y `'debug:terminarPartida'`.
- `npm run test:game` (8 pruebas, un servidor por prueba): todos embocan → resultados → … →
  final; se acaba el tiempo (máximo + 2); golpes máximos y el hoyo sigue; desconexión (vuelve y
  mantiene sus golpes; sin volver, máximo + 2); jugador nuevo a mitad (espectador, hoyo perdido
  con marca); clasificación con empates; "Jugar otra vez"; el anfitrión termina el hoyo.
- `npm run test:holes` (prompt 11a, ampliado en el 12; `-- hole01` solo ese hoyo, `-- --solo-flujo`
  solo la D; tarda ~2 min): para cada hoyo de cada recorrido y los sueltos (`lab`, `prueba`):
  A. putts desde 8 direcciones × 0,5 / 1 / 2 m × 3 velocidades suaves con física + reglas, con
  tabla (E embocada, . no entra, F fuera, – salida no válida y por qué); falla si entra < 70 %
  (< 90 % a 0,5 m) o si alguna bola sale "fuera" estando ya dentro de la copa. B. la copa es
  alcanzable (rayos dentro del agujero tocan la copa, nada se mete en él en 8 s, terreno ≥ 5 cm
  por debajo, sensor en el fondo). C. la red de seguridad del borde. E. la ruta de prueba (y la
  del atajo) emboca en par o menos; en los hoyos con obstáculos móviles, también esperando 0,3 y
  1 s antes de cada golpe (cambia su fase: la ruta tiene que aguantarlo con su `momento`). I.
  (hoyos sin obstáculos móviles) reposo idéntico: el mismo golpe a los 0,1, 1 y 10 s de pararse
  acaba en la misma posición bit a bit. F. ventana de fuerza de cada salto
  (fuerza del 1 al 100 % de `MAX_SHOT_SPEED`, tramo seguido que deja la bola en su zona; AVISO si
  < 5 % o > 40 %). G. 400 golpes al azar (con semilla) desde la salida: AVISO si alguno emboca de
  un golpe sin ser un atajo declarado. H. (laboratorios) la bola rueda a 3 y 4 m/s por la joroba,
  la curva peraltada, la pasarela, el medio tubo, el tubo y (prompt 15) los cuatro puentes, el arco
  y los túneles sin botar. J. (prompt 16b; solo con un hoyo elegido o con `-- --ventanas`, porque es
  lenta) ventana de CADA golpe del camino seguro (prompt 18a: y del alternativo, `rutaAlternativa`): se barre su fuerza del 5 al 100 % en pasos del
  2,5 % (con el resto de la ruta igual) y vale si la ruta sigue embocando en par o menos; AVISO si
  < 15 %. Prompt 17b: también la ventana de TIEMPO de cada golpe con `momento` (se golpea en 40
  instantes del ciclo con la fuerza de la ruta; el tramo seguido que contiene el momento de la ruta):
  **FALLO** si mide < 25 % del ciclo. En F, un salto que emboca con ese mismo golpe cuenta como bueno.
  D. el flujo real, para CADA recorrido que se puede jugar (Pradera, Valle de los Molinos, La Fortaleza, Las Mazmorras y Las Cascadas; el anfitrión
  lo elige en la sala), con la colisión entre bolas activada y desactivada (prompt 20): servidor + cliente falso; en los hoyos con ruta, la juega entera (cada golpe al ver la bola parada en las
  instantáneas, y en los golpes con `momento`, esperando al `ht` de las instantáneas); en los
  demás, emboca con un putt de verdad. Herramientas en
  `scripts/holeRoutes.js` (`playShots`, `jumpWindow`, `randomHoleInOnes`, `rollingBounces`).
- **Presentación** (prompt 12, `shared/holes/intro.js`): `introPoints(hoyo)` (los puntos de
  `camara`, o bandera → salida) y `introDurationMs(hoyo)` (3 s + (largo − 16 m) / 12 m/s, como
  mucho 7 s; hole01: 5,4 s), que usa `game.js`. El vuelo (`client/introCamera.js`) sigue una
  curva por esos puntos "retrocediendo" de la bandera a la salida y mirando hacia atrás; acaba
  detrás de la salida mirando al hoyo.

## Datos de cada jugador

Por jugador se guarda:
- id, nombre y color;
- si está conectado;
- su estado en el hoyo: `jugando`, `embocado`, `máximo` o `tiempo`;
- golpes de cada hoyo;
- el último sitio desde el que golpeó;
- si su bola está parada.

## Flujo de una partida

1. **Inicio**: cada jugador escribe su nombre y elige el color de su bola.
2. **Sala de espera**: se ve la lista de jugadores. El primero en entrar es el **anfitrión**,
   configura la partida y pulsa "Empezar".
3. **Hoyo**: todos aparecen en la salida y **juegan a la vez**. Cada uno tira cuando su bola
   está parada.
4. Al embocar, el jugador pasa a **espectador** hasta que acabe el hoyo.
5. El hoyo termina cuando **todos han acabado** o se agota el **tiempo**.
6. Se muestra el **marcador** unos segundos y se pasa al siguiente hoyo.
7. Al final aparece la **clasificación** con podio, y se puede volver a la sala.

## Reglas

- Hasta **8 jugadores**.
- **Golpes máximos por hoyo**: al alcanzarlos sin embocar, el jugador termina el hoyo con ese
  máximo y pasa a espectador.
- **Tiempo por hoyo**: los que no hayan embocado al acabar el tiempo se apuntan
  **golpes máximos + 2**.
- **Fuera de límites**: la bola vuelve al **último sitio desde el que golpeó** si ocurre algo de esto:
  - cae por debajo de la altura mínima;
  - toca agua o una zona prohibida;
  - se queda parada fuera del recorrido.
- **R**: el jugador devuelve su bola al último sitio de golpe. Suma +1 golpe solo si la sala tiene
  activada la penalización.
- **Colisión entre bolas** (se activa o desactiva en la sala; implementada en el prompt 20):
  - cuando está activada, una bola no choca con nadie (es "fantasma", se ve semitransparente) hasta
    que se aleja 0,5 m de la salida, del punto donde ha reaparecido o del cañón o portal por el que
    ha salido, y sin solaparse con otra;
  - que te empujen no es un golpe (ni para ti ni para el otro) y no cambia tu último sitio de golpe.
    A quien empujan le sale "NOMBRE te ha dado";
  - si el empujón saca tu bola parada del recorrido, vuelve a donde estaba parada, **sin
    penalización** (eventos `'fuera'` y `'reaparecida'` con `empujada: true`); el empujón deja de
    contar cuando se vuelve a parar, al golpearla o con R;
  - las bolas embocadas no chocan y desaparecen del campo.
- **Sin salto**: el juego no tiene salto (decidido en el prompt 11a).

## Ajustes de la sala (los elige el anfitrión)

| Ajuste                         | Por defecto | Rango               |
|--------------------------------|-------------|---------------------|
| Golpes máximos por hoyo        | 15          | 5–30                |
| Tiempo por hoyo                | 3:00        | 1:00–5:00           |
| Colisión entre bolas           | Sí          | Sí / No             |
| Penalización al reiniciar bola | No          | Sí / No             |
| Recorrido                      | Pradera     | Tarjetas (los vacíos, "próximamente") |

## Editor y "Hoyos propios" (prompt 26a)

- La máquina de estados de `server/game.js` tiene dos estados más, fuera de la partida: `editor` y `prueba` (ver `docs/red.md`).
  Vienen de `sala` y vuelven a `sala`; no hay marcador, tiempo ni golpes máximos (en `prueba`, 99).
- El recorrido **"Hoyos propios"** (`COURSES.propios`) se juega como cualquier otro: lo eligen en la sala, `game.startCourse`
  copia la lista de hoyos completados y manda sus datos a todos, y el marcador y los términos ("Birdie"…) salen del `par` que
  puso el autor. Sin hoyos completados sale como "próximamente".
