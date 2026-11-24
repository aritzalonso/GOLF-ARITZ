# Cliente: pantallas, partida, controles e interfaz

Movido tal cual desde CLAUDE.md en el prompt 24. El sonido y los efectos están en `docs/sonido-y-efectos.md`; las herramientas de depuración, en `docs/depuracion.md`.

# Cliente: partida (prompt 10)
- `client/matchView.js`: presentación (`ui/holeIntro.js`: "Hoyo N de M · Nombre · Par X",
  "Esperando a los jugadores…"; vuelo de cámara de la bandera a la salida con
  `introCamera.js`, que acaba en `finPresentacion`), temporizador `m:ss` del HUD (rojo y latiendo
  los últimos 30 s; aviso "Quedan 30 segundos"), "Se acabó el tiempo", marcador entre hoyos con
  cuenta atrás y "Siguiente" para el anfitrión, y la pantalla final.
- `client/spectator.js`: si has acabado (o no juegas el hoyo), tras 1,5 s la cámara sigue a otro
  que siga jugando (clic izquierdo: el siguiente); banda "Viendo a NOMBRE" con tu resultado. Sin
  nadie jugando, vista general girando.
- `ui/scoreboard.js`: marcador al estilo de Golf It! (Tab y entre hoyos): fila por jugador (bola de
  color y nombre), columna por hoyo, fila de par, total y diferencia; casillas del color del
  término (`scoreTerm` + `scoreTone`), asterisco en los perdidos, hoyo actual resaltado con los
  golpes en directo.
- `ui/finalScreen.js` + `client/podium.js`: podio 3D (renderizador propio: escalones 2º-1º-3º,
  bolas botando, confeti), nombres y totales, el marcador completo y los botones del anfitrión.
  El chat sigue abierto en la pantalla final.

# Cliente: pantallas (prompt 9)
- `main.js` coordina: `'conectando'` → `'entrada'` → `'sala'` ⇄ `'juego'`.
- `client/identity.js`: nombre y color preferidos en `localStorage`; **llave por pestaña** en
  `sessionStorage` (varias pestañas = jugadores distintos; al recargar se vuelve a entrar sola
  con la misma llave). Todo con try/catch (sin almacenamiento, en memoria).
- `ui/entry.js`: nombre (validación en vivo), 8 colores (`PLAYER_COLORS` de `shared/players.js`;
  los ocupados bloqueados con el nombre de quien los tiene) y vista previa 3D de la bola girando
  (`ballPreview.js`, renderizador pequeño propio con la malla de `ballsView`).
