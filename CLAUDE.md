# ARITZ GOLF — minigolf 3D multijugador (red local), inspirado en Golf It!

**ARITZ GOLF** (nombre en `client/gameInfo.js`) es un juego de minigolf en 3D para jugar con
amigos en clase, cada uno desde su ordenador,
conectados a la misma red local. **No se va a publicar en internet.**

La **forma de jugar** debe ser lo más parecida posible a *Golf It!*:
- todos juegan a la vez;
- el golpe se da moviendo el ratón como si fuera un palo;
- la física es exagerada pero constante;
- el anfitrión configura la partida en una sala.

Todo el contenido debe ser **original**: modelos, hoyos, sonidos, nombre y logo.
No hay que copiar ni intentar recrear recursos, mapas ni la marca de Golf It!

## Cómo trabajar conmigo

- Háblame siempre en **español** y explica lo que haces de forma sencilla: estoy aprendiendo.
- Trabajamos **prompt a prompt**. Haz **solo** lo que pide cada prompt. No adelantes trabajo de
  prompts futuros, aunque lo veas en este archivo.
- Antes de cambios grandes, explícame el plan en pocas líneas y espera mi confirmación.
- Al terminar cada prompt, dime:
  1. qué has hecho;
  2. cómo probarlo paso a paso;
  3. qué debería ver si funciona.
- No añadas librerías que no estén en "Tecnologías" sin preguntarme.
- Usa **git**: haz un commit al terminar cada prompt que funcione, con mensaje en español.
- Si algo falla, explica la causa antes de arreglarlo.
- Código claro, con comentarios en español en las partes difíciles. Prefiero archivos pequeños
  con una sola responsabilidad antes que archivos enormes.
- Mantén actualizada la sección "Estado actual" al final de este archivo.
- **No leas todo `docs/`**: lee solo lo que pide la tarea (índice de abajo). Lo que aprendas o midas, apúntalo en
  el archivo de `docs/` que toque, no aquí: este archivo tiene que seguir siendo corto.

## Tecnologías

- **Node.js** (ES modules, `"type": "module"`), JavaScript puro (sin TypeScript).
- **Three.js**: gráficos 3D. También se usa **en el servidor**, solo para generar la geometría
  de los hoyos, sin dibujar nada.
- **Rapier** (`@dimforge/rapier3d-compat`): física. Funciona igual en el navegador y en Node.
- **Socket.IO** (`socket.io` y `socket.io-client`): comunicación en tiempo real.
- **Express**: servir el juego en modo partida.
- **Vite**: desarrollo y empaquetado del cliente.
- **lil-gui**: panel de ajustes en vivo, solo en modo desarrollo.
- **@fontsource/fredoka**: fuente redondeada de la interfaz (licencia OFL). Vite la empaqueta con
  el juego, así que funciona sin internet. Se importa el subconjunto `latin` (incluye á, ñ, ¡, ¿).
- **concurrently**: arrancar servidor y Vite a la vez en desarrollo.
- Mi ordenador usa **Windows**: los comandos deben funcionar en PowerShell.

## Unidades y medidas (valores iniciales, ajustables en `shared/constants.js`)

- 1 unidad = 1 metro. El eje Y apunta hacia arriba.
- Casilla de recorrido (`TILE_SIZE`): 2 × 2 unidades.
- Bola: radio 0.1.
- Copa del hoyo: radio 0.2 y profundidad 0.3.
- Paredes: alto 0.3 y grosor 0.15.
- Desnivel de una rampa (y de un nivel al siguiente): 0.5 por pieza.
- Borde bajo el suelo (`BASE_RIM`): 0.2. Por debajo, soportes de roca o madera hasta el terreno
  (prompt 13).
- Fuera de límites (`killY`): 2 por debajo del nivel más bajo del hoyo.

## Qué leer según la tarea (`docs/`)

