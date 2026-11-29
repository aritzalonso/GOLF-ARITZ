# Comandos

(Movido de CLAUDE.md en el prompt 27. Lo de uso diario está resumido en CLAUDE.md.)

## Pruebas: `npm test` y `npm run test:full`

- **`npm test`** (~30 s): lo esencial para el día a día, tras cada cambio. Temas, reglas, golpe clásico, `sim`,
  sonido, servidor con datos raros, hoyos desplazados (3) y, en CADA hoyo, la copa (B) y la ruta de prueba (E).
- **`npm run test:full`** (~16-17 min en paralelo; antes ~55 min en serie): TODO. Lo anterior más obstáculos, colisión, rebote, sala, red, partida,
  los 6 hoyos desplazados 0/50/100/200 m, `test:holes --ventanas` (putts, ventanas de fuerza y de tiempo, atajos,
  golpes al azar, recorridos enteros en un servidor de verdad), empaquetado y sin internet. **Antes de cada commit
  de un prompt** y antes de dar un hoyo por bueno. Tiene que pasar entero.
- Para un solo hoyo mientras se diseña: `npm run test:holes -- <id>` (A–K de ese hoyo).

### Salida corta, `--detalle` y registro (prompt 27)

- Todos los scripts de prueba importan `scripts/lib/salida.js`. Sin `--detalle` solo imprimen las líneas OK / FALLO / AVISO
  (sin el "(detalle)" de las que pasan), los motivos de cada FALLO o AVISO y el resumen final. `test:holes` agrupa los hoyos
  ("hole03 · 5 OK"). Tablas, trazas y cabeceras se descartan.
- **Nunca se oculta un error**: `console.error`, `console.warn`, excepciones y `process.stdout.write` no se filtran; si un
  script termina con código ≠ 0 se vuelca lo último que se había descartado; el lanzador mata y da por FALLO a una prueba
  colgada (12 min; 70 las largas) y trata cualquier código de salida ≠ 0 como fallo.
- **`--detalle`**: `npm test -- --detalle`, `npm run test:full -- --detalle` (en serie, para que no se mezcle) o en una
  prueba suelta: `npm run test:holes -- hole03 --detalle`.
- **Registro completo**: cada ejecución del lanzador escribe `logs/test-full-<fecha>.log` (o `test-rapido-…`) con la salida
  SIN filtrar de cada prueba y su stderr. `logs/` está en `.gitignore`. Se lee solo si hace falta (Grep y Read parcial).
- **Paralelo**: `runTests.js` reparte las pruebas en hasta 6 procesos (`--procesos N`, `--serie` para uno solo).
  `test:holes --ventanas` se parte en trozos de hoyos (reparto en rueda) y el flujo real de la partida va aparte
  (`--solo-flujo`). Cada prueba de servidor usa su puerto (3180–3182, 3193–3199 y, para test:game, 3210 en adelante), así que no chocan. Las pruebas que fallaran
  solo por la carga se apuntan en `SERIAL_ONLY` (de `runTests.js`): van al final, de una en una, sin tocar la prueba.
  Lección: en el flujo real, los golpes con `momento` (obstáculos móviles) se disparan dejando `MARGEN_MOMENTO` (0,3 s) antes del
  final de la ventana; sin margen, mazmorras2 fallaba al ir primera (golpe a 2,18 s de una ventana que acaba en 2,2 s).
- **Subagente `probador`** (`.claude/agents/probador.md`, modelo haiku): ejecuta las pruebas que se le pidan y devuelve un
  resumen corto con la causa probable de cada fallo. A mano: "usa el agente probador para ejecutar npm run test:full".

## Todos los comandos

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

