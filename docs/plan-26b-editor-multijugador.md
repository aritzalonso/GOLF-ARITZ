# Plan del prompt 26b: editor de hoyos multijugador

> Estado: **PLAN, sin programar**. Parte del editor para una persona (26a, ver `docs/cliente.md` "Editor de hoyos" y
> `docs/red.md` "Hoyos propios y editor"). Las 3 decisiones del final hay que cerrarlas antes de empezar.

## 1. Qué podrán hacer los jugadores

- **Entrar todos al editor.** El anfitrión abre el editor como ahora. Los demás, en vez de esperar en la sala, ven el botón
  **"Entrar al editor"**. Quien llegue tarde o se reconecte entra y ve el hoyo tal como está en ese momento.
- **Construir a la vez el mismo hoyo.** Lo que uno coloca, borra, gira o cambia en el panel de propiedades les aparece a
  todos al momento. Cada uno mueve su propia cámara (3D o cenital) y elige sus propias piezas.
- **Ver a los demás.** Cada jugador tiene un cursor con su nombre y su color. También se ve la pieza fantasma que lleva en
  la mano y lo que tiene seleccionado (con un borde de su color). Arriba hay una lista de quién está en el editor.
- **Deshacer lo suyo.** Ctrl+Z deshace solo **tus** cambios, no los de los demás. Si otro ya ha cambiado esa misma pieza,
  sale un aviso ("Esa pieza la ha cambiado Ane") y no se deshace nada.
- **Hablar.** El chat de la sala también funciona dentro del editor.
- **Probar el hoyo** (ver decisión B) y, si alguien lo emboca, guardar esa ruta de prueba igual que en el 26a.
- **El anfitrión manda.** Solo él guarda, abre, duplica, renombra, borra, importa y exporta, porque los archivos están en su
  ordenador. Además puede elegir **"Pueden editar: todos / solo yo"** (los demás solo miran) y cerrar el editor para todos.
- **Lo de una persona sigue igual.** Con un solo jugador, el editor funciona exactamente como en el 26a.

## 2. Idea técnica en pocas palabras

Ahora el hoyo que se está editando vive **en el navegador del anfitrión**. En el 26b pasará a vivir **en el servidor**, el
mismo "servidor manda" que ya usamos para la física:

1. Un jugador hace un cambio, por ejemplo "pon una rampa en (3, −2)". Su navegador manda esa **operación** al servidor.
2. El servidor la comprueba (tipo válido, límites, permisos), la aplica a su copia del hoyo, sube un **número de versión**
   y la reenvía a todos, también a quien la hizo.
3. Cada navegador aplica las operaciones en el orden en que llegan y redibuja el hoyo (con el retardo de 140 ms que ya hay).
   En red local la espera es de pocos milisegundos y no se notará.
4. Si a alguien le falta una versión, pide el hoyo entero y se pone al día.

Los cursores no forman parte del hoyo: van aparte, unas 15 veces por segundo y "volátiles" (si se pierde uno, no pasa nada),
como las instantáneas del juego.

**Cambio importante:** hoy las piezas, obstáculos y adornos se señalan por su **posición en la lista** (`index`). Con varias
personas eso falla: si Ane borra el obstáculo 2, el que era el 3 pasa a ser el 2, y lo que Iker cambiaba acaba en el
obstáculo equivocado. Por eso cada obstáculo y cada adorno tendrá un **identificador fijo** (`uid`). Las piezas ya se
señalan por su casilla (x, z). El `uid` solo existe en el editor: al guardar se quita y el JSON del hoyo no cambia.

## 3. Pasos pequeños, en orden

Cada paso termina con sus pruebas y con `npm test` en verde. Lo pasa el orquestador, una vez al final de cada paso.