| Si vas a… | Lee |
|---|---|
| Diseñar, retocar o validar un **hoyo** | `docs/guia-diseno-hoyos.md` (entera) y `docs/recorridos-y-piezas.md`; las notas medidas del recorrido en `docs/notas-hoyos/<recorrido>.md` (`pradera`, `valle`, `fortaleza`, `mazmorras`, `cascadas`, `torneo`; y `ventanas-20c.md`) |
| Añadir o cambiar una **pieza**, paredes, soportes, terreno o decoración | `docs/recorridos-y-piezas.md` |
| Añadir o cambiar un **obstáculo** (o un aspecto) | `docs/obstaculos.md` |
| Tocar la **física** de la bola, el rebote o la colisión entre bolas | `docs/fisica.md` |
| Tocar las **reglas**, la sala, la partida, el marcador o los ajustes | `docs/reglas-y-partida.md` |
| Tocar el **servidor** o la **red** (mensajes, instantáneas, reconexión) | `docs/red.md` |
| Tocar la **interfaz**, pantallas, **controles** o el golpe | `docs/cliente.md` |
| Tocar el **sonido**, la música o los efectos | `docs/sonido-y-efectos.md` |
| Tocar **temas**, texturas, agua, calidad o rendimiento | `docs/estilo-visual.md` |
| Tocar el **editor de hoyos** o los **hoyos propios** (JSON, validador, carpeta `hoyos-propios/`) | `docs/cliente.md` ("Editor de hoyos"), `docs/red.md` ("Hoyos propios y editor") y `docs/recorridos-y-piezas.md` ("Hoyos propios") |
| Usar F1–F4, `golf.*` de la consola o los **laboratorios** | `docs/depuracion.md` |
| Preparar o arreglar el **día de clase** (lanzador, conexión, /prueba, /ayuda) | `docs/dia-de-clase.md` |
| Saber qué se hizo en un prompt antiguo, la hoja de ruta o notas generales | `docs/historial.md` |

## Arquitectura en resumen

- **Servidor autoritativo** (`server/`): un ordenador (el del anfitrión) ejecuta el servidor; los demás abren el
  navegador en `http://IP:3000` (modo partida) o `:5173` (desarrollo, por Vite). Toda la física y las reglas se
  calculan en el servidor (bucle a 120 Hz con tiempo real, pasos fijos de 1/120 s); el cliente solo envía el golpe
  (dirección y velocidad), que el servidor valida. `index.js` (Express + Socket.IO, `--partida`, `--port`),
  `room.js` (sockets ↔ sala y partida; cada mensaje en un try/catch), `lobby.js` (sala), `game.js` (máquina de
  estados de la partida), `session.js` (el hoyo en juego). Detalle: `docs/red.md` y `docs/reglas-y-partida.md`.
- **Física compartida** (`shared/physics/`, sin DOM ni Node; RAPIER se pasa como parámetro): determinista en la
  misma máquina, rebote tipo PhysX (umbral 0,5 m/s), materiales (`SURFACES`), reposo canónico, colisión entre bolas
  opcional. API: `createPhysics(RAPIER, course)` → `addBall`, `hit`, `step(dt)`, `getState`, `drainEvents`…
  Detalle: `docs/fisica.md`.
- **Recorridos con piezas** (`shared/course/`): un hoyo es `{ id, nombre, par, tema, piezas: [{ tipo, x, z, rot,
  nivel }], obstaculos, decoracion, rutaPrueba, rutaAtajo… }` en `shared/holes/`; `buildCourse` lo convierte en
  partes etiquetadas (`suelo`, `pared`, `copa`…), las mismas para dibujar y para chocar. Paredes automáticas,
  soportes y una isla de terreno con semilla. Norte = −Z, Este = +X, casilla de 2 m, nivel de 0,5 m. Detalle:
  `docs/recorridos-y-piezas.md`.
- **Hoyos propios y editor** (prompt 26a): el anfitrión crea hoyos en un editor del navegador (`client/editor/`); son JSON con
  los mismos campos que `shared/holes/`, que el servidor VALIDA (`shared/holes/validateHole.js`), guarda en `hoyos-propios/`
  (`server/customHoles.js`) y manda por la red a los demás. "Completado" = el servidor repite la ruta de prueba y emboca; los
  completados forman el recorrido "Hoyos propios". Estados `editor` y `prueba` de la sala. Detalle: `docs/cliente.md`,
  `docs/red.md`, `docs/recorridos-y-piezas.md`.
