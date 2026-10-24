# Minigolf 3D multijugador (red local), inspirado en Golf It!

Juego de minigolf en 3D para jugar con amigos en clase, cada uno desde su ordenador,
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

## Tecnologías

- **Node.js** (ES modules, `"type": "module"`), JavaScript puro (sin TypeScript).
- **Three.js**: gráficos 3D. También se usa **en el servidor**, solo para generar la geometría
  de los hoyos, sin dibujar nada.
- **Rapier** (`@dimforge/rapier3d-compat`): física. Funciona igual en el navegador y en Node.
- **Socket.IO** (`socket.io` y `socket.io-client`): comunicación en tiempo real.
- **Express**: servir el juego en modo partida.
- **Vite**: desarrollo y empaquetado del cliente.
- **lil-gui**: panel de ajustes en vivo, solo en modo desarrollo.
- **concurrently**: arrancar servidor y Vite a la vez en desarrollo.
- Mi ordenador usa **Windows**: los comandos deben funcionar en PowerShell.

## Unidades y medidas (valores iniciales, ajustables en `shared/constants.js`)

- 1 unidad = 1 metro. El eje Y apunta hacia arriba.
- Casilla de recorrido (`TILE_SIZE`): 2 × 2 unidades.
- Bola: radio 0.1.
- Copa del hoyo: radio 0.2 y profundidad 0.3.
- Paredes: alto 0.3 y grosor 0.15.
- Desnivel de una rampa (y de un nivel al siguiente): 0.5 por pieza.
- Zócalo decorativo: baja 0.5 por debajo del suelo más bajo del hoyo.
- Fuera de límites (`killY`): 2 por debajo del nivel más bajo del hoyo.

## Arquitectura

### Servidor autoritativo
- Un ordenador (el mío) ejecuta el **servidor**. Los demás solo abren el navegador en
  `http://IP-DEL-SERVIDOR:3000`.
- El servidor escucha en `0.0.0.0` y al arrancar **muestra la IP local** y la dirección completa.
- **La física de todas las bolas se calcula en el servidor.** El cliente solo envía el golpe:
  dirección y fuerza.
- El servidor valida todo: que la bola esté parada, que la fuerza no pase del máximo, que la
  partida esté en juego, etc.

### Módulo de física compartido (`shared/physics/`)
- No depende ni del navegador ni de Node, así que se puede ejecutar en cualquiera de los dos.
- Interfaz pensada para usarse igual en ambos sitios: crear mundo, cargar hoyo, añadir/quitar
  bola, golpear bola, avanzar un paso y leer el estado.
- **Paso fijo** de 1/120 s, con acumulador de tiempo.
- **CCD** (detección continua de colisiones) activado en las bolas, para que no atraviesen paredes.
- **Materiales por tipo de superficie**:
  - césped: rozamiento medio y casi sin rebote;
  - pared: rebote alto y poco rozamiento;
  - copa;
  - especiales: hielo, arena, acelerador…
- **Rodadura**: Rapier no tiene resistencia a la rodadura, así que se simula con amortiguación
  lineal/angular y una pequeña fuerza contraria cuando la bola está en el suelo.
- **Parada**: si la velocidad está por debajo de un umbral durante unos 0.3 s, la bola se para
  del todo (velocidad 0) y se marca como "parada".
- **Uniones del suelo**: el suelo de un hoyo se combina en una sola malla con los vértices
  unidos. Si la versión de Rapier lo permite, se activa la corrección de bordes internos, para
  que la bola no dé saltitos al pasar de una pieza a otra.

### Recorridos hechos con piezas (`shared/course/`)
- **Formato de un hoyo** (`shared/holes/holeXX.js`):
  `export default { id, nombre, par, tema, piezas: [{ tipo, x, z, rot, nivel }], obstaculos: [] }`
  (obstáculos: molinos, aceleradores, cañones…, más adelante).
- **Convenciones de la cuadrícula** (`grid.js`):
  - la pieza (x, z, nivel) tiene su centro en `(x * TILE_SIZE, nivel * RAMP_RISE, z * TILE_SIZE)`;
  - Norte = −Z, Este = +X;
  - `rot` en grados (0/90/180/270), sentido horario visto desde arriba. Con rot 0 el "frente"
    de la pieza mira al norte;
  - lados numerados en sentido horario: 0 = N, 1 = E, 2 = S, 3 = O. Al rotar la pieza, sus
    lados rotan con ella.
