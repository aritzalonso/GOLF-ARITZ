# Historial del proyecto

Hoja de ruta original, lo hecho en cada prompt y notas generales. Movido tal cual desde CLAUDE.md en el prompt 24.

## Hoja de ruta (cada punto será un prompt)

1. Preparar el proyecto
2. Sistema de piezas y primer hoyo de prueba (solo visual)
3. Física compartida con Rapier y panel de ajustes (incluye parada de bola y detección del hoyo)
4. Cámara, Pointer Lock y golpe en modo alternativo
5. Reacción del juego: fuera de límites, reinicio con R y avisos
6. Servidor, red e interpolación (física al servidor) — y 6b: bola como la de Golf It!
   (rebote tipo PhysX, materiales y laboratorio)
7. Obstáculos, parte 1: molino, barra, plataforma, péndulo y puerta (y hole02)
8. Obstáculos, parte 2, y elementos especiales (aceleradores, agua, zonas prohibidas…)
9. Pantalla de entrada, sala de espera con anfitrión y ajustes, nombres flotantes y chat
10. Máquina de estados: temporizador, golpes máximos, espectador, marcador, paso de hoyo y final
11. Colisión entre bolas
12. Golpe en modo clásico
13. Cámara libre, opciones e interfaz pulida
14. Primer recorrido completo de 9 hoyos (con las piezas y la validación del 12)
15. Sonido y efectos
16. Extras: segundo recorrido, personalización y editor

Hecho fuera de orden: 11a (arreglo urgente: embocar en hole03) y "12" del usuario: piezas nuevas,
validación de hoyos y hole01 de muestra (el "golpe en modo clásico" sigue pendiente), y "13" del
usuario: reposo idéntico, soportes y hole02/hole03 nuevos (no es el 13 de esta lista), y "14" del
usuario: recorridos preparados, texturas con relieve, agua y guía de diseño (los 5 recorridos nuevos
se rellenarán en los siguientes prompts), y "15" del usuario: tema castillo medieval (temas, piezas,
decoración y obstáculos; los hoyos, después), y "16a" del usuario: La Fortaleza, hoyos 1 a 3, y
"16b" del usuario: La Fortaleza, hoyos 4 a 6, y "17a" del usuario: Las Mazmorras, hoyos 1 a 3, y
"17b" del usuario: Las Mazmorras, hoyos 4 a 6, y la regla de momento, y "18a" del usuario: arreglar
Pradera (regla del 15 %) y Valle de los Molinos, hoyos 1 a 3, y "18b" del usuario: Valle de los
Molinos, hoyos 4 a 6, y "19" del usuario: golpe clásico (el 12 de esta lista), opciones y cámara libre
(parte del 13), y "20" del usuario: colisión entre bolas (el 11 de esta lista), y "20b" del usuario:
medir el rebote y presets de rebote en vivo, y "20c" del usuario: uniones de pared limpias por defecto, y
"21" del usuario: sonido, efectos visuales y tutorial del golpe (el 15 de esta lista), y "22a" del usuario:
Las Cascadas, hoyos 1 a 3, y "22b" del usuario: Las Cascadas, hoyos 4 a 6, y revisión del hoyo 3, y "23a" del
usuario: El Torneo, hoyos 1 a 3, tema `torneo`, público y ajuste del aviso de ventanas, y "23b" del usuario: El
Torneo, hoyos 4 a 6 y endurecer los hoyos 1 a 3, y "24" del usuario: arreglo de raíz de la copa lejana, preparar el
día de clase y repartir CLAUDE.md en docs/, y "25" del usuario: personalización de la bola (dibujos, gorros,
estelas y premios).

(En el prompt 7 se cambió el orden: los obstáculos van antes que la sala, los nombres y el
marcador. En el prompt 9 se juntaron la entrada y la sala.)

## Hecho en cada prompt

- Prompt 1: repositorio git propio, `package.json` (`"type": "module"`), Vite con raíz en
  `client/`, salida en `dist/`, `server.host = true` y alias `@shared` → `shared/`;
  `shared/constants.js`; contador de FPS; Rapier se inicializa y escribe su versión en consola.