- **Obstáculos** (`shared/obstacles/`): posición = función pura del tiempo del hoyo `pose(t)`; el servidor los
  mueve como cuerpos cinemáticos y el cliente los dibuja con la misma función (no van por red). Detalle:
  `docs/obstaculos.md`.
- **Reglas** (`shared/rules/`): golpes, fuera de límites (vuelve al último golpe), R, golpes máximos, tiempo y
  términos ("Birdie"…). Detalle: `docs/reglas-y-partida.md`.
- **Red**: Socket.IO, nombres en `shared/protocol.js`; instantáneas a 60/s con interpolación (50 ms) y reloj
  compartido; reconexión con llave por pestaña (2 min). Detalle: `docs/red.md`.
- **Cliente** (`client/`): Three.js sin física; pantallas entrada → sala ⇄ juego → final; golpe clásico (por defecto)
  o alternativo; sonido sintetizado; temas visuales por hoyo; calidad baja/media/alta (empieza en media y sugiere
  baja si va a < 45 FPS 10 s). Páginas sueltas `/prueba` (conexión) y `/ayuda` (instrucciones). Personalización
  SOLO VISUAL de la bola (prompt 25: dibujos, gorros, estelas y premios; catálogo en `shared/cosmetics.js`, viaja por
  la sala). Detalle: `docs/cliente.md`, `docs/sonido-y-efectos.md`, `docs/estilo-visual.md`.
- **Recorridos del juego** (`shared/courses/`): Pradera (3 hoyos), Valle de los Molinos, La Fortaleza, Las
  Mazmorras, Las Cascadas y El Torneo (6 hoyos y par 27 cada uno).
- **Sin internet**: nada de CDNs, fuentes ni texturas externas (todo empaquetado o generado); `npm run
  check:offline` lo comprueba.

## Pruebas: `npm test` y `npm run test:full`

- **`npm test`** (~1 min): lo esencial para el día a día, tras cada cambio. Temas, reglas, golpe clásico, `sim`,
  sonido, servidor con datos raros, hoyos desplazados (3) y, en CADA hoyo, la copa (B) y la ruta de prueba (E).
- **`npm run test:full`** (unos 55 min, casi todo `test:holes --ventanas`): TODO. Lo anterior más obstáculos, colisión, rebote, sala, red, partida,
  los 6 hoyos desplazados 0/50/100/200 m, `test:holes --ventanas` (putts, ventanas de fuerza y de tiempo, atajos,
  golpes al azar, recorridos enteros en un servidor de verdad), empaquetado y sin internet. **Antes de cada commit
  de un prompt** y antes de dar un hoyo por bueno. Tiene que pasar entero.
- Para un solo hoyo mientras se diseña: `npm run test:holes -- <id>` (A–K de ese hoyo).

## Comandos

- `npm install`: instalar dependencias.
- **Día de clase**: doble clic en **`Jugar ARITZ GOLF.bat`** (o `npm run jugar`): comprueba Node y las librerías,
  empaqueta si hace falta, arranca el modo partida en esa ventana (dirección en grande) y abre el navegador. Cerrar
  la ventana para el servidor. Ver `docs/dia-de-clase.md`.
- `npm test`: pruebas rápidas (~1 min). `npm run test:full`: todas (ver "Pruebas" arriba).
- `npm run test:shift`: el mismo hoyo desplazado 0/50/100/200 m da el mismo resultado (prompt 24).
- `npm run test:robust`: un cliente manda basura a todos los mensajes y el servidor sigue vivo (prompt 24).
- `npm run test:editor`: partes puras del editor de hoyos: historial (deshacer/rehacer), documento, paleta completa, campos y
  picking (prompt 26a).
- `npm run test:customholes`: hoyos propios: validador con hoyos raros y, con un servidor de verdad (~1 min; `--rapida` = solo el
  validador), editor solo para el anfitrión, guardar/recargar/importar/duplicar/renombrar/borrar, persistencia, un amigo que recibe
  el hoyo y lo juega igual, reconexión (prompt 26a).
- `npm run test:awards`: premios y catálogo de cosméticos, módulos puros (prompt 25).
- `npm run test:cosmetics`: cosméticos en la red con un servidor de verdad: ids inválidos, premios, llegan a todos,
  reconexión, límite de cambios, solo en la sala (prompt 25).