- **Tipos de pieza** (`pieces.js`). Cada tipo declara sus 4 lados locales `[N, E, S, O]`:
  `{ height: 0 | 1 }` si conecta (a esa altura relativa, en niveles) o `null` si no conecta
  (entonces la propia pieza dibuja su pared por ese lado).
  - `suelo`: cuadrado plano, conecta por los 4 lados.
  - `salida`: como suelo, más una alfombrilla decorativa y el punto de inicio en el centro.
  - `hoyo`: cuadrado con un agujero circular real en el centro, una copa debajo (con fondo) y
    un sensor en el fondo de la copa. Conecta por los 4 lados.
  - `rampa`: sube un nivel de sur a norte (S a altura 0, N a altura 1). E y O no conectan:
    llevan pared inclinada que sigue la pendiente.
  - `curva`: cuarto de círculo de radio TILE_SIZE centrado en la esquina SE local. Conecta
    por S y E y lleva su propia pared curva siguiendo el arco.
- **Paredes automáticas** (`walls.js`):
  - un borde lleva pared si la pieza conecta por ese lado y NO hay vecino que conecte de
    vuelta a la misma altura absoluta;
  - la pared va **por fuera** del borde (su cara interior coincide con él), así la zona
    jugable de cada pieza mide exactamente TILE_SIZE;
  - debajo de cada pared hay un faldón (tag `base`) hasta el fondo del zócalo;
  - en las esquinas exteriores se ponen **postes** para que no queden huecos.
- **Avisos**: el constructor avisa (con `console.warn` y en `warnings`) si dos piezas se
  pisan, si un borde que conecta no encaja con su vecino (por ejemplo una rampa mal girada),
  si un tipo o una rotación no existen, o si falta la salida o el hoyo.
- **Constructor compartido** (`buildCourse.js`): solo usa el núcleo de Three.js y addons sin
  navegador, porque el servidor lo usará en Node. Devuelve
  `{ parts: [{ tag, geometry }], spawn, hole: { position, radius }, bounds, killY, warnings }`.
  - Tags: `suelo`, `pared`, `copa`, `sensor-hoyo`, `base` (zócalo, solo visual) y
    `decoracion` (alfombrilla, solo visual).
  - El suelo de todas las piezas se fusiona en **una sola geometría con los vértices unidos**
    (`mergeGeometries` + `mergeVertices`), sin costuras entre piezas. Las paredes se fusionan
    en otra.
  - El **cliente** usa esas partes para dibujar, con un material distinto por etiqueta.
    Las franjas del césped las pinta el cliente sobre una copia del suelo.
  - La **física** usará sus vértices e índices para crear los colisionadores (trimesh), con el
    material que le toca. Así lo que se ve es exactamente con lo que choca la bola.
- `npm run check:course` construye un hoyo en Node y muestra partes, triángulos, spawn, hoyo
  y avisos (`npm run check:course -- ruta/al/hoyo.js` para otro archivo).

### Red
- Socket.IO con mensajes definidos en `shared/protocol.js`.
- El servidor simula a 120 pasos/s y envía **instantáneas** con la posición y rotación de las
  bolas y su estado unas 30 veces por segundo.
- El cliente guarda un pequeño búfer (unos 100 ms) e **interpola** entre instantáneas para un
  movimiento suave.
- **Reloj compartido**: el cliente calcula la diferencia con el reloj del servidor mediante pings.
- **Obstáculos móviles**: su posición es una función del tiempo del hoyo, `posicion(t)`. El
  servidor los mueve como cuerpos cinemáticos y el cliente los dibuja con la misma función y el
  reloj compartido. No hace falta enviarlos por red.
- **Golpe propio**: la animación del palo se ve al instante en tu pantalla. El movimiento de la
  bola llega del servidor, y en red local el retraso es imperceptible.

### Estados de la partida (servidor)
`SALA` → `CARGANDO_HOYO` → `JUGANDO` → `RESULTADOS_HOYO` → (siguiente hoyo… ) → `FINAL` → `SALA`