- Prompt 2: sistema de piezas con paredes automáticas (`shared/course/`), hoyo de prueba
  `shared/holes/hole01.js` (par 4, usa todos los tipos), `npm run check:course`, dibujo del
  hoyo en el cliente (`courseView.js`, damero de césped, bandera), bola en el spawn, cámara de
  inspección con OrbitControls y F2 para el modo alambre.
- Prompt 3: módulo `shared/physics/` (colisionadores trimesh, sensor del hoyo, materiales,
  rodadura, parada, golpe, eventos), bola con física en el cliente e interpolada, textura de
  rayas, panel lil-gui (F1), colisionadores (F3), aviso "¡Dentro!" y `npm run sim`.
- Prompt 4: `input.js` (ratón/teclado por fotograma, Pointer Lock), cámara en tercera persona
  con suavizado y sin atravesar paredes (rayo), F4 con OrbitControls, golpe en modo
  alternativo con putter visible (`putter.js`, `putterModel.js`), flecha y barra de fuerza,
  mira, contador "Golpes: N", `actions.js` con `sendShot()` y `client/settings.js`.
- Prompt 5: módulo `shared/rules/` (golpes, fuera de límites, reaparición, R con espera y
  penalización, embocar con término, golpes máximos), `npm run test:rules` (8 escenarios),
  avisos (`ui/notices.js`: grande central + lista lateral), panel temporal de fin de hoyo
  (Enter repite), HUD con nombre del hoyo, par y "Golpes: N / máx", tecla R, "Reiniciar hoyo"
  en el panel y `window.golf` en desarrollo.
- Prompt 5b: menos rebote (`WALL_RESTITUTION` 0,45 + pérdida extra en choques fuertes) y sin
  botes en el suelo (`MAX_GROUND_BOUNCE_UP`), con sus constantes en el panel F1 y
  `npm run check:bounce`.
- Prompt 5c: gran mejora visual. Isla de terreno determinista con física (tocarla = fuera,
  motivo `'terreno'`), agua con shader, cielo con sol y nubes, vegetación instanciada, césped
  con franjas, baranda de madera con remate redondeado, zócalo de tierra, aro del hoyo,
  bandera que ondea con número, alfombrilla y marcadores, tema `pradera`, calidad
  baja/media/alta y draw calls en el contador. `npm run test:rules` tiene 10 escenarios.
- Prompt 5d: nombre ARITZ GOLF, fuente Fredoka, sistema de estilo de la interfaz, HUD
  rediseñado (hoyo/par, golpes, mira, barra de fuerza, ayuda con H), avisos con colores por
  resultado e iconos, menú de inicio/pausa con logotipo y controles, tarjeta de fin de hoyo,
  bola de golf con hoyuelos y barniz, anillo de "lista", putter metálico nuevo, chevrones al
  apuntar y reflejos con un mapa de entorno del propio cielo. Panel F1 cerrado al empezar.
- Prompt 6: servidor autoritativo (`server/`), protocolo (`shared/protocol.js`), instantáneas
  a 60/s con interpolación y teletransportes, reloj compartido, reconexión, varios jugadores a
  la vez en el mismo hoyo (colores de paleta, "Jugador N"), mundo reconstruible
  (`client/world.js`), panel "Red" con simulador de mala red, `npm run dev` con concurrently y
  proxy de Vite, `npm start` / `npm run partida` y `npm run test:net` (5 comprobaciones).
- Prompt 6b: rebote como PhysX con `BOUNCE_THRESHOLD` (0,5 m/s) aplicado por `ball.js`
  (Rapier con rebote 0); fuera `MAX_GROUND_BOUNCE_UP` y `WALL_HARD_HIT_*`;
  `CUP_LIP_MAX_UP_SPEED` se queda porque la prueba lo demuestra necesario. Tabla `SURFACES`
  (césped, madera, piedra, hielo, nieve, goma, arena) con rozamiento, rebote y rodadura;
  `material`, `materialPared` y `abierto` en las piezas; laboratorio `lab.js` con marcas,
  carpeta "Laboratorio" en F1, `golf.cargarHoyo`, medidor `shotStats.js` y `check:bounce`
  nuevo. Resultado: la bola bota (3 botes al caer sobre césped, 10 sobre goma), vuela al saltar
  y en los choques de frente conserva ~60 % de la velocidad (antes ~40 %).
