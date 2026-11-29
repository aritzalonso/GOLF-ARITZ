# Estructura de carpetas

(Movido de CLAUDE.md en el prompt 27 sin cambios. Para el resumen de la arquitectura, ver CLAUDE.md.)

```
GOLF/
├── CLAUDE.md             # Lo esencial (este archivo); el detalle, en docs/
├── .claude/agents/probador.md # Subagente que ejecuta pruebas y devuelve solo un resumen (prompt 27)
├── logs/                 # Registros completos de las pruebas (ignorada por git; prompt 27)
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
│   ├── lib/salida.js     # Filtro de la salida de las pruebas (una línea por prueba; --detalle lo desactiva; prompt 27)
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