Por jugador se guarda:
- id, nombre y color;
- si está conectado;
- su estado en el hoyo: `jugando`, `embocado`, `máximo` o `tiempo`;
- golpes de cada hoyo;
- el último sitio desde el que golpeó;
- si su bola está parada.

## Estructura de carpetas

```
GOLF/
├── CLAUDE.md
├── package.json
├── vite.config.js
├── server/
│   ├── index.js          # Express + Socket.IO, arranque, mostrar IP
│   ├── lobby.js          # Sala: jugadores, anfitrión, ajustes
│   └── game.js           # Máquina de estados, temporizador, golpes, marcador
├── client/
│   ├── index.html
│   ├── main.js           # Punto de entrada y bucle principal
│   ├── scene.js          # Escena, luces, cielo, renderizador
│   ├── camera.js         # Cámara orbital, espectador, cámara libre
│   ├── courseView.js     # Dibuja un hoyo a partir de las partes
│   ├── flag.js           # Bandera decorativa del hoyo
│   ├── putter.js         # Palo visible y lógica del golpe con el ratón
│   ├── ballsView.js      # Bolas, estelas, nombres, interpolación
│   ├── input.js          # Ratón (Pointer Lock) y teclado
│   ├── network.js        # Conexión Socket.IO y reloj compartido
│   ├── debug.js          # lil-gui y dibujado de colisionadores (solo desarrollo)
│   └── ui/               # Menús, sala, HUD, marcador (HTML + CSS)
├── scripts/
│   └── checkCourse.js    # Comprueba un hoyo en Node (npm run check:course)
└── shared/
    ├── constants.js
    ├── protocol.js
    ├── physics/          # Mundo Rapier, bolas, materiales, obstáculos
    ├── course/
    │   ├── grid.js       # Convenciones de la cuadrícula: lados, rotación, casillas
    │   ├── geometry.js   # Funciones de geometría de bajo nivel (bloques, polígonos, copa…)
    │   ├── pieces.js     # Tipos de pieza
    │   ├── walls.js      # Paredes automáticas y postes
    │   └── buildCourse.js# Constructor: datos del hoyo → partes etiquetadas
    └── holes/            # Datos de cada hoyo
```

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
- **Colisión entre bolas** (se activa o desactiva en la sala):
  - cuando está activada, una bola no choca con nadie hasta que se aleja un poco de la salida
    o del punto donde ha reaparecido;
  - las bolas embocadas desaparecen del campo.
- **Salto** (opcional en la sala): con Espacio, salto pequeño si la bola está en el suelo.

## Ajustes de la sala (los elige el anfitrión)

| Ajuste                         | Por defecto | Rango               |
|--------------------------------|-------------|---------------------|
| Golpes máximos por hoyo        | 15          | 5–30                |
| Tiempo por hoyo                | 3:00        | 1:00–5:00           |
| Colisión entre bolas           | Sí          | Sí / No             |
| Penalización al reiniciar bola | No          | Sí / No             |
| Salto                          | No          | Sí / No             |
| Recorrido                      | El primero  | Lista de recorridos |

## Controles

Durante el juego se usa **Pointer Lock** (cursor oculto). **Esc** lo libera y abre el menú.

- **Modo clásico** (por defecto, el del palo):
  - Mover el ratón **gira la cámara** alrededor de tu bola. Se apunta hacia donde mira la cámara,
    solo en horizontal.
  - **Mantener clic izquierdo**: aparece el palo detrás de la bola y la cámara se congela.
  - El movimiento vertical del ratón mueve el palo: hacia atrás lo aleja y hacia delante lo
    acerca a la bola. El palo no puede pasar del máximo hacia atrás.
  - Al **cruzar la bola**, la fuerza es la **velocidad del palo** en ese momento, suavizada con
    los últimos fotogramas y limitada al máximo.
  - Soltar el clic antes de tocar la bola cancela el golpe.
- **Modo alternativo** (más fácil):
  - Mantener clic izquierdo y arrastrar hacia atrás: la distancia decide la fuerza.
    Se ve el palo alejarse y una barra de fuerza.
  - **Soltar** para golpear.
  - **Clic derecho** cancela.