- Prompt 7: sistema de obstáculos (`shared/obstacles/`) con molino, barra, plataforma,
  péndulo y puerta; cuerpos cinemáticos con `pose(t)` y tiempo del hoyo `ht` en las
  instantáneas (no se envían por red); superficie móvil (parada y rodadura relativas, golpe
  sumado), último golpe anclado a la plataforma, antiatravesar; zona de obstáculos y ascensor
  en el laboratorio; `hole02` "El molino del prado" (par 4) y `npm run test:obstacles`
  (7 pruebas). Hoja de ruta reordenada.
- Prompt 8: obstáculos que actúan (acelerador, seta, trampolín, cinta, ventilador,
  teletransporte, cañón) con zonas y acciones (`obstacleActions.js`), evento `'obstaculo'` a los
  clientes con efectos visuales, pieza `agua` (rebote de piedra o "¡Al agua!"), carriles en el
  laboratorio, `hole03` "La isla del cañón" (par 4: acelerador → trampolín sobre el lago →
  arena → cinta → cañón a la isla con setas) y `test:obstacles` con 15 pruebas.
- Prompt 9: pantalla de entrada (nombre, 8 colores, vista previa 3D), llave por pestaña y
  reconexión de 2 min, sala (`server/lobby.js` + `server/room.js`) con anfitrión, ajustes
  validados (golpes máximos y penalización ya se aplican), recorrido "pradera" y "Empezar" /
  "Volver a la sala", pantalla de sala con el hoyo girando de fondo y la dirección para unirse,
  nombres sobre las bolas, avisos con nombres, chat con límite y mensajes del sistema,
  `npm run test:lobby` (6 pruebas) y `test:net` adaptado al nuevo flujo.
- Prompt 10: `server/game.js` (cargando → jugando → resultados → … → final, y libre para
  depurar), `'listo'`, temporizador con la hora del servidor, máximo + 2 por tiempo o ausencia,
  hoyos perdidos con asterisco, espectador, bolas que desaparecen al acabar, marcador con Tab y
  entre hoyos, presentación con vuelo de cámara, pantalla final con podio 3D y confeti, "Jugar
  otra vez", comandos `golf.saltarHoyo/tiempo/terminarPartida`, `--escala-tiempo` y
  `npm run test:game` (7 pruebas). Se quitaron `'repetirHoyo'` y la tarjeta temporal.
- Prompt 11a: arreglado "no se puede embocar en hole03": el terreno estaba en el mismo plano
  que el fondo de la copa y la bola salía "fuera: terreno" al caer rodando (ahora
  `BELOW_COURSE` = 0,4 m y `buildCourse` avisa). `npm run test:holes` (putts alrededor de
  cada copa, copa alcanzable, red de seguridad y flujo real), red de seguridad del borde,
  "Terminar hoyo" del anfitrión con confirmación (`test:game`: 8 pruebas), fuera el ajuste de
  salto y "Tiempo por hoyo" ya sin "próximamente".
- Piezas nuevas, validación y hole01 de muestra: 7 piezas (`rampa-salto`, `pasarela`,
  `curva-peraltada`, `caida`, `joroba`, `medio-tubo`, `tubo`) con su zona en el laboratorio;
  parámetros y lados calculados por pieza, lados de caída, reparación de uniones en T,
  contactos de arista descartados en el rebote; `rutaPrueba`/`rutaAtajo`/`atajos` y
  `test:holes` con rutas, ventanas de saltos, atajos al azar y uniones limpias; hole01 nuevo
  "El salto del barranco" (par 5, ~48 m, 3 niveles, 2 saltos + atajo, pasarela, 2 curvas
  peraltadas, medio tubo, acelerador y setas); el antiguo pasa a `prueba.js`; presentación por
  el camino (`camara`, duración según el largo), isla y vegetación que crecen con el hoyo,
  sombra más fina en hoyos grandes, `golf.vista()`.