- `npm run check:offline`: el juego empaquetado no hace ninguna petición fuera del servidor local (Chrome).
- `npm run dev`: desarrollo. Arranca a la vez (concurrently) el servidor con `node --watch`
  (se reinicia solo al cambiar el código, y los clientes se reconectan solos) y Vite en el
  puerto 5173, que reenvía `/socket.io` al servidor (puerto 3000). Todos entran por Vite.
- `npm run partida`: empaqueta (`build`) y arranca el servidor en modo partida.
- `npm start`: solo arranca el modo partida (sirve `dist/` en el puerto 3000).
- `npm run build`: empaquetar el cliente.
- `npm run test:net`: prueba de red (servidor + dos clientes, determinismo servidor = local).
- `npm run test:obstacles`: pruebas de los obstáculos (OK/FALLO).
- `npm run test:lobby`: pruebas de la sala (OK/FALLO).
- `npm run test:game`: pruebas de la partida completa (OK/FALLO).
- `npm run test:holes`: ¿se puede embocar en todos los hoyos? Putts, copa, rutas de prueba,
  ventanas de los saltos, atajos y uniones (OK/FALLO/AVISO). `-- hole01`: solo ese hoyo.
- `npm run test:collision`: pruebas de la colisión entre bolas (prompt 20; 9, en el laboratorio): choque
  con y sin colisión, dos bolas en la salida, empujada al agua vuelve sin penalización, embocada y cañón
  no chocan, portal y cañón dejan fantasma, determinismo con 8 bolas, bolas apiladas, ascensor y cinta,
  y el coste por paso con 1 y 8 bolas.
- `npm run test:audio`: pruebas del sonido (prompt 21; 7 pruebas): evento → sonido, catálogo, límite de
  voces, sin Web Audio, `'rebote'` limitado, la simulación no cambia y la música.
- `npm run test:bounce`: pruebas de los presets de rebote (prompt 20b; 16 pruebas): ángulo de salida,
  velocidad conservada, sin dobles botes, determinismo, uniones = centro del tramo (20c) y "Actual" =
  los valores por defecto.
- `npm run test:stroke`: pruebas del golpe clásico (prompt 19): el mismo gesto a 30, 60 y 144 FPS da
  exactamente la misma velocidad, gestos rápido/suave, cancelar, tope hacia atrás, mínimo y ratón a
  1000 Hz frente a 125 Hz.
- `npm run check:course`: construir un hoyo en Node y mostrar un resumen.
- `npm run check:themes`: comprobar que todos los temas tienen todas las claves de `pradera.js` y un
  color para cada tag de los obstáculos (con todos sus aspectos).
- `npm run sim`: simular un golpe en Node y comprobar el determinismo
  (`npm run sim -- <ángulo> <velocidad> [--traza]`).
- `npm run test:rules`: pruebas automáticas de las reglas del hoyo (OK/FALLO por escenario).
- `npm run check:bounce`: tabla de medidas de la bola en el laboratorio (distancias, choques,
  salto, caídas, cruce del hoyo, materiales y, del 20b, la tabla del rebote con su referencia real).
  `npm run check:bounce -- --preset realista` (o `golfit`) mide con otro preset de rebote.

## Estructura de carpetas

