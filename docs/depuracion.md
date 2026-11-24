# Herramientas de depuración (solo desarrollo)

Teclas F1–F4, comandos `golf.*` de la consola del navegador y los laboratorios. Movido tal cual desde CLAUDE.md (sección "Controles") en el prompt 24.

Depuración (solo desarrollo):
- **F1**: panel de ajustes (lil-gui, empieza cerrado; con él abierto se ven los FPS y los draw
  calls, los triángulos, las texturas en la tarjeta gráfica y lo que tardó en dibujarse las
  texturas, abajo a la derecha): "Saltar hoyo", calidad, datos de tu
  bola en vivo, **Red** (ping, desfase del reloj, instantáneas/s, búfer, `INTERP_DELAY`
  editable y simulador de mala red: retraso y pérdida de instantáneas), reglas y física del
  servidor (se envían con `debug:*`, solo en desarrollo; la física incluye `BOUNCE_THRESHOLD` y
  una carpeta por material), golpe, cámara y ratón, **Laboratorio** (ver abajo), **Rebote** (prompt
  20b: preset para todos, "Mostrar tabla" —un panel de texto encima del juego— y "Copiar constantes del
  preset"), **Sonido** (prompt 21: escuchar y ajustar cada sonido) y "Copiar constantes" (incluye la tabla
  `SURFACES`).
- En la consola del navegador (solo `npm run dev`): `golf.cargarHoyo('lab')` /
  `golf.cargarHoyo('hole01')` (todos los conectados pasan a ese hoyo),
  `golf.place({ x: 4, y: 0.6, z: -10 })` (pide al servidor colocar tu bola),
  `golf.drop({ x, y, z })` (dejarla caer), `golf.shoot({ x: -1, z: 0 }, 3)`,
  `golf.saltarHoyo()`, `golf.tiempo(segundos)` (tiempo que le queda al hoyo),
  `golf.terminarPartida()`, `golf.ultimoGolpe` (medidas del último golpe), `golf.partida`,
  `golf.sala`, `golf.net`, `golf.world` y `golf.vista({ x, y, z }, { x, y, z })` (cámara de
  depuración en una posición mirando a un punto, para capturas). También `golf.cargarHoyo('prueba')`.
  Del prompt 14: `golf.calidad('baja' | 'media' | 'alta')` (como el panel), `golf.texturas`
  (superficies generadas y ms que han costado) y `golf.renderInfo()` (draw calls, triángulos,
  texturas y geometrías de Three.js). Del prompt 15: `golf.tema('castillo' | 'mazmorras' |
  'pradera')` rehace el mundo con ese tema SOLO en tu navegador (para ver cualquier hoyo con otro
  tema); `golf.tema()` vuelve al del hoyo. Del prompt 21: `golf.sonido('copa')` (escuchar uno),
  `golf.audio` (el motor: `voices`, `running`…), `golf.efectos(false)` (sin estelas, partículas ni sonido,
  para medir los FPS) y `golf.tutorial()`.
- **Laboratorio del castillo** (`shared/holes/labCastillo.js`, `golf.cargarHoyo('lab-castillo')` o F1
  → Laboratorio → "Cargar laboratorio del castillo", tema castillo): pasillo en alto sobre murallas
  con almenas (adoquines, losas, tablones, alfombra, césped, arco y el hoyo; zona `pasillo`), estilos
  de pared (`paredes`), muralla alta (`muralla`), los cuatro puentes (`puente-cuerda`, `-cadena`,
  `-baja`, `-ninguna`), `puente-levadizo` (sobre un foso con agua), `trampilla`, `ariete`, los
  `aspectos` (rastrillo, hacha, cuchilla y noria), `catapulta` y `arco` (arco y dos túneles). "Zona"
  y "Caer sobre" toman sus listas del laboratorio cargado (aquí se cae sobre los suelos del pasillo).
- **Laboratorio de física** (`shared/holes/lab.js`): F1 → Laboratorio → "Cargar laboratorio".
  - Zonas: pista de césped de 30 m con marcas cada 2 m; carriles de hielo, arena y goma (20 m);
    zona de paredes 3×3 para choques de frente y a 45°; salto (rampa abierta, hueco de 2 m y
    aterrizaje medio metro más abajo, que acaba en el hoyo); plataforma alta con 6 materiales;
    **obstáculos** (barra, molino, péndulo y puerta seguidos) y un **ascensor** que sube a una
    zona alta (zonas `obstaculos`, `ascensor` y `alto`); un **carril por cada obstáculo que
    actúa** (zonas `acelerador`, `seta`, `trampolin`, `cinta`, `ventilador`, `teletransporte`,
    `canon` y `agua`); y un **carril por cada pieza del prompt 12** (zonas `salto-suave`,
    `salto-medio`, `salto-fuerte`, `pasarela`, `peralte`, `caida`, `caida-2`, `joroba`,
    `medio-tubo` y `tubo`), y (prompt 20b) una `curva` normal en x = 68 (zona `curva`) para medir el
    rebote contra paredes curvas.
  - "Cargar hole02 (obstáculos)" / "Cargar hole03 (cañón y agua)" o `golf.cargarHoyo('hole02')`
    / `golf.cargarHoyo('hole03')`: los hoyos 2 y 3 de verdad.
  - En desarrollo, cada vez que un obstáculo actúa sale en la consola del navegador una línea
    `[obstáculo] tipo · acción · jugador en (x, y, z)`.
  - "Zona" + "Ir a la zona" coloca tu bola allí; "Caer sobre" + "Dejar caer desde 1 m / 2 m" la
    deja caer sobre ese material de la plataforma.
  - "Último golpe": recorrido, en línea recta, altura máxima, tiempo en el aire, botes, tiempo
    hasta pararse y cómo acabó (los manda el servidor con `'debug:datosGolpe'`).
  - "Volver a hole01" para seguir jugando normal. Al reiniciar el servidor se vuelve a hole01.
- **F2**: modo alambre.
- **F3**: partes del recorrido con física (las mismas que usa el servidor) dibujadas en alambre,
  y los colisionadores de los obstáculos moviéndose.
- **F4**: cámara de depuración con OrbitControls (suelta el cursor; no se puede golpear).

- `golf.premio('corona')` (prompt 25): da un premio (corona, aureola, bufon, medalla, estelaDorada) y saca el aviso.

- `golf.abrirEditor()` (prompt 26a, solo el anfitrión): abre el editor de hoyos. `golf.editor` es el editor
  (`golf.editor.doc` el documento, `golf.editor.debug` la cámara, la vista, el historial, `commit(doc)`, `setLevel`…); con
  `golf.camera.position.clone().set(x, y, z).project(golf.camera)` se saca dónde cae una casilla en pantalla (para hacer clic).