- "13" del usuario: reposo canónico de la bola (`Fixed` o anclada a la plataforma; prueba I),
  paso de calentamiento de Rapier, `momento` en las rutas; soportes de roca y madera con física
  (fuera = 'caida') en vez del zócalo, que queda en un borde fino; aros de los tubos sin
  repetirse en las uniones; hole02 "El molino del prado" y hole03 "La isla del cañón" rehechos
  (par 5 los dos, con ruta, atajo y ventanas medidas).
- "14" del usuario: catálogo de 6 recorridos (`courseStats`, `isCourseAvailable`; los 5 vacíos salen como
  "próximamente" y el servidor los rechaza) y tarjetas en la sala; texturas rehechas con mapa de
  normales (`client/textures/`: césped, arena, hielo, nieve, goma, piedra, madera y roca en
  triplanar), caché, tamaño según la calidad (256 / 512 / 1024) y `golf.calidad`; agua nueva
  (profundidad, espuma y reflejo del cielo, con `shoreMap.js`); contador F1 con triángulos y
  texturas; sección "Guía de diseño de hoyos"; `test:lobby` pasa a 7 pruebas.
- "15" del usuario: temas `castillo` (exterior al atardecer, torres y estandartes) y `mazmorras`
  (interior sin techo: oscuridad, niebla cercana, recinto de muros con antorchas), con la tarjeta
  de la sala en el propio tema y `golf.tema()`; estilos de pared `piedra` y `almena` (misma
  física), soportes `muralla` (contrafuertes y saeteras), material `alfombra` y aspectos de suelo
  (losas, adoquines, tablones, alfombra); piezas `puente`, `arco`, `tunel` (con `techo` que la
  cámara no choca y se funde) y `hueco`; aspectos rastrillo, hacha/cuchilla, catapulta y noria;
  obstáculos `puente-levadizo`, `trampilla` y `ariete`; la bola anclada se suelta si su suelo se
  inclina; laboratorio `lab-castillo`; `check:themes`; `test:obstacles` pasa a 21 pruebas.
- "16a" del usuario: los 3 primeros hoyos de La Fortaleza (el recorrido deja de estar
  "próximamente"), la pieza `muralla` (lienzo inalcanzable, sin avisos), `decoracion` en los hoyos
  (`holeDecor.js`, `torches.js`), el tablero del puente levadizo y las hojas de la trampilla con los
  cantos redondeados (lanzaban la bola) y los FPS de las mazmorras medidos.
- "16b" del usuario: hoyos 4 a 6 de La Fortaleza (6 hoyos, par 27, dificultad 4), regla del camino
  seguro asequible (cada golpe ≥ 15 %) en la Guía y prueba J en `test:holes`, `pared` en las piezas,
  obstáculo `paja` (`test:obstacles` pasa a 22 pruebas), F cuenta como bueno un salto que emboca, y
  el hoyo 3 arreglado para cumplir la regla (con el golpe 1 del hoyo 1 recentrado).
- "17a" del usuario: los 3 primeros hoyos de Las Mazmorras (el recorrido deja de estar
  "próximamente"); clave de tema `visibility` (bola con brillo y halo de su color, anillo y flecha
  más visibles, bordes peligrosos en ámbar con el tag `borde`, charcos de luz bajo las antorchas y
  metal de los obstáculos con brillo), decoración `reja`, `cadena` y `barril`, `cadenas` en la
  plataforma, y FPS medidos.