```
GOLF/
├── CLAUDE.md             # Lo esencial (este archivo); el detalle, en docs/
├── INSTRUCCIONES.md      # Hoja de instrucciones para los amigos (la misma que /ayuda)
├── Jugar ARITZ GOLF.bat  # Lanzador del día de clase (doble clic) → scripts/launcher.js
├── package.json
├── vite.config.js        # Raíz client/, alias @shared, 3 páginas (juego, /prueba, /ayuda)
├── docs/                 # Documentación por tema (ver "Qué leer según la tarea") y notas-hoyos/
├── server/
│   ├── index.js          # Express + Socket.IO, arranque (--partida, --port, --reconexion), IP
│   ├── addresses.js      # IPv4 de red local y recuadro de direcciones
│   ├── room.js           # Une sockets, sala y partida: unirse, empezar, chat, reconexión
│   ├── lobby.js          # Sala (lógica): jugadores, llaves, anfitrión, ajustes, límite de chat
│   ├── session.js        # Hoyo en juego: física + reglas, bucle, instantáneas y eventos
│   ├── snapshot.js       # Construye las instantáneas
│   ├── bounceWorker.js   # Tabla del rebote en un hilo aparte (F1 → Rebote, prompt 20b)
│   ├── connectionTest.js # Espacio '/prueba' de Socket.IO: pings de la página /prueba y aviso en la consola (24)
│   ├── customHoles.js    # Hoyos propios (prompt 26a): carpeta hoyos-propios/, guardar, importar, "completado" (repite la ruta)
│   └── game.js           # Partida: máquina de estados (y editor/prueba), temporizador, marcador, clasificación
├── client/
│   ├── index.html
│   ├── prueba.html       # Página /prueba: "Conectado ✓" y el ping (prompt 24; código en pages/)
│   ├── ayuda.html        # Página /ayuda: hoja de instrucciones imprimible (prompt 24; pages/ayuda.css)
│   ├── pages/            # prueba.js, ayuda.js, pages.css y ayuda.css (prompt 24)
│   ├── fpsWatch.js       # Vigila los FPS: < 45 durante 10 s jugando → sugerir calidad baja (prompt 24)
│   ├── main.js           # Punto de entrada: pantallas (entrada, sala, juego) y bucle principal
│   ├── identity.js       # Preferencias (localStorage) y llave de reconexión (sessionStorage)
│   ├── gameEvents.js     # Avisos y efectos según los eventos de las reglas
│   ├── nameTags.js       # Nombres sobre las bolas de los demás
│   ├── ballPreview.js    # Vista previa 3D de la bola con dibujo y gorro (entrada y personalizar)
│   ├── awardsStore.js    # Premios ganados, en localStorage (prompt 25)
│   ├── cosmetics/        # Prompt 25: ballSkins (dibujos), hats (gorros), hatIcons, thumbnails, trailStyles
│   ├── matchView.js      # Partida: presentación, temporizador, marcador y pantalla final
│   ├── introCamera.js    # Vuelo de cámara de la presentación (por el camino principal)
│   ├── spectator.js      # Modo espectador (seguir a otro jugador)
│   ├── podium.js         # Podio 3D de la pantalla final
│   ├── world.js          # Mundo 3D de un hoyo (montar/desmontar): recorrido, isla, bolas, palo…
│   ├── snapshotBuffer.js # Búfer de instantáneas e interpolación (lerp/slerp, teletransportes)
│   ├── scene.js          # Renderizador, luces y sombra ajustada al recorrido
│   ├── settings.js       # Ajustes del cliente (calidad, cámara, ratón), editables en vivo
│   ├── quality.js        # Calidad baja/media/alta (se guarda en el navegador)
│   ├── camera.js         # Cámara orbital (y F4 depuración); más adelante espectador y libre
│   ├── roofFade.js       # Arco y túnel semitransparentes cuando tapan la bola (prompt 15)
│   ├── courseView.js     # Dibuja un hoyo (césped y otros materiales, madera, soportes, terreno…)
│   ├── holeMarks.js      # Marcas de medida en el suelo (campo "marcas" del hoyo)
│   ├── obstaclesView.js  # Dibuja los obstáculos y los mueve con pose(t)
│   ├── obstacleEffects.js# Efectos de los obstáculos (flechas, viento, humo, salpicaduras…)
│   ├── poolWater.js      # Shader del agua de las piezas 'agua' (profundidad, espuma, reflejo)
│   ├── waterShading.js   # Lo común de los dos shaders de agua: olas, reflejo del cielo, espuma
│   ├── shoreMap.js       # Mapa de orilla/profundidad del agua (se calcula una vez por hoyo)
│   ├── textures.js       # Fachada de las texturas (+ flechas, cinta, zócalo, alfombrilla, bandera)
│   ├── textures/         # Superficies con relieve: textureKit (caché, normales), grass, sand, ice,
│   │                     #   snow, rubber, stone, wood, rock + rockMaterial (triplanar), waterNormal;
│   │                     #   prompt 15: sillar (sillería), cobble (adoquines), carpet (alfombra);
│   │                     #   18b: dirt (tierra y labranza)
│   ├── environment.js    # Niebla, cielo, nubes, agua y vegetación; aplica la calidad
│   ├── sky.js            # Cúpula de cielo con shader y nubes low-poly
│   ├── water.js          # Agua del océano con shader (profundidad real, espuma en la costa)
│   ├── vegetation.js     # Colocación de árboles, rocas, flores… (InstancedMesh)
│   ├── vegetationModels.js # Modelos low-poly de la vegetación
│   ├── castleModels.js   # Torre, estandarte, barril, caja (prompt 15), reja y cadena colgante (17a)
│   ├── natureModels.js   # Roca musgosa, helecho, nenúfar y tronco caído (prompt 22a)
│   ├── torneoModels.js   # Tienda, puesto, banderines, escudo, lanza y gradas del torneo (prompt 23a)
│   ├── crowd.js          # Público de las gradas: figuras que celebran cuando alguien emboca (prompt 23a)
│   ├── waterfall.js      # Cascada decorativa: lámina que cae, espuma y bruma (prompt 22a)
│   ├── ruralModels.js    # Oveja, vaca, valla, molino de fondo (y sus aspas) y trigo (prompt 18a);
│   │                     #   mata de trigo baja y granero (18b)
│   ├── enclosure.js      # Recinto de muros altos con antorchas (mazmorras, prompt 15)
│   ├── torches.js        # Llamas de antorcha que parpadean y su halo (recinto y decoración)
│   ├── holeDecor.js      # Decoración puesta a mano (torres, estandartes, antorchas, rejas, cadenas,
│   │                     #   barriles; 18a: molinos, ovejas, vacas, vallas, trigo y caminos) y
│   │                     #   charcos de luz bajo las antorchas (17a)
│   ├── themes/           # Temas visuales (pradera, valle, castillo, mazmorras) y getTheme()
│   ├── flag.js           # Bandera a rayas con banderín que ondea y número del hoyo
│   ├── putter.js         # El palo: modo alternativo (tirar y soltar) y clásico (prompt 19)
│   ├── classicStroke.js  # Golpe clásico sin navegador: velocidad del palo con eventos en bruto (19)
│   ├── freeCamera.js     # Cámara libre (V): WASD, Q/E, Shift (prompt 19)
│   ├── preferences.js    # Opciones del jugador en el navegador: modo de golpe, sensibilidades… (19)
│   ├── putterModel.js    # Modelo 3D del putter (pala biselada, varilla cromada, empuñadura)
│   ├── aimArrow.js       # Chevrones animados de apuntar sobre el suelo
│   ├── ballTextures.js   # Hoyuelos (mapa de normales), dibujo de la bola y anillo suave
│   ├── readyRing.js      # Anillo que late alrededor de tu bola cuando está lista
│   ├── envMap.js         # Mapa de entorno (del propio cielo) para reflejos de bola y putter
│   ├── gameInfo.js       # Nombre del juego (ARITZ GOLF) y subtítulo
│   ├── actions.js        # sendShot(), resetBall(), replayHole(): mensajes al servidor
│   ├── editor/           # Prompt 26a: editor de hoyos: doc (documento inmutable), history (deshacer), paletteData, fields,
│   │                     #   picking, ghost, editorCamera, editorView, editorUI + editor.css, thumbnails y editorMain
│   ├── ballsView.js      # Bolas de todos (color, dibujo y gorro que no rueda; prompt 25)
│   ├── input.js          # Ratón (Pointer Lock) y teclado
│   ├── network.js        # Conexión Socket.IO, reloj compartido y simulador de mala red
│   ├── debug.js          # F2 alambre y F3 colisionadores (solo desarrollo)
│   ├── debugPanel.js     # Panel lil-gui, F1 (red, física y reglas del servidor…)
│   ├── audio/            # Prompt 21: synth, sounds (catálogo), voices, engine (Web Audio), gameSounds
│   │                     #   (evento → sonido), rolling, obstacleSounds, music, soundPanel (F1)
│   ├── effects/          # Prompt 21: pointsMaterial, trails (estelas), particles (polvo, chispas, confeti)
│   └── ui/               # customize (personalizar la bola, prompt 25); theme.css, icons.js, logo, HUD, avisos, menú, conexión, entry
│                         #   (entrada), lobby (sala), courseCards y courseThemes (tarjetas de recorrido), chat, holeIntro,
│                         #   scoreboard, finalScreen; options (menú de opciones, prompt 19); strokeTutorial (21);
│                         #   qualityPrompt (aviso "¿pasar a calidad baja?", B / N, prompt 24)
├── scripts/
│   ├── checkCourse.js    # Comprueba un hoyo en Node (npm run check:course)
│   ├── checkThemes.js    # Todos los temas tienen todas las claves y colores (npm run check:themes)
│   ├── simShot.js        # Simula un golpe y comprueba el determinismo (npm run sim)
│   ├── testRules.js      # Pruebas de las reglas (npm run test:rules)
│   ├── bounceCheck.js    # Mide la bola en el laboratorio (npm run check:bounce)
│   ├── testNet.js        # Prueba de red con servidor + dos clientes (npm run test:net)
│   ├── testObstacles.js  # Pruebas de los obstáculos (npm run test:obstacles)
│   ├── testLobby.js      # Pruebas de la sala (npm run test:lobby)
│   ├── testGame.js       # Pruebas de la partida completa (npm run test:game)
│   ├── testHoles.js      # ¿Se puede embocar en todos los hoyos? Rutas, saltos… (test:holes)
│   ├── testClassicStroke.js # Golpe clásico: mismo gesto = misma fuerza a 30/60/144 FPS (test:stroke)
│   ├── testCollision.js  # Colisión entre bolas: choques, fantasmas, empujones, determinismo (20)
│   ├── testAudio.js      # Sonido: evento → sonido, catálogo, voces, 'rebote' limitado, determinismo (21)
│   ├── testBounce.js     # Presets de rebote: ángulo, velocidad, sin dobles botes, determinismo (20b)
│   ├── holeRoutes.js     # Jugar rutas, ventanas de saltos, atajos, botes y la prueba B de la copa
│   ├── runTests.js       # npm test (rápidas) y npm run test:full (todas) (prompt 24)
│   ├── testShift.js      # El mismo hoyo desplazado 0/50/100/200 m da lo mismo (test:shift, prompt 24)
│   ├── testRobust.js     # El servidor aguanta datos raros de un cliente (test:robust, prompt 24)
│   ├── testEditor.js     # Editor: historial, documento, paleta, campos y picking (test:editor, prompt 26a)
│   ├── testCustomHoles.js # Hoyos propios: validador y servidor de verdad (test:customholes, prompt 26a)
│   ├── testAwards.js     # Premios y catálogo de cosméticos (test:awards, prompt 25)
│   ├── testCosmetics.js  # Cosméticos en la red (test:cosmetics, prompt 25)
│   ├── checkOffline.js   # Sin peticiones fuera del servidor local (check:offline, prompt 24)
│   └── launcher.js       # Lanzador del día de clase (lo abre "Jugar ARITZ GOLF.bat", prompt 24)
└── shared/
    ├── constants.js
    ├── protocol.js       # Nombres de todos los mensajes de red
    ├── players.js        # Jugadores: máximo, nombres, colores, reconexión, límites del chat y de cosméticos
    ├── cosmetics.js      # Catálogo de dibujos, gorros y estelas (y premios que los desbloquean; prompt 25)
    ├── awards.js         # Qué premios se ganan con lo que pasa (puro; prompt 25)
    ├── lobbySettings.js  # Ajustes de la sala: esquema, valores por defecto y validación
    ├── courses/          # Catálogo de recorridos: pradera (3 hoyos) y 5 vacíos; courseStats…
    ├── physics/
    │   ├── createPhysics.js   # Mundo Rapier, paso fijo y API
    │   ├── ball.js            # Bola: rodadura, suelo, rebote tipo PhysX, parada, hoyo, golpe
    │   ├── courseColliders.js # Colisionadores del recorrido y sensor del hoyo
    │   ├── materials.js       # Material de cada parte y reglas de combinación de Rapier
    │   ├── shotStats.js       # Medidor del último golpe (distancia, altura, botes…)
    │   ├── queries.js         # Consultas de solo lectura (rayos, formas) para las pruebas
    │   ├── obstacleBodies.js  # Cuerpos fijos y cinemáticos de los obstáculos, zonas y cintas
    │   ├── obstacleActions.js # Acciones de los obstáculos sobre la bola y captura del cañón
    │   ├── ballCollisions.js  # Colisión entre bolas: despertar, rebote, fantasmas, separar (prompt 20)
    │   ├── bouncePresets.js   # Presets de rebote: Actual, Realista, Golf It (prompt 20b)
    │   ├── bounceTable.js     # Tabla de medidas del rebote con su referencia real (prompt 20b)
    │   ├── wallWeld.js        # Paredes soldadas para WALL_JOINT_FIX (prompt 20b)
    │   ├── water.js           # Agua: rebote de piedra o se hunde
    │   └── params.js          # Parámetros editables en vivo (y copia de SURFACES)
    ├── obstacles/
    │   ├── index.js           # Registro de tipos de obstáculo
    │   ├── buildObstacles.js  # Datos del hoyo → instancias con poseAt(t)
    │   ├── params.js          # Validación de parámetros con avisos
    │   ├── parts.js           # Piezas visuales + colisionadores, ease()
    │   └── types/             # molino, barra, plataforma, pendulo, puerta, acelerador,
    │                          #   seta, trampolin, cinta, ventilador, teletransporte, canon,
    │                          #   puenteLevadizo, trampilla, ariete, paja (+ hinge.js, bisagras),
    │                          #   molinoGrande y noriaGrande (prompt 18a)
    ├── course/
    │   ├── grid.js       # Convenciones de la cuadrícula: lados, rotación, casillas
    │   ├── geometry.js   # Geometría de bajo nivel (bloques, polígonos, copa, uniones en T…)
    │   ├── pieces.js     # Tipos de pieza (registro) y las básicas
    │   ├── pieceKit.js   # Ayudas para piezas: paredes que siguen el suelo, rejillas…
    │   ├── jumpPieces.js # rampa-salto, caida, joroba
    │   ├── bankedPieces.js # curva-peraltada, pasarela
    │   ├── tubePieces.js # medio-tubo, tubo
    │   ├── castlePieces.js # puente, arco, tunel, hueco (prompt 15) y muralla (16a)
    │   ├── fieldPieces.js # trigal y sendero (prompt 18b)
    │   ├── walls.js      # Paredes automáticas, postes y remates
    │   ├── wallStyles.js # Estilos de pared: remate de madera, albardilla y almenas (prompt 15)
    │   ├── supports.js   # Soportes bajo el recorrido: roca, madera o muralla, cuál en cada casilla
    │   ├── supportShapes.js # Geometría de los soportes: columna de roca, muralla, pilar, viga, cruz…
    │   ├── terrain.js    # Isla de terreno determinista alrededor del recorrido
    │   ├── random.js     # Números aleatorios y ruido con semilla (deterministas)
    │   └── buildCourse.js# Constructor: datos del hoyo → partes etiquetadas
    ├── rules/
    │   ├── holeRules.js  # Reglas de un hoyo: golpes, fuera, R, embocar, máximo
    │   └── scoreTerms.js # "Hoyo en uno", "Birdie", "Bogey"…
    └── holes/            # validateHole.js (validador de hoyos propios) y playRoute.js (jugar una ruta; prompt 26a), hole01–03, valle1–6, fortaleza1–6, mazmorras1–6, cascadas1–6, torneo1–6, lab.js, labCastillo.js, prueba.js (hoyo de
                          #   pruebas), intro.js, index.js y shiftHole.js (mover un hoyo entero, prompt 24)
```

## Estado actual

- Prompt actual: "26a" del usuario terminado: editor de hoyos para una persona (el anfitrión), hoyos propios en JSON que el
  servidor valida y manda por la red, "Probar" al instante, guardar/abrir/duplicar/renombrar/borrar, exportar/importar y el
  recorrido "Hoyos propios" en la sala (`test:editor`, `test:customholes`). Siguiente: 26b (editor multijugador) y 26c
  (recorridos a medida), cuando los pidas.
- Lo hecho en cada prompt (del 1 al 26a), la hoja de ruta original y las notas generales: `docs/historial.md`.
- Hay 6 recorridos jugables (33 hoyos) más los laboratorios `lab` y `lab-castillo` y el hoyo `prueba`.