| # | Paso | Archivos principales | Prueba |
|---|---|---|---|
| 1 | **Operaciones del documento (puro).** Mover `client/editor/doc.js` a `shared/editor/doc.js` para que lo use también el servidor. Añadir `uid` a obstáculos y decoración. Crear `shared/editor/ops.js`: una operación es un objeto pequeño (`poner`, `quitar`, `cambiar`, `meta`…) con `aplicar(doc, op)` y `inversa(doc, op)`. Escribir aquí el **formato de los mensajes nuevos** en `shared/protocol.js`, para que los pasos siguientes puedan ir en paralelo. | `shared/editor/`, `shared/protocol.js`, `client/editor/*` (solo imports) | `test:editor` ampliado: aplicar + inversa devuelve el mismo documento; `toHole` no lleva `uid` |
| 2 | **Documento compartido en el servidor.** Nuevo `server/editorSession.js`: guarda el documento, la versión, quién está dentro, los permisos y el deshacer de cada persona. Hace solo comprobaciones **baratas** por operación (tipos, límites de `validateHole`). `buildCourse` se ejecuta solo al probar o al guardar. | `server/editorSession.js` (nuevo) | Prueba en Node sin red: 3 "jugadores" falsos, operaciones cruzadas, deshacer con conflicto |
| 3 | **Red del editor.** Mensajes `EDITOR_JOIN`/`EDITOR_LEAVE`, `EDITOR_OPS` (un lote: arrastrar para poner 10 piezas es UN mensaje), `EDITOR_UNDO`/`EDITOR_REDO`, `EDITOR_CURSOR`, `EDITOR_PERMS`; del servidor, `EDITOR_DOC` (hoyo entero + versión), `EDITOR_OPS` y `EDITOR_CURSORS`. Un límite de ritmo propio para las operaciones (el de 6 + 2/s del 26a es para guardar o probar y se quedaría corto). Entrada tardía, reconexión y qué pasa si se va el anfitrión. | `server/room.js`, `server/game.js` | Nueva `test:editornet`: servidor de verdad con 3 clientes. Todos acaban con el mismo documento, con entrada tardía y con reconexión |
| 4 | **El editor usa el documento del servidor.** `editorMain.js` deja de hacer `history.commit` en local: manda operaciones y redibuja al recibirlas. El deshacer pasa a ser el del servidor. Guardar manda el documento del servidor. El borrador de `localStorage` solo se usa cuando no hay nadie más. | `client/editor/editorMain.js`, `history.js` | `test:customholes` sigue pasando entero. Capturas con 1 persona: tiene que ser igual que en el 26a |
| 5 | **Ver a los demás.** Nuevo `client/editor/remoteCursors.js`: cursores con nombre y color, el fantasma de lo que lleva cada uno y su selección. Lista de quién está. Chat en el editor. | `client/editor/remoteCursors.js` (nuevo), `editorView.js`, `editorUI.js`, `editor.css` | Capturas con 2–3 pestañas |
| 6 | **Probar el hoyo en grupo** (según la decisión B). | `server/game.js`, `server/session.js`, cliente | Ampliar `test:customholes`: la ruta del que emboca se comprueba igual |
| 7 | **Permisos y casos raros.** "Todos / solo yo", cerrar para todos, el anfitrión cambia o se va, sala llena (8 jugadores editando). | `server/editorSession.js`, `editorUI.js` | `test:robust` ampliado: operaciones basura de jugadores que **no** son el anfitrión |
| 8 | **Repaso final.** Revisión crítica de capturas, docs (`cliente.md`, `red.md`, `estructura.md`, `comandos.md`), CLAUDE.md "Estado actual", `test:full`, commit y push. | docs | `npm run test:full` entero (con el `probador`) |

## 4. Qué puede ir en paralelo (y qué no)

La norma: **trabajadores en paralelo solo en tareas grandes que se puedan separar**, y nunca dos trabajadores en el mismo
archivo. Los trabajadores no ejecutan `npm test`.

- **Paso 1: solo, primero.** Es la base: fija el formato de las operaciones y de los mensajes. Un solo trabajador.
- **Pasos 2 + 3 y paso 5: en paralelo** (2 trabajadores).
  - El **trabajador A** se ocupa del servidor (`server/editorSession.js`, `room.js`, `game.js`, `test:editornet`).
  - El **trabajador B** dibuja a los demás (`remoteCursors.js`, `editorView.js`, `editor.css`). Lo prueba con datos falsos,
    porque el formato de los mensajes ya está fijado en el paso 1.
  - Se pueden separar porque no comparten ningún archivo.