- "17b" del usuario: hoyos 4 a 6 de Las Mazmorras (6 hoyos, par 27); regla de MOMENTO (≥ 25 % del
  ciclo) y "el atajo nunca más fácil que el camino seguro" en la Guía; J mide también el tiempo (FALLO
  si < 25 %); arreglados hole02, mazmorras1, mazmorras2 y fortaleza4 (ver Notas); aspectos `runas`
  (teletransporte) y `railes` (cinta), decoración `luz`, y `pendulo.periodo` hasta 12 s.
- "18a" del usuario: Pradera cumple la regla del 15 % en todos los golpes del camino seguro (hole01,
  hole02 y hole03 retocados, ver Notas) y baja a dificultad 2; Valle de los Molinos con 3 hoyos (par 13,
  dificultad 3), tema `valle`, obstáculos `molino-grande` y `noria-grande`, `puente` con `fondo: 'agua'`,
  `terreno.colinas`, decoración rural (molinos, ovejas, vacas, vallas, trigo, caminos), `rutaAlternativa`
  en `test:holes` y `test:obstacles` con 24 pruebas.
- "18b" del usuario: hoyos 4 a 6 del Valle (6 hoyos, par 27); piezas `trigal` y `sendero` (zona-fuera),
  aspecto de suelo `tierra`, `medio-tubo` con `sube: 2`, aspectos `grano`, `compuerta`, `molinillo` y
  `esclusa`, decoración `granero` y trigo automático en los trigales; `test:obstacles` con 25 pruebas.
- "19" del usuario: golpe CLÁSICO por defecto (`classicStroke.js`, independiente de los FPS, con
  `npm run test:stroke`), menú de opciones (`ui/options.js`, `preferences.js`), cámara libre con V
  (`freeCamera.js`), la fuerza dada tras el golpe, y valle6 con esclusas en diagonal sobre pozos de agua
  (`test:obstacles` con 26 pruebas).
- "20" del usuario: colisión entre bolas (`ballCollisions.js`): bolas sólidas y fantasma con grupos de
  Rapier, la parada se despierta antes del choque, rebote 0,8 casi sin rozamiento, bolas atascadas que
  se separan, empujón sin golpe ni penalización ("NOMBRE te ha dado"), fantasmas semitransparentes,
  ajuste de la sala activo, `test:collision` (9 pruebas) y la D de `test:holes` con y sin colisión.
- "20b" del usuario: el rebote medido (tabla en `check:bounce` y en F1) y sus causas (uniones de
  pared, contactos de arista, umbral, giro); parámetros `WALL_JOINT_FIX` (paredes soldadas en vivo),
  `WALL_SPIN_ALIGN`, `WALL_RESTITUTION` y `WALL_FRICTION`; presets Actual (por defecto, sin cambios),
  Realista y Golf It en F1 → Rebote, para todos al momento; `npm run test:bounce` (13 pruebas).
- "20c" del usuario: `WALL_JOINT_FIX = 1` por defecto ("Actual + uniones limpias"); el selector de
  rebote solo en desarrollo; `test:bounce` con la prueba de uniones (16 pruebas, sin avisos); los 21
  hoyos revalidados sin cambiar ninguno.
- "21" del usuario: sonido sintetizado (36 sonidos, posicional, 24 voces, M, buses y volúmenes en
  Opciones), evento `'rebote'` limitado, rodar y obstáculos calculados en el cliente, música por tema
  (apagada por defecto), estelas, partículas, temblor de cámara, tutorial animado del golpe clásico,
  F1 → Sonido y `npm run test:audio` (7 pruebas). La simulación no cambia: `sim` y `test:holes` dan lo
  mismo que antes.
- "22a" del usuario: Las Cascadas con 3 hoyos (par 13, dificultad 4; deja de estar "próximamente"):
  - tema `cascadas` con su tarjeta;
  - aspectos `corriente` (cinta), `tronco` y `hoja` (plataforma);
  - decoración `cascada` (con sonido), `roca`, `helecho`, `nenufar` y `tronco`;
  - los huecos seguidos sin faldones entre ellos;
  - `test:holes` D juega los 5 recorridos.