- `ui/lobby.js`: fondo = primer hoyo del recorrido con la cámara girando (`orbitCamera`) y los
  obstáculos animados; jugadores (bola de color, nombre, corona, ping o "desconectado
  (reconectando…)"); ajustes (editables solo para el anfitrión); "Empezar" o "Esperando al
  anfitrión…"; y la dirección para unirse, en grande.
- **Tarjetas de recorrido** (prompt 14, `ui/courseCards.js` + `courseCards.css`; color e icono de
  cada tema en `ui/courseThemes.js`): abajo en el centro, una fila de tarjetas (botones, con scroll
  horizontal si no caben): franja con el color e icono del tema (hoja, castillo, antorcha, escudo),
  nombre, "N hoyos · Par X" y dificultad con 5 estrellas. La elegida lleva borde dorado; los
  recorridos sin hoyos salen apagados con la etiqueta "próximamente" y no se pueden pulsar; los que
  no son anfitrión ven la elección pero no la cambian. Sustituye al `<select>` de los ajustes.
- En el juego: bolas y anillo de "lista" del color del jugador; `nameTags.js`: nombre sobre cada
  bola ajena (su color, se desvanece de 4 a 18 m); avisos con nombres reales ("Aritz ha embocado:
  ¡Birdie!"); el anfitrión tiene "Volver a la sala" y, durante un hoyo, "Terminar hoyo" (con
  confirmación) en el menú de pausa.
- `ui/chat.js`: en la sala y en la pantalla final, siempre abierto; en el juego, T o Enter lo abre
  (suelta el cursor sin abrir el menú), Enter envía, Esc cierra (y se intenta volver a bloquear
  el cursor); los mensajes se desvanecen a los 8 s y al abrirlo se ve el historial (50). Todo
  texto de otros jugadores se pone con `textContent`, nunca con `innerHTML`.

## Controles

Durante el juego se usa **Pointer Lock** (cursor oculto). **Esc** lo libera y abre el menú.

- **Modo clásico** (por defecto, el del palo) — **implementado en el prompt 19**:
  - Mover el ratón **gira la cámara** alrededor de tu bola. Se apunta hacia donde mira la cámara,
    solo en horizontal.
  - **Mantener clic izquierdo**: aparece el palo detrás de la bola y la cámara se congela.
  - El movimiento vertical del ratón mueve el palo: hacia atrás lo aleja y hacia delante lo
    acerca a la bola. El palo no puede pasar del máximo hacia atrás.
  - Al **cruzar la bola**, la fuerza es la **velocidad del palo** en ese momento, suavizada con
    los últimos fotogramas y limitada al máximo.
  - Soltar el clic antes de tocar la bola cancela el golpe.
  - **Independiente de los FPS**: `client/classicStroke.js` (sin navegador; `npm run test:stroke`) calcula
    el golpe con los eventos del ratón EN BRUTO (`movementY` y `event.timeStamp`), en cuanto llegan
    (`input.onRawMove`/`onRawButton`; Chrome junta los eventos de cada fotograma y los de verdad salen de
    `getCoalescedEvents()`). La velocidad del palo es (posición hace `CLASSIC_WINDOW_MS` − posición en
    el cruce) / ventana, interpolando las muestras; el cruce se interpola dentro del evento. Velocidad de
    la bola = palo × `CLASSIC_SPEED_FACTOR`, hasta `MAX_SHOT_SPEED`; por debajo de `CLASSIC_MIN_SPEED`
    la cabeza solo toca la bola y se queda ahí. El fotograma solo dibuja el palo (suavizado de
    `CLASSIC_SMOOTHING_MS`) y envía el golpe. Constantes en `client/settings.js` (F1 → "Golpe clásico"):
    `CLASSIC_MAX_BACK` 0,6 m, `CLASSIC_METERS_PER_PIXEL` 0,0012 (× sensibilidad del palo), factor 1,25,
    mínimo 0,25 m/s y ventana de 40 ms: un gesto rápido (~1.100 px en 0,15 s) llega al máximo, uno medio
    (~500 px en 0,26 s) da ~4,3 m/s y uno suave (~160 px en 0,3 s) ~0,9 m/s.
  - Sin barra de fuerza: los chevrones solo marcan la dirección. Tras cada golpe (en los dos modos) sale
    un momento la fuerza dada ("62 %", `hud.showShotPower`), si la opción está activada.
  - La primera vez que alguien juega en clásico, al pulsar "Jugar" sale el tutorial animado del golpe
    (prompt 21, `ui/strokeTutorial.js`; se vuelve a ver desde Opciones) y en los 3 primeros golpes una
    pista arriba.
- **Modo alternativo** (más fácil) — **implementado en el prompt 4**:
  - Sin cursor bloqueado se ve el **menú** (logotipo, botón "Jugar"/"Continuar" y controles);
    el botón bloquea el cursor (`unadjustedMovement` si el navegador lo soporta). **Esc**
    suelta el cursor y abre el menú. Mover el ratón gira la cámara.
  - Solo se apunta con la bola parada. La dirección es hacia donde mira la cámara (horizontal).
  - Mantener clic izquierdo: la cámara se congela y aparece el palo. Ratón hacia atrás (hacia
    ti) = más tirón; hacia delante = menos (entre 0 y `PULL_MAX` píxeles).
    `fuerza = (tirón / PULL_MAX) ^ POWER_CURVE`, `velocidad = fuerza × MAX_SHOT_SPEED`.
  - Se ven el palo alejándose (hasta ~0,8 m), chevrones animados en el suelo (verde → amarillo
    → rojo) y una barra de fuerza con porcentaje y marca de máximo.
  - **Soltar** para golpear: el palo baja en 80-120 ms y, al tocar la bola, se llama a
    `sendShot()`; luego sigue por inercia y se desvanece. Con tirón < `PULL_MIN` se cancela.
  - **Clic derecho** cancela. Perder el bloqueo (Esc) también.
- **Rueda**: acercar o alejar la cámara.
- **R**: reiniciar bola (implementado): vuelve al sitio del último golpe; pasa por
  `resetBall()` en `client/actions.js`, igual que los golpes.
- **Enter**: abrir el chat.
- **T**: abrir el chat (Enter envía, Esc cierra).
- **H**: ocultar o mostrar la ayuda de teclas de abajo (se recuerda en el navegador).
- **M**: silenciar todo el sonido (o volver a oírlo) (prompt 21).
- **Tab** (mantener): marcador (implementado en el prompt 10).
- **V**: cámara libre para mirar el hoyo (prompt 19, `client/freeCamera.js`): ratón para mirar, WASD
  para moverse en horizontal según hacia dónde se mira, Q/E bajar/subir, Shift el triple de rápido.
  Empieza donde estaba la cámara; no se puede golpear; V otra vez vuelve a tu bola (o al que sigues
  como espectador). Etiqueta "Cámara libre · V para volver" en el HUD.
- **Espectador**: clic izquierdo para cambiar de jugador observado (prompt 10).
- **Menú de opciones** (prompt 19, `ui/options.js` + `options.css`; botón "Opciones" en el menú de pausa
  y en la sala): modo de golpe (clásico / alternativo), sensibilidad de la cámara y del palo (0,25–3 ×),
  invertir el eje vertical de la cámara, mostrar la fuerza tras el golpe y calidad gráfica; prompt 21:
  temblor de cámara, volumen general, de efectos y de música, música sí/no (apagada por defecto) y "Ver el
  tutorial del golpe". Se guarda en
  el navegador por jugador (`client/preferences.js`, `localStorage` con try/catch; la calidad, en
  `quality.js` como antes). Cada cambio se aplica al momento. La lista de controles del menú cambia según
  el modo de golpe.

## Interfaz

- **Sistema de estilo** (`client/ui/theme.css`): variables CSS (colores, radios, sombras,
  tamaños con `clamp()` para verse bien de 1366×768 a 1920×1080), fuente Fredoka, `.ui-panel`
  (oscuro, semitransparente, con desenfoque), `.outlined` (texto con contorno grueso), `.kbd`
  (tecla dibujada) y tonos `.tone-gold/purple/green/white/orange/red/blue`. Iconos SVG en línea
  en `ui/icons.js`. Cada módulo de la interfaz importa su propio CSS.
- Arriba en el centro: "Hoyo N", "Par X" y el **temporizador** `m:ss` (rojo y latiendo los
  últimos 30 s).
- Abajo a la izquierda: tus golpes / máximo (naranja y rojo cerca del máximo, rebota al subir).
- Mira fina, barra de fuerza con degradado, porcentaje y marca de máximo, y ayuda de teclas
  (H la oculta).
- Nombres flotando sobre las bolas de los demás (`nameTags.js`, prompt 9) y chat abajo a la izquierda.
- Avisos (`ui/notices.js`): grande con "pop" y color según el resultado (`scoreTone()`: hoyo
  en uno dorado, cóndor/albatros/eagle morado, birdie verde, par blanco, bogey naranja, peor
  rojo; fuera de límites rojo) y lista lateral con iconos ("X ha embocado", "Quedan 30 segundos", "Se acabó el tiempo").
- Menú de inicio/pausa (`ui/menu.js`; el anfitrión tiene "Volver a la sala").
- Marcador (Tab y entre hoyos, `ui/scoreboard.js`), presentación del hoyo, banda de espectador y
  pantalla final con podio (ver "Cliente: partida").

## Día de clase en el cliente (prompt 24)

- **Dirección en la sala** (`ui/lobby.js`): MUY grande (sin "http://"), la completa debajo, botón **Copiar**
  (`navigator.clipboard` en páginas seguras —localhost— y, desde otra IP, el método antiguo con un `<textarea>`
  escondido y `execCommand('copy')`; si no puede, "Selecciónala y copia") y las otras IP reales en pequeño. Los
  ajustes bajan un poco y "Opciones" pasa al título de los ajustes, para que todo quepa en 1366 × 768.
- **"No puedo conectarme"** (sala): tarjeta con los pasos (misma Wi-Fi; la dirección entera con :3000 y la página de
  prueba; cortafuegos → Node.js en Privada; la Wi-Fi como red privada; si el instituto aísla los equipos, compartir
  datos desde un móvil y conectarse todos a esa red) y enlaces a `/prueba` y `/ayuda`.
- **Aviso de calidad** (`fpsWatch.js` + `ui/qualityPrompt.js`): jugando (no en la sala ni en la presentación) y con
  la calidad en media o alta, si los FPS medios de cada segundo están por debajo de 45 durante 10 s seguidos, sale
  "El juego va lento en este ordenador · ¿Pasar a calidad baja?" con [B Cambiar a baja] [N No, gracias]. Con el
  cursor bloqueado no se puede hacer clic, así que también vale con las teclas **B** y **N** (no las usa nada más).
  Solo avisa una vez por visita. En desarrollo, `golf.lento()` lo fuerza (umbral de 1000 FPS). La calidad empieza
  en "media" si no hay nada guardado (`quality.js`).
- **Páginas sueltas** (entradas de Vite, `vite.config.js`; en desarrollo un plugin quita el `.html` y en modo
  partida las sirve Express): `/prueba` (`prueba.html` + `pages/prueba.js`: "Conectado ✓" y el ping cada segundo,
  "Sin conexión ✗" a los 6 s) y `/ayuda` (`ayuda.html` + `pages/ayuda.css`: la hoja de instrucciones con el logo,
  en una sola hoja A4 al imprimir, con botón "Imprimir"). El menú de pausa enlaza a `/ayuda` ("Instrucciones para
  imprimir"). El texto de `/ayuda` es el mismo que `INSTRUCCIONES.md`: si cambias uno, cambia el otro.

## Personalización de la bola (prompt 25)

Dibujos, gorros y estelas, como en Golf It!. **Todo es solo visual**: no toca `shared/physics`, `shared/rules` ni
ningún hoyo (`npm test` da exactamente lo mismo que antes).
- **Catálogo** (`shared/cosmetics.js`, compartido con el servidor): `COSMETICS = { dibujo, gorro, estela }`, cada uno
  `{ id, nombre, bloqueado?: { premio, texto } }`; por defecto `lisa`, `ninguno` y `normal`.
  - **Dibujos (8)**: lisa (la de siempre), rayas, lunares, estrellas, cuadros, espiral, carita y medio y medio.
  - **Gorros (14 + 4 de premio)**: gorra, sombrero de copa, de vaquero, gorro de mago, casco de caballero, casco
    vikingo, sombrero pirata, gorro de chef, gorro de lana, cucurucho de fiesta, hélice, flor y diadema de orejas;
    premios: corona, aureola, gorro de bufón y medalla del atajo.
  - **Estelas (8 + 1 de premio)**: normal, ninguna, arcoíris, estrellas, fuego, burbujas, hojas, chispas; premio:
    dorada.
  - Funciones puras: `validateCosmetics`, `findCosmetic`, `missingAward`, `randomCosmetics(desbloqueados)`.
- **Premios** (`shared/awards.js`, funciones puras probadas con `npm run test:awards`): `aureola` = hoyo en uno;
  `medalla` = embocar en MENOS golpes que el camino seguro (`rutaPrueba.length`) y como mucho los del atajo
  (`rutaAtajo.length`), solo en hoyos con `rutaAtajo`; `corona` = ganar la partida (con 2 o más jugadores);
  `bufon` = quedar el último en solitario (con 2 o más jugadores); `estelaDorada` = terminar un recorrido completo
  por debajo del par. Se guardan en `localStorage` (`aritzgolf.premios`, `client/awardsStore.js` + `identity.js`, con
  try/catch y en memoria si falla), por navegador, sin protección contra trampas. `main.js` los mira con el evento
  `'embocada'` propio y al llegar a `'final'`, y saca "¡Nuevo premio desbloqueado!" con el nombre (uno detrás de otro,
  2,6 s cada uno; el primero espera al aviso del propio resultado). En desarrollo, `golf.premio('corona')` da uno.
- **Dibujo** (`client/cosmetics/ballSkins.js`): una textura de canvas por pareja (dibujo, color) pintada con el color
  REAL del jugador (así las estrellas son blancas sobre cualquier color; sobre amarillo, azul noche). Las formas
  redondas se ensanchan cerca de los polos (1 / cos(latitud)) para verse redondas en la esfera. `applyBallLook(mesh,
  { color, dibujo })` la usan `ballsView`, la vista previa y el podio. Va en el material de la malla, así que GIRA con
  la bola. `lisa` = la textura de siempre.
- **Gorros** (`client/cosmetics/hats.js`): un constructor por gorro con geometrías de Three.js (cúpulas, conos,
  cilindros, toros…), en unidades de bola (radio 1, frente hacia +Z), con colores por vértice y fusionadas en UNA
  geometría por gorro (una llamada de dibujo cada uno). Estilo cartoon, nada de marcas ni personajes. Los de oro
  (corona, aureola, medalla) son algo metálicos y brillan un poco.
  - **No ruedan con la bola** (`ballsView.js`): cada gorro es un grupo aparte que sigue la POSICIÓN de la bola, recto,
    con el yaw hacia donde se mueve (de la velocidad calculada con la posición dibujada; por debajo de 0,35 m/s se
    queda como estaba) y un bamboleo con un muelle amortiguado (rigidez 90, amortiguación 8, máximo ~28°): se
    dispara con un bote (salto de velocidad vertical > 1,5 m/s), con el golpe (`ballsView.kick(id)`, desde el evento
    `'golpe'` en `world.onFeedbackEvent`) y con un empujón de otra bola, y se inclina hacia atrás con la velocidad.
  - **Fantasma**: la misma semitransparencia que la bola (0,45) y sin sombra; oculta (cañón), oculto.
  - **Temas oscuros** (Mazmorras, Cueva): material con un poco de brillo propio (`theme.visibility.ballGlow`); se
    revisó con capturas y se leen bien (los gorros negros se ven grises, es el precio de que se vean).
  - `client/cosmetics/hatIcons.js`: cada gorro se dibuja UNA vez con un renderizador pequeño y se guarda como
    `dataURL` (64 px × 2): son los iconos del marcador y de la sala, sin más contextos de WebGL.
- **Estelas** (`effects/trails.js`, `cosmetics/trailStyles.js`): SIGUEN siendo un solo `Points` con la misma
  capacidad (1 llamada de dibujo para todas las bolas). `pointLook(estilo, punto, out)` (puro) da color, tamaño,
  transparencia, forma y desplazamiento de cada punto; baja con la calidad (la longitud de siempre: 12 / 24 / 32).
  El sombreador de `pointsMaterial.js` tiene un atributo opcional `shape` (id + giro): círculo, estrella, hoja y
  burbuja (las partículas de siempre no lo tienen y salen igual). Cada bola usa su estela
  (`lobbyPlayer(id).cosmeticos.estela`; no viaja nada nuevo por las instantáneas).
- **Pantalla de personalización** (`ui/customize.js` + `customize.css`): bola 3D girando con todo puesto
  (`ballPreview.setLook`), pestañas Color · Dibujo · Gorro · Estela, cuadrícula con miniaturas (`thumbnails.js`:
  dibujos y estelas con canvas 2D; gorros con `hatIcons`), los premios bloqueados con candado y el texto de cómo
  ganarlos (al pulsarlos sale en una línea de ayuda y no se eligen) y un botón "Aleatorio" (solo entre lo
  desbloqueado y colores libres). Está en la **entrada** (en lugar de los colores de antes) y en la **sala**
  ("Personalizar mi bola", en una tarjeta). Lo elegido se guarda en `localStorage` (`aritzgolf.cosmeticos`) y se
  manda al servidor al entrar (`join`) y en cada cambio (`C2S.COSMETICS`); se cambia en la sala, no durante un hoyo.
  La sala y el marcador (Tab y entre hoyos) llevan el icono del gorro junto al nombre y el podio de la pantalla final
  pone dibujo y gorro a cada bola.

## Editor de hoyos (prompt 26a)

El anfitrión lo abre desde la sala ("Editor de hoyos", no durante una partida). Todo está en `client/editor/` (archivos
pequeños, uno por tarea); el 26b lo hará multijugador y el 26c añadirá recorridos a medida.
- **Documento y deshacer** (puros, `npm run test:editor`): `doc.js` (`{ meta, piezas, obstaculos, decoracion, rutaPrueba }`,
  cada operación devuelve un documento NUEVO —o el mismo si no cambia nada—: `placePiece`, `updateRef`, `addItem`, `setMeta`…;
  cambiar lo que afecta al juego borra la `rutaPrueba` → "sin probar"; nombre, par, tema y decoración no) y `history.js`
  (200 pasos, `begin()/end()` = arrastrar es UN paso, `dirty`, `replace` para la ruta que comprueba el servidor).
- **Paleta** (`paletteData.js`): TODAS las piezas, obstáculos y adornos en 7 grupos (suelos, rampas y saltos, curvas, agua y
  especiales, obstáculos móviles, obstáculos que actúan, decoración); `missingFromPalette()` lo comprueba. Miniaturas
  (`thumbnails.js`): cada elemento se dibuja UNA vez con un renderizador pequeño (una por fotograma) y se recuerda.
- **Propiedades** (`fields.js` + `editorUI.js`): las piezas, con una tabla mantenida a mano (`PIECE_EXTRA`: inclinación, altura,
  peralte, ancho, sube, baranda, fondo, profundidad, forma) más suelo, aspecto, estilo y material de pared, soportes y lados
  sin pared; los obstáculos, **generadas del esquema `params` de cada tipo** (los mismos límites que valida el servidor); la
  decoración, una tabla. Sin nada seleccionado: ajustes del hoyo (nombre, par, tema, tiempo recomendado, colinas, paredes y
  soportes de todo el hoyo).
- **Vista** (`editorView.js`): el hoyo es un `createWorld` de verdad (isla, cielo, obstáculos que se mueven) que se
  **reconstruye solo cuando cambia el documento y con un retardo de 140 ms** (más si el hoyo es grande: 1,2 × lo que tardó);
  cuadrícula del nivel, cursor, vista previa semitransparente (`ghost.js`: el `build` suelto de la pieza o del obstáculo, con caché:
  mover el ratón no calcula nada), selección amarilla y cajas rojas en las casillas con avisos. Medido (Chrome sin ventana):
  hoyos del juego (17–32 piezas) 90–175 ms; 306 piezas + 40 obstáculos, 270–430 ms (y 58 FPS).
- **Cámara** (`editorCamera.js`, sin Pointer Lock): Tab = 3D ⇄ cenital; clic derecho + arrastrar gira, clic central o
  Mayús + clic derecho desplaza, Mayús + rueda y +/− acercan, WASD mueve, Q/E giran, F encuadra.
- **Ratón y teclado** (`editorMain.js`, `picking.js`): clic = colocar (arrastrar = varias seguidas, `cellsBetween` no se salta
  casillas) o seleccionar si no hay nada elegido; clic derecho sin mover o Supr = borrar; rueda, AvPág/RePág o `[` `]` =
  nivel; R / Mayús+R = girar; flechas = mover lo seleccionado; Ctrl+Z / Ctrl+Y = deshacer y rehacer; Ctrl+S = guardar;
  P = probar; Esc = soltar la herramienta.
- **Avisos**: los de `buildCourse` (qué pieza y dónde, con un clic va a esa casilla), los que faltan (salida, hoyo) y los
  del servidor al guardar o probar; la pieza problemática se marca en rojo.
- **Probar**: el editor se esconde (conserva documento, historial, cámara y selección), el servidor arranca el hoyo en `prueba`
  y se juega como siempre; el menú tiene "Volver al editor" y un aviso fijo dice que se está probando. Si embocas, el servidor
  repite tus golpes y el editor guarda esa `rutaPrueba` ("Probado (sin guardar)"); al guardar, el servidor la vuelve a
  comprobar y el hoyo queda "Completado" y sale en el recorrido "Hoyos propios".
- **Guardar y compartir**: Abrir (lista con Abrir / Duplicar / Renombrar / Borrar con confirmación en la propia ventana),
  Exportar (descarga un `.json`) e Importar (lo valida el servidor con el mismo validador; da un id nuevo). El borrador sin
  guardar se conserva en `localStorage` (`aritzgolf.editorBorrador`) por si se recarga la página.
- **Integración** (`main.js`): pantalla `'editor'` (sin HUD ni chat; `body.screen-editor`), `routeByLobby` para los estados
  `editor` y `prueba`, y `golf.abrirEditor()` / `golf.editor` en desarrollo (`golf.editor.debug` da la cámara, la vista, el
  historial y `commit` para las capturas).
- **Pruebas**: `npm run test:editor` (historial, documento, paleta completa, campos y picking, en Node);
  `npm run test:customholes` (validador con 40 hoyos raros; servidor de verdad: abrir el editor solo el anfitrión, guardar,
  recargar, importar, duplicar, renombrar, borrar, reiniciar el servidor, la prueba del editor que solo ve el anfitrión, un amigo
  que recibe el hoyo y lo juega igual por la red, reconexión y entrada tardía en un hoyo propio, y que un hoyo propio recargado
  e importado da exactamente lo mismo en su ruta que el del juego).
