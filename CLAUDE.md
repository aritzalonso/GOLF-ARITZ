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
- **Después de cada commit, haz `git push`** (remoto `origin`: GitHub, `aritzalonso/GOLF-ARITZ`).
- Si algo falla, explica la causa antes de arreglarlo.
- Código claro, con comentarios en español en las partes difíciles. Prefiero archivos pequeños
  con una sola responsabilidad antes que archivos enormes.
- Mantén actualizada la sección "Estado actual" al final de este archivo.
- **No leas todo `docs/`**: lee solo lo que pide la tarea (índice de abajo). Lo que aprendas o midas, apúntalo en
  el archivo de `docs/` que toque, no aquí: este archivo tiene que seguir siendo corto.

## Forma de trabajar

- El orquestador (Opus) planifica y lanza subagentes `trabajador` (`.claude/agents/trabajador.md`, Sonnet).
  **Varios trabajadores en paralelo solo en tareas grandes que se puedan separar**; si la tarea es pequeña, uno solo
  (o el orquestador directamente), para no gastar tokens de más.
- Nunca dos trabajadores a la vez sobre el mismo archivo.
- Los trabajadores **no** ejecutan `npm test`: el orquestador revisa lo que entregan, pasa `npm test` **una vez al
  final** y me resume el resultado en español sencillo.
- Antes de una tarea grande, me enseña el plan y espera mi OK.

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
| Saber dónde está cada archivo (**estructura de carpetas**) o ver **todos los comandos** | `docs/estructura.md`, `docs/comandos.md` |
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
## Pruebas y comandos de cada día

- **`npm test`** (~30 s): lo esencial tras cada cambio. Una línea por prueba (OK/FALLO) y, si falla, su detalle.
- **`npm run test:full`** (TODO, ~16 min): antes de cada commit de un prompt y antes de dar un
  hoyo por bueno. Tiene que pasar entero. Reparte las pruebas en procesos paralelos y guarda la salida COMPLETA en
  `logs/test-full-<fecha>.log` (ignorada por git): leerla solo si hace falta, y solo la parte del fallo.
- **`--detalle`** (a `npm test`, `test:full` o cualquier `test:*`): salida completa sin filtrar. Los filtros nunca ocultan
  `console.error`, excepciones, procesos colgados ni códigos de salida distintos de 0 (`scripts/lib/salida.js`).
- Un solo hoyo mientras se diseña: `npm run test:holes -- <id>`.
- Pruebas largas: **usa el subagente `probador`** (`.claude/agents/probador.md`), que devuelve solo un resumen.
- **Día de clase**: doble clic en `Jugar ARITZ GOLF.bat` (o `npm run jugar`); ver `docs/dia-de-clase.md`.
- `npm run dev` (servidor con `node --watch` + Vite en :5173), `npm run partida` (empaqueta y arranca en :3000),
  `npm start`, `npm run build`, `npm run sim`, `npm run check:course`, `npm run check:themes`.
- Lista completa de comandos `test:*` y `check:*` y de las carpetas: `docs/comandos.md` y `docs/estructura.md`.

## Cómo ahorrar tokens

- Leer solo los docs que tocan según la tabla "Qué leer según la tarea"; nunca todo `docs/`.
- Pruebas largas (`test:full`, `test:holes --ventanas`, varias seguidas): usar el subagente `probador`.
- Capturas de pantalla: solo 2 o 3 clave por tarea, salvo que el usuario pida más.
- No releer archivos enteros grandes si basta una parte (Grep, y Read con `offset`/`limit`). Un archivo ya leído
  en esta conversación no se vuelve a leer.
- No pegar salidas largas en la conversación: resumirlas (y no usar `--detalle` sin motivo).

## Instrucciones de compactación

Al resumir la conversación, conservar SIEMPRE:
1. el **prompt actual** (número y qué pide) y el plan aprobado;
2. los **archivos tocados** (rutas) y para qué;
3. los **fallos abiertos** (qué falla, causa conocida o sospechada);
4. los **resultados de las pruebas** (qué se ejecutó, cuántas pasan, tiempos, ruta del registro en `logs/`).

## Estado actual

- Prompt actual: "27" terminado: ahorro de tokens (pruebas con salida corta y en paralelo, subagente `probador`,
  CLAUDE.md por debajo de 200 líneas). Antes, "26a": editor de hoyos para una persona y hoyos propios. Siguiente: 26b (editor
  multijugador): **plan hecho, sin programar**, en `docs/plan-26b-editor-multijugador.md` (faltan las decisiones A, B y C);
  después 26c (recorridos a medida), cuando lo pidas.
- Lo hecho en cada prompt (del 1 al 27), la hoja de ruta original y las notas generales: `docs/historial.md`.
- Hay 6 recorridos jugables (33 hoyos) más los laboratorios `lab` y `lab-castillo` y el hoyo `prueba`.