- "22b" del usuario: Las Cascadas con 6 hoyos (par 27; los nuevos miden 35–45 m):
  - hoyo 3 alargado y endurecido (antes se emboca en 4 con par 5); atajo ahora en 3;
  - `cascadas4` "La cascada" (zigzag de tres terrazas con medios tubos y rampas; atajo: tirarse por el borde),
    `cascadas5` "La cueva tras la cascada" (tema `cueva`: arcos, túneles, corriente y cuatro cámaras de paja;
    atajo: caída por la boca) y `cascadas6` "El gran salto" (tronco, ascensor, catapulta y cascada gigante);
  - tema `cueva`, decoración de cascadas gigantes y `test:holes` D juega los 6 hoyos de Las Cascadas.
- "23a" del usuario: El Torneo con 3 hoyos (par 13, dificultad 5; deja de estar "próximamente"):
  - la prueba F ya no avisa de "ventana demasiado ancha" en los sitios de parada del camino seguro
    (`salto.tipo: 'parada'`): desaparecen los 4 avisos de Las Cascadas y no queda ningún AVISO en `test:holes`;
  - tema `torneo`; aspectos `lanza` (barra) y `valla` (paja), con la prueba 19 de `test:obstacles` (14 aspectos);
  - decoración nueva (tienda, puesto, escudo, lanza, banderín que ondea, gradas) y público que celebra al emboca;
  - hoyos `torneo1`–`3`; `test:holes` D juega los seis recorridos (187 pruebas OK); `test:lobby` ya no
    necesita un recorrido vacío.
- "23b" del usuario: El Torneo con 6 hoyos (par 27): `torneo4`–`6`, aspectos de la herrería, el mercado y la gran
  final, pieza `brasas` y la comprobación K de `test:holes`; `torneo1`–`3` endurecidos (ver
  `docs/notas-hoyos/torneo.md`).
- "24" del usuario:
  - el fallo de "la copa lejana" arreglado de raíz (`circlePoints` girado medio segmento; ver "La copa y los rayos"
    en `docs/fisica.md`), `shiftHole` y `npm run test:shift`; torneo6 de vuelta a su sitio (sin `SHIFT`);
  - torneo4: el hoyo en lo alto de la rampa, ruta en 4 = par, atajo del tablón más estrecho;
  - día de clase (`docs/dia-de-clase.md`): `Jugar ARITZ GOLF.bat` + `scripts/launcher.js`, dirección del Wi-Fi en
    letras grandes y aviso de enchufar el portátil, `/prueba` (con aviso en la consola), `/ayuda` +
    `INSTRUCCIONES.md`, dirección grande con "Copiar" y "No puedo conectarme" en la sala, aviso de calidad baja
    (< 45 FPS durante 10 s), servidor robusto (`npm run test:robust`) y `npm run check:offline`;
  - CLAUDE.md repartido en `docs/` (de 2.322 a ~350 líneas; comprobado línea a línea que no se pierde nada) y
    `npm test` (rápido, ~1 min) / `npm run test:full` (todo).
- "25" del usuario: personalización de la bola, solo visual (ver `docs/cliente.md`, "Personalización de la bola"):
  - `shared/cosmetics.js` (8 dibujos, 14 gorros + 4 de premio, 8 estelas + 1 de premio) y `shared/awards.js`
    (premios: aureola, medalla del atajo, corona, bufón y estela dorada; `npm run test:awards`);
  - mensaje `'cosmeticos'` (solo en la sala, con límite de cambios; `npm run test:cosmetics`), los cosméticos llegan
    a todos por la sala y se conservan al reconectar;
  - cliente: dibujos con el color real del jugador, gorros que no ruedan (orientados y con bamboleo), estelas con
    formas en un solo `Points`, pantalla de personalización en la entrada y la sala, iconos de gorro en la sala y el
    marcador, gorros en el podio y aviso "¡Nuevo premio desbloqueado!".