- **Rueda**: acercar o alejar la cámara.
- **R**: reiniciar bola.
- **Espacio**: saltar, si está activado.
- **Tab** (mantener): marcador.
- **V**: cámara libre para mirar el hoyo.
- **Espectador**: clic izquierdo para cambiar de jugador observado.
- Sensibilidad del ratón y modo de golpe configurables en el menú de opciones.

## Interfaz

- Arriba: hoyo, par y **temporizador**.
- Esquina: tus golpes en este hoyo y los golpes máximos.
- Nombres flotando sobre las bolas.
- Avisos breves: "¡Hoyo en uno!", "¡Birdie!", "Fuera de límites", "X ha embocado".
- Marcador (Tab y entre hoyos): golpes por hoyo de cada jugador, total y diferencia con el par.

## Estilo visual

- Estilo **cartoon/low-poly** original, con colores vivos. Debe ir fluido en ordenadores
  del instituto.
- Una luz direccional con sombra, más luz ambiental. Nada de efectos pesados.
- Sin modelos 3D externos: todo con geometrías de Three.js.
- Cada recorrido con un tema propio, inventado por nosotros.
- Estela del color del jugador detrás de la bola.

## Comandos

- `npm install`: instalar dependencias.
- `npm run dev`: desarrollo.
- `npm run build`: empaquetar el cliente.
- `npm run check:course`: construir un hoyo en Node y mostrar un resumen.
- `npm start`: modo partida (puerto 3000).

## Hoja de ruta (cada punto será un prompt)

1. Preparar el proyecto
2. Sistema de piezas y primer hoyo de prueba (solo visual)
3. Física compartida con Rapier y panel de ajustes
4. Cámara, Pointer Lock y golpe en modo alternativo
5. Parada de bola, hoyo, fuera de límites y reinicio
6. Servidor, red e interpolación (física al servidor)
7. Pantalla de entrada, colores y nombres flotantes
8. Sala de espera y ajustes del anfitrión
9. Máquina de estados: temporizador, golpes máximos, espectador, marcador y final
10. Colisión entre bolas
11. Golpe en modo clásico
12. Cámara libre, opciones e interfaz pulida
13. Obstáculos y elementos especiales
14. Primer recorrido completo de 9 hoyos
15. Sonido y efectos
16. Extras: salto, segundo recorrido, personalización y editor

## Estado actual

- Prompt actual: 2 terminado (piezas y primer hoyo, solo visual). Siguiente: 3.
- Hecho:
  - Prompt 1: repositorio git propio, `package.json` (`"type": "module"`), Vite con raíz en
    `client/`, salida en `dist/`, `server.host = true` y alias `@shared` → `shared/`;
    `shared/constants.js`; contador de FPS; Rapier se inicializa y escribe su versión en consola.
  - Prompt 2: sistema de piezas con paredes automáticas (`shared/course/`), hoyo de prueba
    `shared/holes/hole01.js` (par 4, usa todos los tipos), `npm run check:course`, dibujo del
    hoyo en el cliente (`courseView.js`, damero de césped, bandera), bola en el spawn, cámara de
    inspección con OrbitControls y F2 para el modo alambre.
- Notas:
  - Cambio de diseño en el prompt 2: paredes automáticas. Las piezas `recta`, `final` y
    `abierta` ya no existen; todas son `suelo`. `PIECE_SIZE` pasó a llamarse `TILE_SIZE`.
  - `npm run dev` solo arranca Vite (puerto 5173); el servidor llegará en el prompt 6.
  - Temporal: la cámara de inspección (se cambia en el prompt 4) y la comprobación de Rapier
    en `client/main.js` (hasta el prompt 3).
  - Limitación conocida: dos rampas o curvas puestas una al lado de la otra (no en fila) llevan
    pared entre ellas, porque sus lados laterales no conectan.
  - Al compilar, Vite avisa de que el JS ocupa unos 4,8 MB: es el WebAssembly de Rapier que la
    versión compat lleva dentro. Es normal.
  - En el portátil hay otro repositorio git en `C:/Users/Aritz` que contiene GOLF; el de GOLF
    es independiente.