- **Paso 4: solo**, cuando acaben A y B. Toca `editorMain.js`, que une todo. Al final conecta también lo del trabajador B.
- **Pasos 6 y 7: uno detrás de otro**, porque los dos tocan `game.js` y `editorSession.js`. Son pequeños: un trabajador
  cada uno, o los hace el orquestador.
- **Paso 8:** el orquestador, con el subagente `probador` para `test:full`.

## 5. Riesgos

1. **Romper el editor de una persona (26a).** El paso 4 cambia su corazón: de "el documento está en mi navegador" a "está en
   el servidor". *Qué hacemos:* un solo camino para 1 y para 8 personas (sin dos modos), y `test:editor` y
   `test:customholes` en verde en cada paso.
2. **Cambios a la vez sobre lo mismo.** Si dos personas ponen una pieza en la misma casilla, gana la última que llega al
   servidor. Todos ven lo mismo, pero a uno le "desaparece" su pieza. *Qué hacemos:* es aceptable en un juego entre amigos.
   El cursor del otro se ve, así que se nota quién lo ha hecho.
3. **Deshacer con varias personas** es lo más delicado. Si deshaces algo que otro ya ha tocado, se podrían borrar sus
   cambios. *Qué hacemos:* el deshacer lo hace el servidor y comprueba antes que la pieza sigue como la dejaste. Si no, no
   deshace y avisa. Lo probamos con casos cruzados en el paso 2.
4. **Que los navegadores se desincronicen** (uno ve una pieza que los demás no). *Qué hacemos:* número de versión en cada
   operación y, si falta una, se pide el documento entero. La prueba `test:editornet` compara los documentos de todos al
   final.
5. **Rendimiento.**
   - En el servidor, `buildCourse` tarda entre 90 y 430 ms. Si se ejecutara en cada operación de 8 personas, el servidor se
     atascaría. Por eso solo se ejecuta al probar o al guardar.
   - En el cliente, con mucha gente editando el hoyo se redibuja sin parar. El retardo adaptable del 26a ya lo agrupa, y lo
     mediremos con 3 pestañas y un hoyo grande.
6. **Más tráfico y más jugadores que pueden mandar mensajes.** Hasta ahora solo el anfitrión podía usar el editor. Ahora
   todos pueden mandar operaciones, así que alguien podría mandar basura o miles de mensajes. *Qué hacemos:* límite de ritmo
   por jugador, lotes en vez de mensajes sueltos, cursores volátiles y `test:robust` ampliado con jugadores que no son el
   anfitrión.
7. **Perder el trabajo.** Hoy, si el anfitrión se desconecta 5 s, la sala vuelve sola a `sala` y el hoyo sin guardar
   se pierde para todos. *Qué hacemos:* el documento se queda en la memoria del servidor mientras quede alguien en el editor
   (y hasta 2 min, el tiempo de reconexión). Si el anfitrión no vuelve, se cierra. (Ver decisión C.)
8. **Tiempo de las pruebas.** `test:editornet` arranca un servidor real. Hay que mantenerla corta (< 20 s) y que
   `npm test` siga sobre 30 s; la versión larga, solo en `test:full`.

## 6. Decisiones que tienes que tomar antes de empezar

- **A. ¿Quién puede editar?** *Recomendado:* todos los que entren, y el anfitrión puede cambiarlo a "solo yo" (los demás
  miran). Otra opción: que el anfitrión elija uno por uno.
- **B. ¿Cómo se prueba el hoyo?**
  - *Recomendado (más sencillo):* el anfitrión pulsa "Probar" y **todos** juegan a la vez el hoyo tal como está, en juego
    libre. Con Esc todos vuelven al editor. Se usa la misma partida de siempre.
  - Otra opción (más trabajo y más riesgo): cada uno prueba **solo** cuando quiere, mientras los demás siguen editando. Así
    el servidor tiene que mover varias partidas a la vez, y eso cambia `game.js` y `session.js` bastante.
- **C. Si el anfitrión se va del editor**, ¿qué pasa? *Recomendado:* el editor sigue abierto hasta 2 min por si vuelve. Si
  no vuelve, se cierra para todos y el hoyo queda guardado como borrador en `hoyos-propios/`, para que no se pierda.