- "26a" del usuario: editor de hoyos (una persona), hoyos que viajan por la red y hoyos propios (ver `docs/cliente.md`, "Editor de
  hoyos", y `docs/red.md`, "Hoyos propios y editor"):
  - `shared/holes/validateHole.js` (validador con lista blanca y límites), registro dinámico de hoyos propios, `playRoute.js`
    (jugar una ruta, movido de `scripts/holeRoutes.js`) y `server/customHoles.js` (carpeta `hoyos-propios/`, "completado" solo si
    el servidor repite la ruta y emboca);
  - estados `editor` y `prueba`, mensajes del editor solo para el anfitrión, `S2C.CUSTOM_HOLES` y `holeData` en la bienvenida;
  - cliente: `client/editor/` (documento inmutable con deshacer/rehacer, paleta con miniaturas, panel de propiedades, avisos con
    la pieza en rojo, cámara 3D/cenital, probar con "Volver al editor", abrir/duplicar/renombrar/borrar, exportar/importar,
    borrador) y recorrido "Hoyos propios" en la sala;
  - pruebas nuevas: `test:editor` y `test:customholes`, y `test:robust` ampliado.

- "27" del usuario: gastar menos tokens sin tocar el juego (ver `docs/comandos.md`, "Salida corta, --detalle y registro"):
  - `scripts/lib/salida.js`: todas las pruebas imprimen solo OK / FALLO / AVISO, los motivos y el resumen (`test:holes` agrupa por
    hoyo); `--detalle` lo desactiva; nunca oculta `console.error`, excepciones ni códigos de salida ≠ 0;
  - `runTests.js` en paralelo (6 procesos): `test:holes --ventanas` en 6 trozos y el flujo real en 3 procesos con su puerto
    (`--recorridos=`, `--puerto=`); pruebas colgadas = FALLO; registro completo en `logs/` (ignorada por git). `test:full` pasa
    de ~55 min a ~16 min (16 min 17 s, 28 de 28 OK);
  - lo que salió al paralelizar: `test:robust` falló solo por la carga → va en serie (`SERIAL_ONLY`); `test:game` chocaba en
    el puerto 3194 con `test:customholes` → rango propio 3210+; el flujo de Las Mazmorras falla a veces si es el primer recorrido
    de un proceso recién arrancado (arranque en frío) → va detrás de La Fortaleza, como antes;
  - subagente `.claude/agents/probador.md` (haiku) y CLAUDE.md de 370 a ~157 líneas (estructura → `docs/estructura.md`,
    comandos → `docs/comandos.md`), con "Cómo ahorrar tokens" e "Instrucciones de compactación".

## Notas generales

- Probando con Chrome sin ventana (sin tarjeta gráfica) va a ~1-3 FPS y las animaciones CSS
  casi no avanzan: para capturas, congelar o copiar los elementos animados. No pasa con GPU.
- Los valores de `SURFACES` son iniciales: se ajustan en F1 → Física → Materiales probando en
  el laboratorio, y se copian con "Copiar constantes".
- Limitación de los materiales: el rozamiento con una pared nunca pasa del rozamiento del
  suelo que pisa la bola (regla `Min`), porque el suelo es una sola malla.
- `golf.cargarHoyo` (y los botones del Laboratorio) cambian el hoyo de TODOS los conectados, y
  todos vuelven a la salida con 0 golpes.
- Para probar la partida en el navegador sin tocar el servidor de `npm run dev` se puede
  arrancar otro (`node server/index.js --port 3201`) con un Vite que le reenvíe la conexión.
- Probando con Chrome sin ventana las instantáneas/s salen bajas (~20) porque el navegador va
  saturado dibujando sin tarjeta gráfica; `npm run test:net` mide ~59/s.
- Cambio de diseño en el prompt 2: paredes automáticas. Las piezas `recta`, `final` y
  `abierta` ya no existen; todas son `suelo`. `PIECE_SIZE` pasó a llamarse `TILE_SIZE`.
- Limitación conocida: dos rampas o curvas puestas una al lado de la otra (no en fila) llevan
  pared entre ellas, porque sus lados laterales no conectan.
- En el portátil hay otro repositorio git en `C:/Users/Aritz` que contiene GOLF; el de GOLF
  es independiente.
