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

## Arquitectura

### Servidor autoritativo (`server/`, implementado en el prompt 6)
- Un ordenador (el mío) ejecuta el **servidor**. Los demás solo abren el navegador en
  `http://IP-DEL-SERVIDOR:3000` (modo partida) o `:5173` (desarrollo, a través de Vite).
- `index.js`: Express + HTTP + Socket.IO, escucha en `0.0.0.0` (puerto 3000; `--port N` para
  pruebas). Con `--partida` sirve `dist/` y desactiva los mensajes `debug:*`. Al arrancar muestra
  un recuadro con **todas las IPv4 de red local** (`addresses.js`: Wi-Fi primero; las virtuales
  —vEthernet/WSL, VirtualBox 192.168.56.x…— marcadas como tales) y la dirección completa.
- `room.js` (prompt 9): une los sockets con la sala (`lobby.js`) y el hoyo en juego
  (`session.js`). Ver "Sala de espera" más abajo.
- `session.js`: el hoyo en juego. Construye recorrido, física y reglas y no sabe nada de sockets:
  `room.js` le pasa los jugadores por id (`start(holeId, ids, config)`, `stop()`,
  `addPlayer`/`removePlayer`, `sendWelcome`, `shot`, `reset`, `replay`, `debug.*`) y las
  funciones para enviar (`emit`, `emitVolatile`, `sendTo`). Los ids de las bolas son los de los
  jugadores ('p1', 'p2'…), estables al reconectar.
- **Bucle**: `setInterval` de `1000 / SERVER_LOOP_RATE` (120: en Windows los temporizadores
  tienen ~15,6 ms de resolución; pidiendo 60 salían ~49 instantáneas/s) que mide el **tiempo
  real** con `performance.now()` (máx. 0,25 s) y se lo pasa a `rules.step(dt)`; la física lo
  convierte en pasos fijos de 1/120.
- **La física de todas las bolas se calcula en el servidor.** El cliente solo envía el golpe
  (dirección y velocidad) y el servidor valida todo: números finitos, dirección no nula,
  velocidad entre 0 y `MAX_SHOT_SPEED`, y después las reglas (bola parada, jugando…). Lo que no
  es válido se ignora.
- **Colisión entre bolas** (prompt 20, `shared/physics/ballCollisions.js`; se activa con el ajuste de la
  sala, `physics.setBallCollision(on)`, que llama `session.start`): ver "Colisión entre bolas" en el
  módulo de física.

### Módulo de física compartido (`shared/physics/`)
- No depende ni del navegador ni de Node, así que se puede ejecutar en cualquiera de los dos.
  **RAPIER se pasa como parámetro**: quien lo usa hace antes `await RAPIER.init()`.
- API (`createPhysics.js`), igual en cliente y servidor:
  ```js
  const physics = createPhysics(RAPIER, course);   // course = buildCourse(datosDelHoyo)
  physics.addBall(id, pos) / removeBall(id) / placeBall(id, pos)   // la bola queda "parada"
  physics.hit(id, { x, z }, velocidad)   // solo si está parada; devuelve true/false
  physics.dropBall(id, pos)              // la deja en el aire y cae (laboratorio)
  physics.getShotStats(id)               // medidas del último golpe o caída (shotStats.js)
  const alpha = physics.step(dtReal)     // acumulador de paso fijo; alpha sirve para interpolar
  physics.getState()     // [{ id, position, rotation, previousPosition, previousRotation,
                         //    velocity, speed, stopped, onGround, surface, material,
                         //    contacts, groundNormal, holed, teleports }]
  physics.drainEvents()  // devuelve y vacía la cola: [{ type: 'parada' | 'embocada', id }]
  physics.params / physics.applyParams()   // constantes de física editables en vivo
  physics.setBallCollision(on)             // prompt 20: colisión entre bolas (ajuste de la sala)
  ```
- **Paso fijo** de `PHYSICS_STEP` (1/120 s) con acumulador; como mucho 8 pasos por llamada.
- **Determinista** en la misma máquina: el mismo golpe da exactamente el mismo resultado
  (`npm run sim` lo comprueba).
- **Colisionadores**: un trimesh por cada parte `suelo`, `pared` (una por material) y `copa` de
  buildCourse (`base` y `decoracion` no tienen física). Suelo y copa llevan
  `TriMeshFlags.FIX_INTERNAL_EDGES`, que arregla dos **fallos reales de Rapier**: las "aristas
  fantasma" (sin él, la bola choca con el canto del triángulo vecino al pasar de uno a otro y da
  tirones; solo funciona dentro de una misma malla, por eso el suelo es UNA malla soldada aunque
  tenga varios materiales) y los choques por detrás (lo hace "de una cara": sin él, la bola
  chocaba por detrás con el canto de la copa al pasar por encima del agujero y salía volando).
- **Sensor del hoyo**: cilindro de Rapier en el fondo de la copa. Al tocarlo → evento
  `'embocada'` y la bola se queda quieta, centrada en el fondo, sin gravedad.
- **Red de seguridad del borde** (prompt 11a, `isOnCupLip` en `ball.js`): una bola que se queda
  parada con el centro dentro del radio de la copa (en el borde, sin caer) se emboca. En el borde
  el rayo de suelo cae por el agujero, así que ahí también cuenta como "pisando" para poder pararse.
- **Consultas** (`queries.js`, `physics.query`): `ray`, `castBall` e `inCylinder`, de solo
  lectura, para las pruebas (`test:holes`). Rapier no las prepara hasta el primer paso, así que
  `createPhysics` da un paso de calentamiento al crearse (prompt 13): sin él, una bola colocada
  antes de empezar no detectaba el suelo.
- **Materiales físicos** (prompt 6b, como los "Physical Materials" de Unreal): tabla `SURFACES`
  en `constants.js` con `friction`, `restitution` y `rolling` (frenado al rodar, m/s²):
  `cesped`, `madera` (paredes), `piedra`, `hielo`, `nieve`, `goma` (muy rebotona), `arena` (frena
  mucho), `alfombra` (prompt 15: rozamiento 0,7, rebote 0,25, rodadura 1,6 m/s²: frena un poco más
  que el césped) y `copa` (interno). Los hoyos dicen el material de cada pieza (`material`, por defecto
  `cesped`) y de sus paredes (`materialPared`, por defecto `madera`); `course.materialAt(x, z)`
  da el del suelo en un punto. El terreno de la isla usa `cesped`.
  - **Rozamiento**: como el suelo es un único colisionador, lleva rozamiento 1 y la bola lleva el
    del material que pisa (se cambia en cada paso) con la regla `Min`. En Rapier gana la regla de
    valor más alto (Average < Min < Multiply < Max) → en el suelo, `min(material, 1)` = el
    material; en paredes y copa (que llevan el suyo), `min(suelo que pisa, pared)`.
  - **Rebote: modelo de PhysX** (Unreal, el motor de Golf It!). Rapier rebota en cualquier
    contacto nuevo, vaya a la velocidad que vaya (no tiene umbral), y eso hacía temblar la bola.
    Así que en Rapier todo tiene rebote 0 y lo aplica `ball.js` tras cada paso: por cada contacto
    que Rapier ha resuelto, si la velocidad de choque según la normal pasa de
    `BOUNCE_THRESHOLD` (0,5 m/s, el de Golf It!), la velocidad de salida es
    `restitution × velocidad de choque`; por debajo, rebote 0. Da varios botes seguidos al caer
    y deja de botar sola. Solo cuenta si el solver de Rapier ha frenado de verdad la bola contra
    esa superficie en ese paso.
  - **Contactos de Rapier**: se calculan al principio del paso y se guardan un tiempo por
    adelantado ("predictivos"): tras un bote siguen apareciendo con la bola ya a unos cm del
    suelo, y `contactImpulse` vale 0 en esta versión. Por eso "lo que toca ahora" (`contacts`, que
    usan las reglas) sale de una consulta de solapamiento (`intersectionsWithShape`, radio + 3 mm).
  - **Aristas internas** (prompt 12): en las mallas soldadas (suelo, copa, tubo) Rapier da también
    contactos con los triángulos VECINOS al que pisa la bola, con la normal inclinada hacia su
    arista. Rapier los corrige para su cálculo, pero `manifold.normal()` los da sin corregir y el
    rebote los tomaba por choques (saltitos al cruzar triángulos estrechos). `solverContacts`
    compara cada contacto con la normal de su triángulo (`faceNormalsByHandle`, de
    courseColliders.js): si la bola toca la CARA de un triángulo de una malla, los contactos de
    arista de esa malla se descartan. En un borde de verdad (el labio de una rampa) no hay
    contacto de cara y se conserva.
- **Bola**: cuerpo dinámico con CCD y sin dormirse. Un rayo hacia abajo desde el centro detecta
  el suelo (`onGround`), su normal, su etiqueta (`surface`) y su material (`material`).
- **Rodadura**: en el suelo se resta `rolling × dt` (del material que pisa) a la velocidad en el
  plano del suelo (sin pasar de 0) y el giro se reduce en la misma proporción; además hay
  amortiguación lineal y angular.
- **Parada**: en el suelo, con velocidad < `STOP_SPEED` durante `STOP_TIME` seguidos →
  velocidades a 0, `stopped` y evento `'parada'`.
- **Reposo canónico** (prompt 13, `restBall` / `wakeBall` en `ball.js`): al pararse, la bola se
  coloca exactamente apoyada (punto de contacto + normal × radio), con velocidades a 0; se borran
  `slowTime`, los rebotes en el agua y las esperas de los obstáculos, y el cuerpo pasa a `Fixed`:
  no se simula (cero deriva) y Rapier olvida las fuerzas de contacto que guardaba. Antes, una
  bola que llevaba un rato quieta no salía exactamente igual. Sobre una plataforma pasa a
  cinemática, anclada a su punto local (`anchorOf` / `anchorToWorld`). Así el mismo golpe da
  EXACTAMENTE lo mismo esperes 0,1 s o 10 s (prueba I de `test:holes`). Vuelve a ser dinámica al
  golpearla, al colocarla, si un obstáculo móvil la toca (consulta de solapamiento con radio +
  5 mm, sin contar su plataforma) o si una acción de obstáculo la mueve. Sobre una cinta nunca
  reposa. `addBall` y `placeBall` la dejan ya en reposo.
- **Golpe**: velocidad horizontal limitada a `MAX_SHOT_SPEED` más el giro de rodadura
  correspondiente (ω = v / r), para que ruede desde el principio sin derrapar.
- **Vuelo libre**: al salir de una rampa o de un borde con velocidad, la bola vuela con la
  gravedad normal (en el prompt 6b se quitaron `MAX_GROUND_BOUNCE_UP` y `WALL_HARD_HIT_*`).
- **Ajustes arcade** (solo los que las pruebas demuestran necesarios):
  - al tocar una pared, el giro se recoloca para rodar en la nueva dirección. Sin él, el giro
    "al revés" frena mucho el rebote, como en el billar (medido: a 6 m/s, 0,3 s después del
    choque va a 1,18 m/s sin él y a 2,45 m/s con él);
  - borde del agujero: mientras la bola pasa a ras de suelo sobre el agujero sin embocar, su
    velocidad hacia arriba se limita a `CUP_LIP_MAX_UP_SPEED`. No es un fallo de Rapier: la bola
    se hunde un poco y choca con el canto vivo del otro lado, que la lanza como una rampa
    (medido sin el límite: 52 cm a 8 m/s, más que una pared; con él, 1,9 cm);
  - la velocidad nunca pasa de `MAX_BALL_SPEED`.
- El "empujón del canto inferior de las paredes" se midió en el prompt 6b y no existe: el
  saltito al chocar de frente es de 1,7 cm a 10 m/s y viene del roce del giro con la pared
  (física real).
- **Medidor del golpe** (`shotStats.js`): la física lo actualiza en cada paso desde `hit` o
  `dropBall`: distancia recorrida y en línea recta, altura máxima sobre la salida, tiempo en el
  aire, botes (despegues de ≥ 25 ms tras un toque breve) y tiempo hasta pararse. Lo usan el
  servidor (panel F1) y `check:bounce`, con los mismos números.
- **Colisión entre bolas** (prompt 20, `ballCollisions.js`, llamado desde `singleStep`):
  - **Grupos de Rapier** (`ball.js`): bola SÓLIDA (grupo 0x0002, choca con todo, también con las otras
    sólidas) o FANTASMA (grupo 0x0004: recorrido y obstáculos sí, bolas no). `GROUND_RAY_GROUPS` deja
    fuera los dos: el rayo del suelo y las consultas nunca ven bolas. Sin colisión en la sala, todas
    son fantasma siempre (como antes).
  - **Fantasma** (`makeGhost(bola, origen)`) al aparecer (`addBall`), al colocarla (`placeBall`: R y
    reaparición), al salir de un cañón (punto de disparo) y de un portal (punto de salida). Se vuelve
    sólida (`makeSolid`) tras alejarse `GHOST_CLEAR_DISTANCE` (0,5 m) de su origen y si no se solapa con
    ninguna sólida. Embocada → fantasma para siempre (`makeGhostForever`); las ocultas (cañón) y las
    quitadas no cuentan. `getState` da `ghost` (solo con colisión).
  - **Despertar antes del choque**: una bola en reposo es Fixed (o cinemática en una plataforma) y otra
    rebotaría contra ella como contra una pared. Antes de cada paso, si una sólida que se mueve está a
    menos de 2r + |v|·dt + 1 cm de una sólida parada, la parada se despierta (`wakeBall`) y se apunta su
    sitio de reposo (`knockedFrom`: posición y ancla) y quién la movió → evento físico `'empujada'`
    `{ id, por, desde }`.
  - **Rebote**: Rapier lo resuelve con rebote 0; tras el paso, por cada pareja de sólidas en contacto
    (`world.contactPair`) que se acercaba a más de `BOUNCE_THRESHOLD`, con las velocidades de ANTES del
    paso: choque de masas iguales con `BALL_BALL_RESTITUTION` (0,8) en la normal, la parte tangencial
    pierde `BALL_BALL_FRICTION` (0,05) de su diferencia y, en el suelo, el giro se recoloca para rodar.
    Evento `'choqueBolas'` `{ ids: [a, b], position, fuerza }` (velocidad de choque, m/s).
  - **Nunca atascadas**: dos sólidas metidas una en otra (> 2 mm) o una encima de otra se despiertan y la
    de arriba (o la segunda) recibe un empujón horizontal de `BALL_UNSTICK_SPEED` (0,4 m/s; alineadas,
    hacia el este). Encima de otra bola no hay "suelo" (el rayo no ve bolas): no se para ahí.
  - Al volver a pararse, reposo canónico de siempre (`restBall`). Determinista: parejas en el orden en
    que se añadieron las bolas. Las cuatro constantes, en F1 → Física.
  - **Coste medido** (`test:collision`, hole01, 20 s de juego con golpes al azar): 1 bola 0,22 ms por
    paso, 8 sin colisión 1,71 ms, 8 con colisión 1,89 ms (+10 %; presupuesto 8,3 ms a 120 pasos/s).
- `npm run check:bounce` mide en el laboratorio: distancia al 25/50/100 %, choques de frente y a
  45°, el salto, caídas desde 1 y 2 m sobre césped y goma, cruzar el hoyo rápido y los carriles
  de hielo, arena y goma; y (prompt 20b) la **tabla del rebote** con su referencia real
  (`-- --preset realista|golfit` para medir con otro preset).
- **Física por defecto del rebote (prompt 20c): "Actual + uniones limpias"** = todo como siempre y
  `WALL_JOINT_FIX = 1`. Se eligió porque arregla lo que más se notaba:
  - el empujón en las uniones entre tramos de pared (rasante a 5°: salía a 39°; ahora a 0,3°, igual que
    en el centro del tramo);
  - el rebote irregular por los contactos de arista (del 59 % al 141 %; ahora el 59 % en todos los
    ángulos);
  - la curva normal, que desviaba la bola 18° y ahora 4°.

  Y es el que menos cambia los hoyos: los 21 se revalidaron sin tocar ninguno (ver "Ventanas tras el
  20c" en Notas). Lo que NO cambia: el umbral de 0,5 m/s (una bola muy rasante y lenta sigue rozando la
  pared, como en Golf It!) y el giro recolocado. De frente a 10 m/s el saltito sube de 2,5 a 3,8 cm.
- **Presets de rebote** (prompt 20b, `bouncePresets.js`; F1 → Rebote, solo en desarrollo). "Actual" se
  calcula desde `constants.js` (desde el 20c, con las uniones limpias) y con él están medidas las rutas
  y ventanas.
  - **Lo que se midió** (`bounceTable.js`, la misma tabla en `check:bounce` y en F1 → "Mostrar
    tabla"; pared oeste de la pista del laboratorio, con una unión entre tramos cada 2 m):
    - de frente conserva 59–63 % (real ~60 %);
    - a 30/45/60° sale a 25/37/52° (con rebote 0,6 una pelota real sale a 19/31/46°);
    - caídas: proporción de bote césped 0,18, madera 0,32, goma 0,65 y piedra 0,27 (una piedra dura
      real daría ~0,56; es un suelo y los presets no lo tocan);
    - esquina y borde de la copa, bien.
  - **Causas de "rebote raro"**:
    1. Las **uniones entre dos tramos de pared**: las paredes eran cajas sueltas sin
       `FIX_INTERNAL_EDGES`, y la bola rasante que pasaba por la unión tocaba el canto de la caja de al
       lado. A 5° y 5 m/s salía a 39° con 6,4 veces la velocidad normal; a 10°, a 41°.
    2. Los **contactos de arista** de los triángulos de la pared: el rebote normal iba del 59 % al
       141 % según el ángulo.
    3. El **umbral de 0,5 m/s**: en un choque rasante y lento la bola no rebota y se queda pegada
       rozando la pared (20° a 2 m/s: 1 s pegada).
    4. El **giro recolocado** no cambia el ángulo de salida, pero sin él la bola se curva hacia la
       pared tras rebotar (a 45°, en 0,3 s pasa de 31° a 9°).
    No hay dobles botes con la base, el saltito es pequeño (2,5 cm de frente a 10 m/s) y la curva
    normal desviaba la bola 18° a 5 m/s (con uniones limpias, 0°).
  - **Parámetros nuevos** (valor de siempre por defecto; en F1 → Física):
    - `WALL_JOINT_FIX` (0/1; **1 por defecto desde el 20c**): `courseColliders.rebuildWalls` rehace en vivo las paredes
      soldadas. `wallWeld.js` une los vértices, quita las caras interiores (las tapas que se tocan entre
      dos tramos) y les pone `FIX_INTERNAL_EDGES` y normales de cara (los contactos de arista se
      descartan, como en el suelo). En la unión rebota igual que en el centro (59 % en todos los
      ángulos);
    - `WALL_SPIN_ALIGN` (0–1): cuánto se recoloca el giro al tocar una pared (1 = el ajuste arcade
      del 6b; 0 = billar real);
    - `WALL_RESTITUTION` y `WALL_FRICTION` (−1 = el del material): rebote y rozamiento SOLO de las
      paredes del recorrido (`courseColliders.wallHandles`). Madera y piedra son también suelos, y las
      paredes de los obstáculos (la paja) no cambian.
  - **Presets**:

    | | Actual | Realista | Golf It |
    |---|---|---|---|
    | `BOUNCE_THRESHOLD` | 0,5 | 0,1 | 0,5 |
    | `WALL_RESTITUTION` / `WALL_FRICTION` | −1 / −1 (madera 0,6 / 0,1) | 0,6 / 0,05 | 0,5 / 0,1 |
    | `WALL_SPIN_ALIGN` | 1 | 0 | 0,75 |
    | `WALL_JOINT_FIX` | 1 (antes del 20c, 0) | 1 | 1 |
  - `npm run test:bounce` (16 pruebas, sin avisos desde el 20c), para cada preset:
    - ángulo de salida = el esperado con su rebote, atan(e · tan θ / paralela), ±5° a 30–60°. Con
      uniones limpias, también ±4° a 10–15° y en la unión; en "Actual", la unión es un AVISO conocido;
    - velocidad normal a ±0,15 de su rebote;
    - sin dobles botes y saltito < 2 cm;
    - determinista;
    - (20c) en una unión sale igual que en el centro de un tramo (±0,5° y ±2 puntos, de 5 a 45°);
    - "Actual" mide exactamente lo mismo que los valores por defecto.
    Realista y Golf It NO se han probado en `test:holes`.
- **Uniones del suelo**: el suelo de un hoyo se combina en una sola malla con los vértices
  unidos, así la corrección de bordes internos funciona también entre piezas. Después,
  `splitTJunctions` (geometry.js) parte los triángulos que tienen un vértice de otra pieza en
  mitad de un borde (uniones en T: pasarelas más estrechas, curvas con el borde partido…), en
  abanico desde la esquina de enfrente, sin vértices nuevos. Así todos los bordes se comparten.

### Recorridos hechos con piezas (`shared/course/`)
- **Formato de un hoyo** (`shared/holes/holeXX.js`):
  `export default { id, nombre, par, tema, piezas: [{ tipo, x, z, rot, nivel }], obstaculos: [] }`
  (obstáculos: ver "Obstáculos" más abajo). Campos opcionales (prompt 6b):
  - por pieza: `material` (suelo, por defecto `cesped`; el `puente`, `madera`), `materialPared`
    (sus paredes, por defecto `madera`, o `piedra` con un estilo de piedra) y `abierto: ['N', …]`
    (lados del mundo sin pared automática, para saltos y caídas; llevan un faldón visual por dentro
    del borde). Un material desconocido avisa. Prompt 16b: `pared: ['N', …]`, lados donde la pared
    contra un vecino de OTRA altura está puesta a propósito (las vueltas de una espiral): la pared sale
    igual, pero sin el aviso de "no encaja" (un lado que no existe avisa);
  - prompt 15, por pieza o por hoyo (manda la pieza): `estiloPared: 'madera' | 'piedra' | 'almena'`
    (ver "Estilos de pared") y `materialPared`; solo por pieza, `aspecto: 'cesped' | 'losas' |
    'adoquines' | 'tablones' | 'alfombra' | 'tierra'` (18b) (cómo se ve el suelo; sin él, el de su material:
    piedra → losas, madera → tablones). `course.lookAt(x, z)` lo da para dibujar;
  - `marcas: [{ x, y, z, texto }]`: marcas de medida en el suelo (las dibuja `holeMarks.js`);
  - `laboratorio: { puntos, caidas }`: solo el laboratorio (sitios para el panel F1);
  - `camara: [{ x, z, nivel }, …]` (prompt 12): casillas del vuelo de la presentación, de la
    bandera a la salida por el camino principal (ver "Presentación");
  - `terreno: { colinas }` (prompt 18a): multiplica la altura de las colinas de la isla (1 por defecto,
    hasta 3; determinista, igual en cliente y servidor). El Valle usa 1,5–1,8;
  - `rutaPrueba` / `rutaAtajo` (prompt 12) y `rutaAlternativa` (prompt 18a: OTRO camino seguro, como la
    noria de valle3; E y J lo prueban igual que la ruta de prueba): golpes desde la salida para `npm run test:holes`:
    `{ angulo, velocidad }` (0 = norte, en sentido horario; m/s) o `{ objetivo: { x, z } | 'hoyo',
    velocidad }` (apunta desde donde esté la bola; con 'hoyo' y sin velocidad, la de un putt:
    2·√distancia). `salto: { nombre, tipo?, zona: { x0, x1, z0, z1, nivel } }` marca un salto y dónde
    tiene que acabar la bola (casillas), para medir su ventana de fuerza (prompt 23a: con `tipo: 'parada'` es un
    sitio de parada de un golpe normal del camino seguro: la prueba F solo avisa si la ventana es < 5 %, no si es
    > 40 %; los saltos de verdad y los atajos avisan de las dos cosas). `momento: { periodo,
    desde, hasta }` (prompt 13): se golpea cuando el tiempo del hoyo módulo `periodo` está en ese
    tramo, como un jugador que espera a la barra, al molino o al ascensor;
  - `atajos: [{ nombre, angulo: [a, b], fuerza: [f1, f2] }]`: hoyos en uno desde la salida que
    son a propósito (la prueba de atajos no avisa de ellos);
  - `decoracion: [{ tipo: 'torre' | 'estandarte' | 'antorcha' | 'reja' | 'cadena' | 'barril', x, z, nivel?, y?,
    rot?, escala?, color?, alto? }]` (prompt 16a; `reja`, `cadena` —`alto` m hacia arriba— y `barril`, del
    17a; `luz` —haz de luz cálida de fuera que baja desde `alto` m, con un charco claro en el suelo—, del
    17b): decoración puesta a mano, solo visual (el servidor no la lee y la cámara no choca: lo alto, como
    las rejas, lejos de los pasillos, o tapa la cámara que sigue a la bola). Prompt 18a (Valle de los
    Molinos): `molino` (molino de fondo, ~7 m × `escala`, con las aspas girando: un InstancedMesh aparte
    que se mueve en `update`), `oveja`, `vaca` (`color` 0 blanca, 1 marrón, 2 negra), `valla` (`largo` m
    a lo largo de su `rot`, en tramos de 2 m), `campo` (trigo en hileras, `ancho` × `largo` m) y `camino`
    (cinta de tierra de `ancho` m por `puntos: [{ x, z }]`, pegada al terreno: solo junto al recorrido,
    donde el terreno es llano). Prompt 18b: `granero` (paredes bajas de tablones, pilares y cerchas sin
    tejado alrededor de las casillas `x0…x1 × z0…z1`, con `margen` m). Modelos en `client/ruralModels.js`.
    Prompt 22a (Las Cascadas): `roca` (roca musgosa), `helecho`, `nenufar` (pequeño, sobre el agua: con `y`
    a la altura del agua) y `tronco` (tronco caído) en `client/natureModels.js`, y `cascada` (agua que cae
    de `alto` m con `ancho` m desde x, z, y —arriba—, mirando hacia su `rot`; `client/waterfall.js`: lámina
    con un shader de franjas que bajan, espuma que late al pie y bruma de puntos; suena con un bucle suave,
    las 2 más cercanas a < 20 m).
    x, z en casillas; la altura con `y` (m), `nivel` o, sin ninguno, el terreno. La dibuja
    `client/holeDecor.js` (un InstancedMesh por tipo; las llamas, con `torches.js`). Va FUERA de las
    casillas de juego: esquinas, encima de los lienzos de muralla, junto al camino.
- Los hoyos se registran en `shared/holes/index.js` (`HOLES`, `getHole`). `lab` (laboratorio de
  física, `shared/holes/lab.js`), `lab-castillo` (laboratorio del castillo, prompt 15) y `prueba` (`shared/holes/prueba.js`, el hole01 antiguo; lo
  usan `test:rules`, `sim` y `check:course`, que dependen de sus coordenadas) están registrados
  pero no forman parte de ningún recorrido.
- **Convenciones de la cuadrícula** (`grid.js`):
  - la pieza (x, z, nivel) tiene su centro en `(x * TILE_SIZE, nivel * RAMP_RISE, z * TILE_SIZE)`;
  - Norte = −Z, Este = +X;
  - `rot` en grados (0/90/180/270), sentido horario visto desde arriba. Con rot 0 el "frente"
    de la pieza mira al norte;
  - lados numerados en sentido horario: 0 = N, 1 = E, 2 = S, 3 = O. Al rotar la pieza, sus
    lados rotan con ella.
- **Tipos de pieza** (`pieces.js`, que registra también los de `jumpPieces.js`,
  `bankedPieces.js` y `tubePieces.js`; ayudas comunes en `pieceKit.js`). Cada tipo declara sus 4
  lados locales `[N, E, S, O]`: `{ height: 0 | 1 }` si conecta (a esa altura relativa, en
  niveles), `{ height: 0, drop: true }` si es un borde de caída, o `null` si no conecta (entonces
  la propia pieza dibuja su pared por ese lado, o ninguna). `sides` puede ser una función de los
  datos de la pieza (las que suben con `sube: true`). `build(ctx)` recibe `ctx.bottom`,
  `ctx.params` (los datos de la pieza) y `ctx.neighbor(ladoLocal)` (la pieza vecina).
  - `suelo`: cuadrado plano, conecta por los 4 lados.
  - `salida`: como suelo, más una alfombrilla decorativa y el punto de inicio en el centro.
  - `hoyo`: cuadrado con un agujero circular real en el centro, una copa debajo (con fondo) y
    un sensor en el fondo de la copa. Conecta por los 4 lados.
  - `rampa`: sube un nivel de sur a norte (S a altura 0, N a altura 1). E y O no conectan:
    llevan pared inclinada que sigue la pendiente.
  - `curva`: cuarto de círculo de radio TILE_SIZE centrado en la esquina SE local. Conecta
    por S y E y lleva su propia pared curva siguiendo el arco.
  - `agua` (prompt 8): casilla de agua, `WATER_DROP` (6 cm) más baja que el suelo, que conecta
    por los 4 lados (paredes automáticas como cualquier pieza). Tag `agua`, material interno
    `agua` (sin rebote ni rodadura). Donde linda con un suelo, `buildWaterRims` (walls.js) pone
    un borde visual. Se dibuja con el shader `client/poolWater.js`. Qué pasa al tocarla: ver
    "Agua" en Obstáculos.
  - **Piezas del prompt 12** (todas con los bordes que conectan planos, para unirse limpias; en
    el laboratorio, zona x = 44…64):
    - `rampa-salto` (`inclinacion`: `suave` 20°, `media` 30°, `fuerte` 40°; labio a 0,25 /
      0,37 / 0,51 m): 0,6 m llanos y un arco hasta el borde N, que no conecta ni lleva pared
      (por ahí sale volando la bola). E y O con pared que sigue el perfil; franjas de aviso;
    - `pasarela` (`ancho`, fracción de la casilla, por defecto 0,5 = 1 m): tablón sin paredes
      (conecta N y S); si te sales, caes;
    - `curva-peraltada` (`peralte`, por defecto 0,35 m): como `curva`, con el suelo inclinado
      hacia dentro (`peralte × (r/R)² × sen 2θ`: plano en los dos bordes) y pared de fuera más
      alta en el centro. Se toma limpia hasta ~5 m/s;
    - `caida`: suelo con el borde N de caída: conecta con cualquier pieza más baja, sin pared
      (por los dos lados) y con faldón visual; sin pieza debajo, avisa;
    - `joroba` (`altura`, por defecto 0,12 m): bache coseno a lo largo de la pieza, con paredes
      que lo siguen. A más de ~6 m/s la bola despega en la cresta;
    - `medio-tubo` (`sube`): canal en U (fondo de 0,8 m, laterales de 0,45 m) que aparece y
      desaparece en los primeros y últimos 0,45 m. Prompt 18b: `sube: 2` sube (o, al revés, baja) dos
      niveles en una casilla: el aliviadero empinado de la presa (también vale para `tubo`);
    - `tubo` (`sube`): tubo cerrado de radio 0,3 m a ras del suelo (tag `tubo`, material `tubo`,
      caras hacia dentro), semitransparente con aros (tag `aros`); "boca" (muro con agujero) en
      los extremos sin otro tubo. Un tubo que sube girado 180° baja.
    - Las que suben (`sube`) lo hacen en forma de S (sin pendiente en los bordes): sin cambios
      bruscos de inclinación, que hacían botar la bola.
  - **Piezas del castillo** (prompt 15, `castlePieces.js`; en el laboratorio del castillo):
    - `puente`: tablones (material `madera` por defecto) sobre un hueco, sin paredes; prompt 18a:
      `fondo: 'agua'` = un arroyo pasa por debajo (agua a la altura de las piezas `agua`, tablones más
      finos, base y soportes como una pieza de agua, y conecta también por los lados con el agua de al
      lado; quien se cae, "¡Al agua!"); `ancho`
      (fracción, por defecto 0,8 = 1,6 m) y `baranda`: `cuerda` / `cadena` (postes por FUERA del
      tablero, tag `soporte-madera`, y cuerdas o cadenas colgando que solo se ven: no frenan la bola
      y si te sales, caes), `baja` (listón de 12 cm con física, tag especial `baranda` = pared de
      madera) o `ninguna`. Sin soportes debajo (salvo que la pieza los pida), solo largueros;
    - `arco`: suelo con paredes a los lados (de su estilo) y un arco de piedra encima: pilares
      sobre la línea de las paredes y medio círculo (luz libre 0,7 m a los lados, 1,7 m en el centro);
    - `tunel`: paredes bajas, 4 columnas en las esquinas y tejado a dos aguas a 1 m; abierto por
      los lados entre la pared y el tejado (la cámara ve dentro);
    - `hueco`: casilla SIN suelo que conecta por los 4 lados (no salen paredes entre ella y el
      camino; sí en sus bordes exteriores), con faldones por dentro. `fondo: 'vacio' | 'agua'` (foso
      `profundidad` m más abajo, por defecto 0,3; en el nivel más bajo del hoyo, ≤ 0,35 o lo tapa el
      terreno). Para el puente levadizo y la trampilla;
    - el arco y el túnel devuelven el tag especial `techo`: buildCourse lo guarda como una parte
      `pared` de material `piedra` y estilo `techo` (física de pared: rebote, "parada encima →
      fuera"), pero la **cámara no choca con él** (se quedaría encerrada debajo) y en el cliente
      `roofFade.js` lo vuelve semitransparente mientras tapa la bola.
    - `muralla` (prompt 16a): lienzo de muralla macizo a su `nivel`, con almenas (sin almenas entre
      dos murallas seguidas), que NO conecta con nada: inalcanzable, todo él es pared (parada encima →
      fuera). Lleva `wallBlock` (las casillas de juego de al lado ponen pared contra él SIN aviso) y
      `defaultSupport: 'muralla'`. Sirve para murallas, torres cuadradas y para separar zonas de
      distinta altura sin el aviso de "no encaja".
  - **Piezas del trigo** (prompt 18b, `fieldPieces.js`): `trigal` (casilla entera de trigo) y `sendero`
    (camino de tierra de `ancho` —fracción, por defecto 0,5 = 1 m— con trigo a los lados; `forma: 'recto'`
    de S a N o `'curva'` en L de S a E). El trigo es **zona-fuera** (tocarlo = "Zona prohibida", vuelve al
    último golpe), 1 cm por debajo del camino (a ras, la bola que rodaba pegada al borde lo rozaba).
    Conectan por los 4 lados (sin paredes entre camino y trigo). `fieldAt(tipo, datos, x, z)` dice dónde
    hay trigo: el cliente pone ahí las matas (`holeDecor.js`) y dibuja la zona-fuera como tierra de
    labranza (`furrowMaps`). El sendero se ve de tierra (`defaultLook: 'tierra'`, textura `textures/dirt.js`).
  - Un tipo puede decir su `defaultMaterial` (el puente: `madera`), su `defaultLook` (18b: el sendero,
    `tierra`) y su `defaultSupport`.
- **Paredes automáticas** (`walls.js`):
  - un borde lleva pared si la pieza conecta por ese lado y NO hay vecino que conecte de
    vuelta a la misma altura absoluta;
  - la pared va **por fuera** del borde (su cara interior coincide con él), así la zona
    jugable de cada pieza mide exactamente TILE_SIZE;
  - debajo de cada pared hay un faldón (tag `base`) del alto del borde fino (`BASE_RIM`);
  - en las esquinas exteriores se ponen **postes** para que no queden huecos;
  - un borde de caída (`drop`) junto a una pieza más baja no lleva pared por ningún lado.
- **Estilos de pared** (prompt 15, `wallStyles.js`): `madera` (la baranda de siempre), `piedra`
  (muro bajo de sillería) y `almena` (sillería con almenas). **La física es la misma** en los tres
  (la caja de 0,3 × 0,15 m); solo cambia lo de encima y el material por defecto (`piedra` en los de
  piedra). `wallCap(línea, estilo)` hace el remate redondo (tag `remate`) o la albardilla plana y
  las almenas cada ~0,4 m (tag `albardilla`, solo visual); `postCap` el de los postes. El faldón de
  debajo de un muro de piedra es de piedra (tag `zocalo`), no de tierra. Lo usan las paredes
  automáticas y las de las piezas (`sideWalls`, rampa, curva, curva peraltada…): `ctx.wallStyle`.
  Las partes `pared` van por material y estilo (`{ tag, material, style, geometry }`).
- **Avisos**: el constructor avisa (con `console.warn` y en `warnings`) si dos piezas se
  pisan, si un borde que conecta no encaja con su vecino (por ejemplo una rampa mal girada),
  si un tipo o una rotación no existen, o si falta la salida o el hoyo.
- **Constructor compartido** (`buildCourse.js`): solo usa el núcleo de Three.js y addons sin
  navegador, porque el servidor lo usará en Node. Devuelve
  `{ parts: [{ tag, geometry }], spawn, hole: { position, radius }, bounds, terrain, killY, warnings }`.
  - Tags con física: `suelo`, `pared`, `copa`, `terreno`, `agua`, `tubo`, `soporte-roca`,
    `soporte-madera`, `soporte-muralla` (y `zona-fuera` preparado; `aros` es solo visual).
    Solo visuales del prompt 15: `albardilla`, `zocalo`, `saetera`, `tablas`, `cuerda`, `cadena`.
    Del 17a: `borde`, franja de 7 cm a ras del suelo en los bordes peligrosos (lados abiertos y de caída
    —salvo la rampa de salto—, bordes de un suelo junto a un `hueco` y lados de `pasarela` y `puente` sin
    baranda baja; `walls.js` y `edgeStrips` de bankedPieces.js). El cliente solo la dibuja si el tema
    tiene `visibility.edges` (ámbar emisivo en las mazmorras).
    Una pieza que devuelve un tag que no está en `TAGS` da un error claro.
    Solo visuales: `sensor-hoyo`, `base` (borde fino bajo el suelo), `decoracion` (alfombrilla), `remate` (parte
    de arriba redondeada de las paredes: cilindros, tubos en las curvas y bolitas en las
    esquinas) y `marcador` (marcadores de salida).
  - `bounds` es solo el recorrido (sin el terreno): sirve para la sombra y la cámara.
  - **Terreno** (`terrain.js` + `random.js`): isla low-poly determinista (semilla = hash del id
    del hoyo, mismo resultado en cliente y servidor; las casillas de su malla crecen en islas
    grandes, como mucho ~3.000 triángulos). Llana y `BELOW_COURSE` (0,4 m = `CUP_DEPTH` + 10 cm) por debajo
    del nivel más bajo del recorrido junto a él, colinas suaves al alejarse y costa (elipse con ruido) que baja bajo el agua.
    Unos 1.600 triángulos, que son también el colisionador. `course.terrain` da
    `heightAt(x, z)`, `distanceToCourse(x, z)`, `waterLevel`, `center`, `radii` y `seed`.
    **El terreno tiene que quedar por debajo del fondo de las copas**: con 0,3 m, en un hoyo del
    nivel más bajo (hole03) el fondo de la copa y el terreno estaban en el mismo plano, el rayo de
    suelo veía el terreno justo antes de que la bola tocara el sensor y las reglas la sacaban
    "fuera: terreno" (no se podía embocar). `buildCourse` avisa si el terreno queda a menos de
    5 cm del fondo de la copa.
  - El suelo de todas las piezas se fusiona en **una sola geometría con los vértices unidos**
    (`mergeGeometries` + `mergeVertices`), sin costuras entre piezas. Las paredes se fusionan
    en otra.
  - El **cliente** usa esas partes para dibujar, con un material distinto por etiqueta.
    Las franjas del césped las pinta el cliente sobre una copia del suelo, que separa por
    material (cada triángulo, el de su casilla); hielo, arena, goma, nieve y piedra tienen
    sus propias texturas con relieve (`surfaceMaps` en `textures.js`; ver "Texturas" en Estilo visual).
  - La **física** usará sus vértices e índices para crear los colisionadores (trimesh), con el
    material que le toca. Así lo que se ve es exactamente con lo que choca la bola.
- **Soportes** (prompt 13, `supports.js` decide y `supportShapes.js` hace la geometría): ya no
  hay "mesetas" de tierra hasta el fondo. Cada pieza lleva solo un borde fino (`BASE_RIM`, 0,2 m)
  y debajo, hasta 0,3 m bajo el terreno, un soporte. Se elige con `soportes: 'roca' | 'madera' |
  'auto'` en el hoyo o en la pieza (manda la pieza; por defecto `auto`). `auto` decide así:
  `pasarela` y `tubo` → madera; menos de 0,7 m de alto → roca; zonas de ≥ 3 casillas y ≥ 1,2 m
  → roca (acantilado); zonas de 1–2 casillas o junto a un hueco → madera; el resto, según la
  semilla del hoyo.
  - roca: una columna por casilla (anillo de 6 trozos por lado, filas de 24 cm) deformada con
    ruido de semilla en coordenadas del mundo (sin grietas entre casillas): bultos, estratos y
    algún saliente. No sobresale en los primeros 25 cm. En los lados con pared sale 0,3 m más
    allá de ella (cornisa de hierba); hacia una casilla de juego más baja queda metida 0,15 m
    (que una bola que cae junto al borde no la roce). Bajo la copa, la tapa tiene un agujero;
  - madera: pilares en las esquinas (compartidos), vigas bajo los bordes, cruces en X en los
    lados libres de más de 0,7 m y escaleras decorativas (≥ 1,5 m, al azar). La pasarela y el
    tubo ya no llevan sus postes: los ponen los soportes;
  - tienen física: si la bola cae sobre ellos se ha salido, `'fuera'` con motivo `'caida'`
    (están en `OUT_OF_BOUNDS_SURFACES`). La cámara no los atraviesa;
  - cliente (`courseView.js`): roca con colores por vértice (estratos, grietas oscuras y verde
    donde mira hacia arriba) y madera con la textura de la baranda; colores en
    `theme.supports` (`rock`, `crack`, `ledge`, `wood`).
  - **muralla** (prompt 15, `soportes: 'muralla'`; `auto` NUNCA la elige): `wallColumn` en
    `supportShapes.js`, caras planas de sillería con la misma clasificación de lados que la roca
    (una muralla o roca vecina igual de alta tapa la cara; hacia una casilla de juego más baja,
    metida 0,15 m; junto a una pared, sigue la cara de fuera de la pared), **contrafuertes** que
    salen 0,25 m solo hacia fuera de los lados expuestos y empiezan 0,5 m bajo el borde, y
    **saeteras** (tag `saetera`, solo visual) en caras de ≥ 1,5 m. Tag físico `soporte-muralla`
    (material piedra, fuera = 'caida'). El `puente` y el `hueco` no llevan soporte.
- `npm run check:course` construye un hoyo en Node y muestra partes, triángulos, spawn, hoyo
  y avisos (`npm run check:course -- ruta/al/hoyo.js` para otro archivo).

### Obstáculos (`shared/obstacles/`, prompt 7)
- Sin DOM ni Node, como la física. En los datos del hoyo:
  `obstaculos: [{ tipo, x, z, nivel, rot, desfase, ...parámetros }]`. `x`/`z` en casillas (se
  permiten decimales), `nivel` y `rot` como las piezas (con rot 0 el camino va de S a N),
  `desfase` en segundos para que dos iguales no vayan a la par.
- Cada tipo es un archivo de `types/` con `params` (esquema con valores por defecto y rangos),
  `build(p)` (cuerpos con sus `parts` visuales con tag de color y sus `colliders`) y `pose(p, t)`
  (posición y rotación de cada cuerpo móvil, PURA: solo depende de t). Registro en `index.js`:
  añadir un tipo = un archivo + una línea.
  - `parts.js`: piezas que crean a la vez lo que se ve y su colisionador (`addBox`,
    `addCylinder`, `addSphere`, `addStripedBox`; `addDecoration` solo se ve) y `ease()`.
    Colisionadores: cajas redondeadas, cilindros y bolas de Rapier con material de `SURFACES` y
    tag físico `pared` (no se pisa: rebote, ajuste del giro y "parada encima → fuera") o `suelo`.
  - `params.js`: valida los parámetros y avisa claro ("'velocidad' 9 es mayor que el máximo
    (2); se usa 2"). Los avisos van a `course.warnings`.
  - `buildObstacles.js`: instancias `{ id, tipo, params, bodies, poseAt(t), toLocal, toWorld }`
    con poses en el mundo. `buildCourse` las deja en `course.obstacles` (y en los límites).
- Tipos (pensados para que no puedan aplastar la bola contra nada):
  - `molino`: casa de todo el ancho con un túnel de 0,6 m y aspas delante, separadas 30 cm de
    la fachada (`velocidad` vueltas/s, `aspas` 2–8, `sentido`);
  - `barra`: poste y barra a ras de suelo (4–16 cm) que gira (`velocidad`, `largo`, `sentido`);
  - `plataforma`: losa que va y viene a `destino: { x, z, nivel }` (relativo, en casillas) con
    easing coseno (`duracion`, `pausa`, `ancho`, `largo`, `barandas`, `material`; prompt 17a: `cadenas`,
    metros de cadena que suben desde sus esquinas, solo se ven y se mueven con ella);
  - `pendulo`: arco sobre las paredes y varilla con `bola` o `martillo` (`amplitud` en grados,
    `periodo`, `cabeza`); en los lados va alto, por encima de las paredes;
  - `puerta`: bloque de pared a pared que SUBE desde debajo del césped hasta 45 cm
    (`tiempoAbierta`, `tiempoCerrada`, `velocidad`): como mucho levanta la bola, nunca la aplasta.
- **Tipos que ACTÚAN sobre la bola** (prompt 8). Cada uno tiene `actions`; sus colisionadores
  llevan `action` (y `sensor: true` si son zonas, con `addZone`):
  - `acelerador`: placa con flechas; su velocidad hacia el norte local pasa a ser al menos
    `velocidad` (sin frenar a una más rápida ni tocar la lateral), con `enfriamiento` por bola;
  - `seta`: tallo (choque) con sombrero; sale con `max(entrada × rebote, impulsoMinimo)`,
    reflejada sobre la normal;
  - `trampolin`: lanza con `fuerza` a `angulo`, en la dirección de la bola o `'fija'` (norte
    local), y le quita el giro (el salto es siempre el mismo);
  - `cinta`: suelo fijo con `conveyor` (velocidad de arrastre); la rodadura lleva la bola a la
    velocidad de la cinta con `arrastre` y, al contrario que en una plataforma, **nunca** cuenta
    como parada encima (la arrastra hasta sacarla). Prompt 17b: `aspecto: 'railes'` = vía de vagoneta
    (grava, traviesas, dos raíles de hierro y una cadena central que avanza), con el mismo colisionador
    (`addCollider` admite ya `conveyor` y `action`);
  - `ventilador`: aspas (`pose(t)`) y zona de viento con aceleración
    `fuerza × (1 − distancia/alcance)`; `encendido`/`apagado` según t (`fanIsOn`); despierta a una
    bola parada si puede con la rodadura;
  - `teletransporte`: portales enlazados por `nombre`/`destino`; sale por el otro con la misma
    velocidad en los ejes del portal (o `velocidadSalida`, que se pone en el portal de ENTRADA), 35 cm
    por delante, +1 al contador de teletransportes y espera común de 0,6 s. Prompt 17b: `aspecto:
    'runas'` = arco de piedra con runas que brillan (tag `runa`, material sin luz en `obstaclesView.js`),
    con los mismos postes que chocan; un portal puede flotar (nivel decimal) y se cruza en el aire;
  - `canon`: búnker con boca (`boca`, `ancho`) que atrapa la bola (oculta, sin colisionador ni
    gravedad: `ball.captured`); tras `espera` sale desde la punta con el vector fijo `fuerza` ·
    (`angulo`, `inclinacion`). R funciona normal (`placeBall` deshace la captura).
- **Acciones** (`shared/physics/obstacleActions.js`): tras cada paso, para cada bola, se miran
  las zonas que toca AHORA (consulta de solapamiento) y los choques que Rapier ha resuelto con
  colisionadores con acción. La acción recibe `{ params, obstacle, t, dt, contact, ball }`; `ball`
  es un mando: `velocity`, `velocityBefore`, `setVelocity(v, quitarGiro)`, `unstop`,
  `cooldown(clave, s)`, `teleport`, `capture`, `findObstacle(nombre)` y `emit(accion)`.
- **Evento `'obstaculo'`**: `{ type, tipo, obstaculo (id), id (bola), accion, position, t }` (t =
  tiempo del hoyo). Las reglas lo reenvían y el servidor lo manda a todos. El cliente lo escribe
  en la consola en desarrollo y lanza su efecto (`client/obstacleEffects.js`: flechas y cinta
  que se desplazan, viento, seta y trampolín que se aplastan, portal que destella, cañón que
  apunta, retrocede y echa humo, salpicaduras), que empieza cuando el dibujo llega a su t.
- **Agua** (`shared/physics/water.js`): al tocarla (contacto resuelto), si la velocidad horizontal
  ≥ `SKIM_SPEED` (3,5 m/s), cae con ≤ `SKIM_MAX_ANGLE` (20°) y lleva < `SKIM_MAX` (3) rebotes,
  rebota como una piedra (pierde `SKIM_LOSS` 25 % y sale a ≥ `SKIM_MIN_UP` 1,2 m/s hacia
  arriba); si no, se hunde: evento físico `'hundida'` → las reglas dan `'fuera'` con motivo
  `'agua'` ("¡Al agua!"). Las dos cosas salpican (evento `'obstaculo'` con tipo `'agua'`).
- **Física** (`shared/physics/obstacleBodies.js`): partes fijas = cuerpos `fixed`; móviles =
  `kinematicPositionBased`, con `setNextKinematicTranslation/Rotation(pose(t + dt))` antes de cada
  paso (Rapier calcula su velocidad y empujan de verdad). `physics.time = stepCount × PHYSICS_STEP`.
- **Aspectos** (prompt 15, parámetro `aspecto` de los obstáculos de siempre, para el castillo): solo
  cambian el dibujo (o colisionadores equivalentes; `test:obstacles` 19 comprueba que son idénticos):
  - `puerta` → `rastrillo`: reja de barrotes de hierro (más juntos que la bola) con portalón de
    piedra y torno. Choca con la misma caja (`addCollider`, colisionador sin dibujo) y SUBE desde una
    ranura del suelo igual que la puerta: si bajara podría aplastar la bola;
  - `pendulo` → `hacha` (doble hoja) o `cuchilla` (media luna), con pórtico de pilares de piedra y
    cadena; la hoja choca como una caja fina (hacha) o dos cajas inclinadas (cuchilla), a 2 cm del
    suelo en el centro. Con ellas no se usa `cabeza`;
  - `canon` → `catapulta`: armazón de madera, brazo y cazo; el MISMO disparo determinista (el
    arco alto se consigue con `inclinacion` 60–70°). El cliente carga el brazo al atrapar y lo
    suelta al disparar (`ARM_TAGS`);
  - `molino` → `noria`: rueda de madera (las palas chocan como las aspas; los aros solo se ven) y
    casa de piedra.
  Tags de color nuevos: `hierro`, `cadena`, `sillar`, `maderaOscura`, `hoja` (todos los temas).
  Prompt 18b (Valle): `cinta` → `grano` (lona con grano entre dos tablones), `puerta` → `compuerta`
  (tablones con flejes entre guías de piedra y torno; sube desde el suelo como la puerta), `ventilador` →
  `molinillo` (molinillo de papel de colores sobre un poste de madera; el mismo viento) y `plataforma` →
  `esclusa` (tablones mojados y argollas). Prompt 22a (Las Cascadas): `cinta` → `corriente` (agua turquesa
  con vetas de espuma y ondas que avanzan —material propio `corriente` con `currentTexture()`— y piedras en
  las orillas) y `plataforma` → `tronco` (balsa de tres troncos con anillos) y `hoja` (nenúfar gigante con su
  muesca y una flor); en los dos últimos la losa choca igual pero no se dibuja (`addCollider`). La prueba 19
  compara sus colisionadores (12 aspectos).
  Prompt 23a (El Torneo): `barra` → `lanza` (asta de madera con punta de hierro y banderín) y `paja` → `valla`
  (valla de justas a rayas). Prompt 23b: `pendulo` → `martillo` (martillo de forja con yunques), `ventilador` →
  `fuelle`, `cinta` → `mesa` (mesa de forja con barras al rojo), `ariete` → `carro`, `plataforma` → `carro`,
  `teletransporte` → `feria` (puerta de feriante) y `paja` → `yunque`. Todos dibujan con `addCollider` /
  `addCylinderCollider` (parts.js) lo mismo que chocan los originales (prueba 19, 21 pares).
  **Brasas** (prompt 23b): pieza `brasas` (fieldPieces.js) = zona prohibida con su propio tag `brasas` (1 cm bajo el
  camino, conecta por los 4 lados; "¡Las brasas!" y vuelve al último golpe); el cliente la dibuja como carbón con
  grietas al rojo que brillan (`coalMaterial` en courseView.js). Prueba 27 de `test:obstacles`.
- **Obstáculos del castillo** (prompt 15, con `pose(t)` y sin poder aplastar la bola):
  - `puente-levadizo` (`tiempoAbajo`, `tiempoArriba`, `duracion`, `angulo` 80°, `ancho`): tablero
    con bisagra en su borde S sobre una casilla `hueco` (foso); bajado es suelo, subido es una pared
    y deja el foso al descubierto. Torres de piedra sobre las paredes;
  - `trampilla` (`periodo`, `abierta`, `duracion`, `angulo`): dos hojas sobre un `hueco` con las
    bisagras en E y O que se abren HACIA ABAJO; lo de encima cae (ciclo común en `types/hinge.js`);
  - `ariete` (`amplitud`, `periodo`): tronco colgado de dos cadenas paralelas que oscila A LO LARGO
    del camino sin girar (paralelogramo): en el centro pasa a 3 cm del suelo y al alejarse sube.
    Las cadenas son cuerpos fijos sin colisionador que el cliente mueve con `pose`.
  - El tablero del puente levadizo y las hojas de la trampilla son colisionadores aparte del suelo:
    con el canto en ángulo recto a ras del suelo LANZABAN la bola medio metro al entrar (arista
    fantasma: el suelo lo evita por ser una malla soldada). Llevan los cantos redondeados (3 cm) y
    están 2 mm por debajo del suelo (prompt 16a).
  - **Bala de paja** (prompt 16b, `paja`: `largo`, `fondo`, `alto` —0,9 = una bala sobre otra—):
    bloque fijo de pared con material `nieve`, casi sin rebote (0,2 m/s contra 2,7 m/s en la madera):
    la bola que choca se queda "muerta" junto a ella. Sirve de **tope fiable** al final de un golpe (en
    una esquina o contra una muralla, la bola se para siempre en el mismo sitio) y para estrechar
    pasillos. Cuerdas y briznas solo se ven (tags `paja` y `cuerdaPaja` en los 3 temas).
  - **Obstáculos del Valle** (prompt 18a, con `pose(t)` y sin poder aplastar la bola):
  - `molino-grande` (`velocidad` 0,07 vueltas/s, `sentido`): base de piedra de toda la casilla con un
    túnel de 0,6 m, torre encalada de ~7 m (solo se ve) y CUATRO aspas de 3,2 m 30 cm por delante de la
    torre; abajo, la punta pasa a 5 cm del suelo y barre solo el centro de la casilla (|x| < 1 m). Un
    aspa cada 3,6 s; en valle3 el túnel se cruza en el 85 % del ciclo;
  - `noria-grande` (`radio` 2, `cangilones` 4, `duracion` 2, `pausa` 4, `sentido`, `ancho`, `fondo`):
    rueda de agua que gira A SALTOS (un cuarto de vuelta en `duracion`, parada `pausa`); en cada parada un
    cangilón está a ras de la entrada (abajo) y otro `radio` m más alto a un lado (la salida). Los
    cangilones van rectos, con suelo de arena (la bola se para) y paredes al N y en los extremos; la
    entrada y la salida, al S (local) de la casilla. Se mueven paralelos a esos bordes (no aprietan nada).
    La rueda, los radios y el eje solo se ven. La casilla de la noria y las de los lados son `hueco` con
    agua (el canal); la salida lleva `abierto` hacia el cangilón. Para golpear en la parada SIGUIENTE, el
    `momento` usa un periodo de dos ciclos (12 s).
- **Suelo que se inclina** (`ball.js`, `afterRest`): una bola en reposo anclada a un obstáculo se
    suelta (`wakeBall`) si lo que pisa se inclina más de 6°. Si no, se quedaría pegada al tablero
    del puente levadizo mientras sube. La plataforma y el ascensor no cambian.
- **Superficie móvil**: la velocidad del punto del obstáculo bajo la bola se calcula exacta con
  `pose(t)` y `pose(t + dt)` (`ball.surfaceVelocity`). La rodadura y la parada se miden respecto
  a ella: una bola quieta sobre una plataforma está "parada" (y se puede golpear) aunque se mueva;
  al pararse se le pone la velocidad de la superficie, y el golpe se suma a ella.
- **Último sitio de golpe anclado**: si se golpea desde un obstáculo móvil, las reglas guardan
  el punto LOCAL del obstáculo (`physics.anchorOf`); al reiniciar (R) o reaparecer, la bola
  vuelve a ese punto del obstáculo donde esté ahora (`physics.anchorToWorld`).
- **Antiatravesar** (`preventTunneling` en `ball.js`): además del CCD, si en un paso el centro de
  la bola cruza la cara de una pared (o del suelo hacia abajo), empujada por un obstáculo, se
  devuelve al lado bueno. R funciona siempre y a los 30 s atascada sale sola.
- Cliente: `client/obstaclesView.js` (un grupo por cuerpo, una malla por tag de color con
  `theme.obstacles`, movido con `poseAt(t)` en cada fotograma). F3 también dibuja sus
  colisionadores moviéndose.
- `npm run test:obstacles` (27 pruebas; la 27, del 23b: las brasas son zona prohibida; la 26, del 19: la esclusa en diagonal de valle6 llega junto a
  una bola que espera en el canal sin tocarla; la 25, del 18b: en valle5 la bola que entra en el trigo vuelve con
  "zona-fuera" y la del sendero no; la 23 y la 24, del prompt 18a: la noria de valle3 sube la bola y la
  saca arriba, igual dos veces, y el aspa del molino grande empuja sin aplastar; la 19 compara también los aspectos `runas` y `railes` (17b); la
  22, del prompt 16b: la bala de paja casi no rebota, en
  el hoyo 5 de La Fortaleza; las 16–21, del prompt 15, en el laboratorio del castillo:
  puente levadizo —bajado se cruza, una bola parada encima se suelta al subir, subido cae al foso—,
  trampilla, ariete que empuja sin meter la bola en el suelo, rastrillo/noria/catapulta con los
  mismos colisionadores que la puerta/molino/cañón, dos disparos de catapulta idénticos y hacha y
  cuchilla que golpean): determinismo de `pose(t)` y de una simulación en
  hole02, la barra empuja, la plataforma lleva la bola "parada", R tras golpear desde la
  plataforma, la puerta cerrada bloquea y abierta deja pasar, una plataforma que aplasta no hace
  atravesar el suelo; y acelerador, seta, trampolín, cinta, ventilador, teletransporte, cañón
  (dos disparos idénticos) y agua (rebote rasante / fuera por `'agua'`).

### Módulo de reglas compartido (`shared/rules/`)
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

### Red (implementada en el prompt 6)
- Socket.IO con todos los nombres de mensajes en `shared/protocol.js`:
  - cliente → servidor: `'golpe'` `{ dir: {x, z}, velocidad }`, `'reiniciar'`, `'ping'` (con
    respuesta), los de la sala y la partida (ver más abajo), y solo en desarrollo
    `'debug:colocar'`, `'debug:soltar'`, `'debug:fisica'` (`{ name, value }` o
    `{ surface, field, value }`), `'debug:reglas'`, `'debug:cargarHoyo'` (`{ holeId }`: el
    servidor rehace recorrido, física y reglas, conserva los ajustes y manda otra bienvenida a
    todos) y, del prompt 20b, `'debug:rebote'` (`{ preset }`: para todos, al momento; el servidor
    responde a todos con `'debug:parametros'`) y `'debug:tablaRebote'` (con respuesta: la tabla de
    medidas con los parámetros actuales, que `server/bounceWorker.js` calcula en un hilo aparte, ~1 s);
  - servidor → cliente: `'bienvenida'` `{ you, holeId, config, players, snapshot, tick,
    devParams }`, `'instantanea'`, `'evento'` (eventos de las reglas con `id` y `tick`, fiables)
    y `'jugadores'` `[{ id, number, strokes, maxStrokes, status, respawning }]`; en desarrollo,
    `'debug:datosGolpe'` (medidas de tu último golpe, al acabar).
- **Instantáneas** (`server/snapshot.js`), `SNAPSHOT_RATE` (60/s) con `volatile` (si se pierde
  una no pasa nada): `{ t, tick, bolas: [{ id, p (mm), q (cuaternión, 4 decimales), parada,
  embocada, oculta, fantasma, tp }] }` (`fantasma`, prompt 20: con colisión, aún no choca con las
  demás; el cliente la dibuja semitransparente, opacidad 0,45 y sin sombra). `tp` es el contador de **teletransportes** de la física (sube en
  `addBall` y `placeBall`): si cambia, el cliente no interpola.
- **Reloj compartido** (`client/network.js`): ping cada 2 s; desfase = horaServidor −
  (t0 + t1) / 2, quedándose con la medida de menor ida y vuelta de las últimas 10.
- **Interpolación** (`client/snapshotBuffer.js`): se dibuja en `serverNow() − INTERP_DELAY`
  (50 ms, en `client/settings.js`), lerp de posición y slerp de rotación entre las dos
  instantáneas que rodean ese momento; sin una más nueva se mantiene la última.
- El cliente **no ejecuta física ni reglas** (ya no carga Rapier: el paquete pasó de 4,8 MB a
  ~0,75 MB). HUD, avisos, anillo de "lista" y permiso para apuntar salen del estado y los eventos
  del servidor. Tras enviar un golpe no se puede volver a apuntar hasta ver moverse la bola (o
  0,6 s, por si el servidor lo rechaza).
- **Reconexión**: si se corta, "Reconectando…"; al volver, el cliente se vuelve a unir con su
  llave, recupera su jugador y llega otra bienvenida: todo se reconstruye sin recargar
  (`client/world.js` monta y desmonta el mundo del hoyo). Ver "Sala de espera".
- `npm run test:net`: servidor en el puerto 3199 (con `--reconexion 300`) + dos clientes que se
  unen a la sala (A empieza la partida); comprueba bienvenida e instantáneas, que los dos ven
  moverse la bola de A, **determinismo servidor = simulación local** (repitiendo en local los
  mismos `tick` de entrada y de golpe), golpe en movimiento ignorado y que, al desconectarse A,
  su bola desaparece pasado el tiempo de reconexión.
- **Obstáculos móviles** (prompt 7): su posición es una función pura del tiempo del hoyo,
  `pose(t)`. El servidor los mueve como cuerpos cinemáticos y el cliente los dibuja con la misma
  función. **No se envían por red**: la bienvenida y cada instantánea llevan `ht` (tiempo del
  hoyo de ese paso) y el cliente calcula `t = ht + (serverNow() − INTERP_DELAY − t_instantánea)`
  con la última instantánea anterior (`snapshotBuffer.holeTimeAt`). Es "inicio del hoyo + reloj
  compartido", corregido con cada instantánea (nunca se desincroniza aunque el servidor se
  atasque), y en el mismo instante en que se dibujan las bolas.
- **Golpe propio**: la animación del palo se ve al instante en tu pantalla. El movimiento de la
  bola llega del servidor, y en red local el retraso es imperceptible.

### Sala de espera (prompt 9)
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

### Partida (`server/game.js`, prompt 10)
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

### Cliente: partida (prompt 10)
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

### Sonido y efectos (prompt 21)
- **La física solo AVISA**: nada de esto cambia la simulación (`sim` y `test:holes` dan exactamente lo
  mismo que antes; `test:audio` 6 lo comprueba). En `shared/` solo hay dos cosas nuevas:
  - el evento físico **`'rebote'`** `{ id, position, velocidad, superficie, tipo: 'pared' | 'suelo', t }`,
    que sale de `bounce()` en `ball.js` (`bounceEvent`) cuando el choque pasa de `BOUNCE_SOUND_SPEED`
    (0,8 m/s). Por bola, como mucho uno cada `BOUNCE_EVENT_COOLDOWN` (80 ms) y `BOUNCE_EVENT_MAX` (8) por
    segundo, con un cubo de fichas en `ball.sound` (estado que la física no lee). Las reglas lo reenvían;
    es fiable, como los demás eventos;
  - la `velocidad` del golpe en el evento `'golpe'` (para el sonido del golpe de los demás).
- **Motor de sonido** (`client/audio/`), sin archivos de audio: todo se sintetiza en JavaScript.
  - `synth.js`: funciones puras (senos amortiguados, ruido, filtros de un polo, envolventes, bucles sin
    costura) a 22.050 muestras/s.
  - `sounds.js`: catálogo de 36 sonidos con su receta y `SOUND_SETTINGS` (volumen, tono, duración:
    F1 → Sonido) y 3 variantes de tono (±4 %).
  - `engine.js`:
    - un `AudioContext` que se activa con el primer clic o tecla y se suspende con la pestaña oculta;
    - los sonidos se generan una vez, poco a poco en ratos libres (~0,3 s en total), o al momento si
      hacen falta antes;
    - buses general → efectos, interfaz y música;
    - sonido posicional: `StereoPanner` con el lado respecto a la cámara y volumen 1 / (1 + d/6),
      callado a más de 40 m; los tuyos a volumen pleno;
    - como mucho 24 voces (`voices.js`): se corta la que menos importa (prioridad × volumen); los
      continuos cuentan, hasta 8;
    - sin Web Audio, todo funciona en silencio. **M** silencia todo.
  - `gameSounds.js`: `soundsForEvent(evento)`, una tabla pura de qué suena con cada evento:
    - golpe (volumen y tono según la fuerza; el tuyo, al soltar el palo, sin esperar a la red);
    - rebotes por material: pared de madera, piedra, goma, paja; suelo de césped, arena,
      piedra/madera, hielo y agua;
    - bolas, copa (+ fanfarria en un hoyo en uno), salpicadura y rebote rasante, fuera y reaparecer;
    - acelerador, seta y trampolín (boing), ventilador, portal, y cañón y catapulta (carga y disparo).
  - `rolling.js`: rodar, calculado en el cliente con lo que se ve.
    - Volumen y tono según la velocidad, filtro según el material (`course.materialAt`).
    - Solo pegada al suelo y en las 4 bolas más cercanas (la tuya siempre).
  - `obstacleSounds.js`: lo que se calcula con `pose(t)`, sin red:
    - zumbido de los que se mueven siempre (molino, molino grande, noria grande, cinta, ventilador
      encendido; los 4 más cercanos a < 15 m);
    - traqueteo al arrancar y golpe seco al pararse en puente levadizo, trampilla,
      puerta/rastrillo/compuerta y plataforma/esclusa;
    - silbido de péndulo y ariete al pasar por abajo (máximo de velocidad).
  - `music.js`: una pieza por tema, generada con semilla.
    - 16 compases, melodía y bajo con osciladores, programados con 0,3 s de antelación.
    - pradera: pentatónica, 92 bpm; valle: mixolidio, 84 bpm; castillo: dórico, 76 bpm, con bordón;
      mazmorras: menor, 60 bpm, con campanita.
    - APAGADA por defecto.
  - `soundPanel.js`: F1 → "Sonido" (solo desarrollo). Escuchar cada sonido, deslizadores de volumen,
    tono y duración (se rehace al soltar) y "Copiar constantes".
  - Interfaz: clic de los botones, mensaje de chat, tic cada segundo de los últimos 30 (más agudo los 5
    últimos, `matchView` `onTick`), inicio del hoyo (al acabar la presentación), resultados y podio.
- **Efectos visuales** (`client/effects/`, solo cliente, una llamada de dibujo cada uno, con
  `pointsMaterial.js`: puntos con color, transparencia y tamaño en metros):
  - `trails.js`: estela del color del jugador (más clara) a > 2 m/s; 12 / 24 / 32 puntos por bola en
    baja / media / alta;
  - `particles.js`: hasta 150 / 400 / 800 partículas:
    - polvo del color del suelo al botar a > 2 m/s;
    - chispas en paredes de piedra a > 2,5 m/s;
    - gotas en el agua;
    - confeti al embocar (40; 120 en un hoyo en uno).
  - `world.updateFeedback` / `world.onFeedbackEvent` los mueven y los lanzan.
- **Temblor de cámara** (`camera.js` `shake`): en tus golpes de ≥ 80 %, 0,2 s, como mucho 1,5 cm y 0,15°.
  Se quita en Opciones.
- **Tutorial del golpe clásico** (`ui/strokeTutorial.js`):
  - al pulsar "Jugar" la primera vez en clásico, una tarjeta con un ratón dibujado que se mueve en 3
    pasos ("Mantén el clic", "Lleva el ratón hacia ti", "Empuja hacia delante"; "Saltar");
  - se puede volver a ver desde Opciones;
  - pista arriba en los 3 primeros golpes.
- **FPS medidos** (hole01, vista general, 8 bolas golpeando sin parar —7 jugadores falsos y el navegador—,
  Chrome sin ventana con GPU a 1920×1080, 2 pasadas), con / sin efectos y sonido:
  - baja: 164 / 160–162;
  - media: 119–120 / 121;
  - alta: 55 / 55.
  Iguales dentro del ruido; 70–76 llamadas de dibujo.
- `npm run test:audio` (7 pruebas):
  1. cada evento de partidas simuladas dispara su sonido;
  2. los 36 sonidos se generan sin NaN, con pico ≤ 1 y su duración;
  3. límite de 24 voces;
  4. sin Web Audio no hay errores, y con un Web Audio falso nunca suenan más de 24;
  5. `'rebote'` limitado;
  6. escuchar los eventos no cambia la simulación;
  7. la música de los 4 temas.
- **Lo que solo se ha revisado por código** (hay que escucharlo en F1 → Sonido y ajustar): todos los
  sonidos.

### Cliente: pantallas (prompt 9)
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
│   ├── index.js          # Express + Socket.IO, arranque (--partida, --port, --reconexion), IP
│   ├── addresses.js      # IPv4 de red local y recuadro de direcciones
│   ├── room.js           # Une sockets, sala y partida: unirse, empezar, chat, reconexión
│   ├── lobby.js          # Sala (lógica): jugadores, llaves, anfitrión, ajustes, límite de chat
│   ├── session.js        # Hoyo en juego: física + reglas, bucle, instantáneas y eventos
│   ├── snapshot.js       # Construye las instantáneas
│   ├── bounceWorker.js   # Tabla del rebote en un hilo aparte (F1 → Rebote, prompt 20b)
│   └── game.js           # Partida: máquina de estados, temporizador, marcador, clasificación
├── client/
│   ├── index.html
│   ├── main.js           # Punto de entrada: pantallas (entrada, sala, juego) y bucle principal
│   ├── identity.js       # Preferencias (localStorage) y llave de reconexión (sessionStorage)
│   ├── gameEvents.js     # Avisos y efectos según los eventos de las reglas
│   ├── nameTags.js       # Nombres sobre las bolas de los demás
│   ├── ballPreview.js    # Vista previa 3D de la bola (pantalla de entrada)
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
│   ├── ballsView.js      # Bolas de todos (del color de su jugador); estelas (pendiente)
│   ├── input.js          # Ratón (Pointer Lock) y teclado
│   ├── network.js        # Conexión Socket.IO, reloj compartido y simulador de mala red
│   ├── debug.js          # F2 alambre y F3 colisionadores (solo desarrollo)
│   ├── debugPanel.js     # Panel lil-gui, F1 (red, física y reglas del servidor…)
│   ├── audio/            # Prompt 21: synth, sounds (catálogo), voices, engine (Web Audio), gameSounds
│   │                     #   (evento → sonido), rolling, obstacleSounds, music, soundPanel (F1)
│   ├── effects/          # Prompt 21: pointsMaterial, trails (estelas), particles (polvo, chispas, confeti)
│   └── ui/               # theme.css, icons.js, logo, HUD, avisos, menú, conexión, entry
│                         #   (entrada), lobby (sala), courseCards y courseThemes (tarjetas de recorrido), chat, holeIntro,
│                         #   scoreboard, finalScreen; options (menú de opciones, prompt 19); strokeTutorial (21)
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
│   └── holeRoutes.js     # Jugar rutas, ventanas de saltos, atajos y botes (para test:holes)
└── shared/
    ├── constants.js
    ├── protocol.js       # Nombres de todos los mensajes de red
    ├── players.js        # Jugadores: máximo, nombres, colores, reconexión, límites del chat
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
    └── holes/            # hole01–03, valle1–6, fortaleza1–6, mazmorras1–6, cascadas1–6, torneo1–6, lab.js, labCastillo.js, prueba.js (hoyo de
                          #   pruebas), intro.js e index.js
```

## Guía de diseño de hoyos

Reglas aprendidas en los prompts 12 y 13 para que todos los recorridos tengan la calidad de hole01
(que gustó tal cual). Un hoyo nuevo no está terminado hasta cumplirlas TODAS.

**1. Forma y medidas**
- Longitud del camino principal: **35–50 m** (hole01 ~48 m). Par **4 o 5** (par 4 solo para los más
  suaves del principio del recorrido); la ruta de prueba tiene que embocar en par o menos.
- **Varios niveles** (`RAMP_RISE` 0,5 m por nivel: 2 o 3 niveles distintos) y **al menos un salto**
  (`rampa-salto` o `caida`) que decida el camino.
- **Un atajo arriesgado**: hoyo en 3 golpes o menos si sale bien, y que cueste caro si sale mal (caída al
  vacío, agua, una aspa…). Nunca un hoyo en uno al azar: la prueba G lo avisa (400 golpes al azar).
- Ningún tramo largo de césped antes de un salto (la bola pierde ~2,6 m/s por segundo): los saltos
  necesitan ≤ 4–5 m de carrera o una bajada antes. La arena antes de un salto lo mata; desde la
  arena el putt necesita más fuerza (hole03 usa 4,2 m/s).

**2. Rutas de prueba y ventanas de fuerza** (`rutaPrueba`, `rutaAtajo`, `camara`; ver "Formato de un hoyo")
- Cada salto lleva `salto: { nombre, zona }`. La **ventana de fuerza** (tramo del 1–100 % de la fuerza
  que deja la bola en su zona) tiene que medir **entre el 5 y el 40 %** (la prueba F avisa fuera de
  eso); la ruta usa un valor del centro de la ventana. Más avanzado el recorrido, ventanas más
  estrechas (hole01: 18–38 %; hole02: 13–22 %; hole03: 8–17 %).
- **Regla del prompt 16b** (la prueba J la mide):
  - el **camino seguro** tiene que ser asequible: **cada golpe** con una ventana de fuerza de **al menos
    el 15 %**. Si un salto es obligatorio en el camino seguro, que sea generoso;
  - el **atajo** puede ser muy exigente (ventana de hasta el 4 %, o depender del momento de un obstáculo
    o de una puntería fina), porque es opcional.
- **Regla del prompt 17b, de MOMENTO** (la prueba J la mide y FALLA si no se cumple): en el camino
  seguro, un golpe que dependa de un obstáculo móvil tiene que poder darse en al menos el **25 % de su
  ciclo** (≥ 1,5 s de 6 s). Para conseguirlo: aberturas más largas, obstáculos más lentos o desfasados.
  El atajo puede tener ventanas de tiempo estrechas.
- **El atajo nunca puede ser más fácil que el camino seguro**: su ventana de fuerza (o de tiempo, o de
  puntería) más estrecha que la de cualquier golpe del camino seguro, o un castigo claro si fallas.
- **Cómo conseguir ventanas de tiempo anchas** (17b):
  - varios péndulos seguidos: el MISMO periodo y "en ola", cada uno retrasado lo que tarda la bola en
    llegar a él (desfase = −tiempo de viaje); así sus momentos peligrosos coinciden para la bola;
  - con el mismo periodo, la variedad sale de la amplitud;
  - un péndulo que se cruza dos veces por periodo deja como mucho medio periodo libre: si hace falta
    más, más lento (`pendulo.periodo` admite hasta 12 s);
  - una barra giratoria tapa siempre la misma fracción de su vuelta: no ayuda ralentizarla, sino pasar
    más lejos del poste;
  - un ascensor o una puerta: más pausa en el extremo que importa.
- **Trampas del 17b**: `pared: TODOS` en todas las piezas tapa también los errores (una pieza a un
  nivel equivocado deja de avisar): ponerla solo en los lados que de verdad son a propósito. Un borde
  abierto hacia el vacío junto al camino recibe bolas perdidas (hoyos en uno de rebote): protegerlo
  con paja dejando solo un hueco. La "boca" de un tubo es un muro con un agujero de 0,6 m: la bola tiene
  que llegar centrada (una bala de paja más gruesa la deja en la línea).
- **Trucos del 18a para que la bola acabe siempre en el mismo sitio** (así se arreglaron los hoyos de
  Pradera, que no cumplían el 15 %):
  - una **rampa de subida** después del sitio de parada: lo que va fuerte sube y vuelve rodando (la
    arena del pie la frena). No sirve una rampa de salto: su tramo llano de arriba (0,6 m) se queda con la
    bola lenta;
  - un **aterrizaje en bajada** que acaba en una esquina con **paja**: cualquier fuerza deja la bola contra
    la paja;
  - un **puente con baranda baja**: la bola que llega por una curva peraltada se queda entre las barandas;
  - el golpe siguiente con `objetivo` en vez de ángulo fijo (se adapta a dónde ha quedado la bola);
  - una bala de paja **girada** al fondo de un aterrizaje: para la bola sin tapar un atajo que sale en
    diagonal (hole03);
  - **cuidado**: tras una curva peraltada la bola no sube más de ~0,5 m (pierde demasiada velocidad); en
    una `curva` normal, una bola parada cerca de la esquina de dentro choca de frente con la pared curva;
    la arena antes de un golpe largo lo mata (desde la arena hace falta mucha más fuerza).
- **Cómo conseguir ventanas anchas** (aprendido en el 16b): que cada golpe acabe en un **sitio de
  parada fiable**: una bala de paja contra la pared de una esquina, una rampa de bajada hacia una pared
  (la bola rueda sola al fondo) o la pared de enfrente al subir una rampa. Si la bola acaba cada vez en
  un sitio distinto, el golpe siguiente no sirve desde todos y las ventanas de los dos se estrechan.
  Peligros del 16b: una `curva-peraltada` a más de ~6 m/s lanza la bola por los aires (con peralte
  0,35); una `curva` normal solo se toma bien entrando por el lado de FUERA (pegada a la esquina de
  dentro, choca de frente con la pared curva y vuelve); y un hueco sin pieza junto a una muralla deja
  sus contrafuertes dentro (en el pozo de un ascensor, poner una pieza `hueco`).
- Con obstáculos móviles, cada golpe lleva su `momento: { periodo, desde, hasta }` y los periodos
  se **sincronizan** (hole02: todo cada 10 s, la puerta abierta = el ascensor abajo). La prueba E repite
  la ruta esperando 0,3 y 1 s antes de cada golpe: tiene que seguir saliendo.
- Para medir: `check:course` (0 avisos), `test:holes -- holeXX` y las herramientas de
  `scripts/holeRoutes.js` (`playShots`, `jumpWindow`, `randomHoleInOnes`). Para afinar un golpe se
  barre la fuerza (o el ángulo) y se mira dónde para la bola.

**3. Que se pueda leer el hoyo**
- El camino principal se ve claro desde la salida y la **bandera se ve** (o la presentación la
  enseña): rellenar `camara` con las casillas del camino, de la bandera a la salida.
- Cada peligro con su aspecto propio (agua azul, barra con franjas de aviso, arena amarilla);
  paredes y colores que separen el camino de lo que no lo es.
- Un tubo o un cañón no puede llevar la bola directa al hoyo sin más (hole02 tuvo que mover el
  hoyo); el hoyo no debe quedar al alcance de un solo golpe sin riesgo.
- Todo es justo: nada aplasta la bola, una bola caída vuelve al último golpe y siempre se puede
  pulsar R. El terreno de la isla tiene que quedar ≥ 5 cm por debajo del fondo de la copa.

**4. Variedad y progresión dentro del recorrido**
- **No repetir la estructura**: cada hoyo del recorrido tiene la suya (Pradera: hole01 es un bucle
  alrededor de un barranco; hole02, subida y bajada con obstáculos móviles; hole03, de isla en isla
  sobre un lago) y su obstáculo estrella (saltos, molino, cañón).
- **Progresión de dificultad**: primero el de ventanas anchas y sin obstáculos móviles, después el de
  obstáculos que piden "momento" y al final el más difícil (ventanas estrechas, agua, atajo muy
  arriesgado). La `dificultad` (1-5) del recorrido es la del conjunto.

**5. Soportes, decoración y tema**
- `soportes` (por hoyo o por pieza): `auto` casi siempre; `roca` para zonas grandes y altas
  (acantilados), `madera` para piezas pequeñas, estrechas, pasarelas y junto a huecos. Los soportes
  cuentan como "fuera" y no pueden invadir el juego (hay que mirar las caídas y los aterrizajes).
- `tema` del hoyo: uno nuevo se hace copiando `themes/pradera.js` con TODAS sus claves (`course`,
  `obstacles`, `sky`, `fog`, `light`, `water`, `terrain`, `supports`, `decoration` con sus 13 tipos (18a: `sheep`, `cow`)
  —`count: 0` si no hay—, `clouds`, `card`, `stone`, `carpet`, `enclosure`, `visibility`) y registrándolo en
  `themes/index.js`; si falta una clave se ve magenta o `NaN` (`npm run check:themes` lo dice).
  `material` y `materialPared` eligen las superficies (cesped, arena, hielo, nieve, piedra, goma,
  alfombra) y `aspecto`, cómo se ve el suelo.

**5b. Castillo y mazmorras** (prompt 15)
- Paredes: `estiloPared: 'almena'` en lo alto de las murallas y los bordes "de fortaleza";
  `'piedra'` en patios y pasillos; `'madera'` para lo provisional (andamios, puentes). Mismo juego en
  los tres: solo cambia el aspecto.
- Partes altas del castillo sobre `soportes: 'muralla'`; los acantilados naturales, con `roca`.
- Suelos: losas (`piedra`) para patios, adoquines (`aspecto: 'adoquines'`) para calles y rampas,
  tablones (`madera`, rápido: poca fricción) para puentes y pasarelas, alfombra (frena) para salones.
- `arco` y `tunel` adornan el camino sin cambiar el juego: no los pongas justo antes de un salto (la
  cámara ve peor) ni seguidos más de 2–3 túneles. Nada que la bola pueda alcanzar por encima de ellos.
- `puente-levadizo` y `trampilla` siempre sobre una casilla `hueco`; con agua debajo (`fondo:
  'agua'`) el castigo se entiende mejor. Sincroniza sus tiempos con la ruta (`momento`).
- En las mazmorras se ve poco a lo lejos (niebla a 10–46 m): hoyos más cortos y con curvas, la
  bandera cerca de una antorcha, y nada importante a más de ~25 m de la cámara.
- **Que se vea en la oscuridad** (prompt 17a, `theme.visibility`): antorchas de `decoracion` a lo largo
  del camino (cada una pone un charco de luz en el suelo: hay que ponerlas a la altura del suelo de al
  lado), bordes peligrosos en ámbar (`borde`, automáticos), y la bola, el anillo, la flecha y el metal de
  los obstáculos ya brillan solos. Comprobar con capturas en baja, media y alta y con la cámara que sigue
  a la bola (una reja o un poste de decoración cerca del pasillo la tapa).
- Comprobar cada hoyo también con `golf.tema(…)` si va a usarse en "El Torneo" (mezcla de temas).

**5c. Valle de los Molinos** (prompt 18a)
- Tema `valle` (copia de `pradera`: césped más cálido, más flores y matorral, menos pinos, ovejas y vacas
  al azar). Lo rural se pone a mano con `decoracion`: molinos de fondo (pequeños, para que el molino del
  hoyo destaque), vallas, campos de trigo y caminos de tierra; todo FUERA de las casillas de juego.
- Agua: arroyos de piezas `agua` (a 6 cm: se puede rebotar como una piedra, el atajo de valle1) y
  puentes con `fondo: 'agua'` por encima.
- Trigo (18b): `trigal` y `sendero`; los senderos de 1 m se juegan bien en línea recta y con un tope de paja
  en cada esquina. Una meseta de trigo más alta (otro nivel) lleva pared contra el trigo de abajo:
  mejor no poner trigales de distinta altura juntos (salen paredes en medio del campo).
- Lecciones del 18b: una plataforma que BAJA (esclusa) no castiga si se llega tarde (la bola cae encima);
  un putt largo en diagonal falla a menudo: que el último golpe deje la bola en línea recta con el hoyo;
  y un poste de pared en la esquina de un verde (por una casilla que falta) para la bola que sale de
  un tubo.

**5d. Las Cascadas** (prompt 22a)
- Tema `cascadas`; rocas, helechos, troncos y cascadas a mano en `decoracion` (fuera de las casillas; los
  nenúfares pequeños, solo en los rincones del agua por donde no pasa la bola).
- **El agua al mismo nivel que el suelo no pone pared**: un verde o una piedra junto a un río deja caer la
  bola al agua. Donde tenga que parar algo, una bala de paja (las piedras del hoyo 1 y el verde).
- **El agua pone pared contra lo que no conecta** (el lado de una rampa de salto, una orilla más alta, un
  tablón): con `abierto` en el agua no la pone. Sin eso, la pared del agua cae justo en el labio de la rampa.
- **Rebote rasante**: necesita una orilla plana a ras del agua; desde una rampa de bajada o un borde
  alto, la bola cae al agua demasiado inclinada (≈ 20°) y se hunde.
- **Corriente** (`cinta` con aspecto `corriente`): arrastra a 2,5 m/s y frena la bola rápida hacia esa
  velocidad (`arrastre` 4 m/s²). Una losa de `hielo` (con aspecto `losas`) al final de la corriente hace que lo
  que llega siempre caiga por la cascada (sobre piedra, una bola floja se paraba encima).
- **Lagos de varias casillas `hueco`**: desde el 22a no dibujan faldones entre dos huecos seguidos (antes se
  veía una cuadrícula de piscinas). El tronco y la hoja usan el esquema de mazmorras3 (ciclo de 8 s, suelo
  de `arena`, barandas).
- Un tablón muy estrecho (`pasarela` con `ancho` 0,12 = 24 cm) es un atajo de puntería: ±4° desde la salida.

**5e. Hoyos largos de Las Cascadas** (prompt 22b; 35–45 m con varios niveles)
- **Esquina a esquina**: la bola pierde mucha velocidad en una `curva` que gira 90° (a tope solo recorre ~10–12 m
  después), así que cada tramo largo mide como mucho 5–6 casillas desde el rincón y cada rincón lleva una bala de
  paja **alta** (`alto: 0.9`: sin ella, lo fuerte vuela por encima y se cae del recorrido). Con una bala baja las
  ventanas salen muy anchas: se aceptan como AVISO "demasiado ancha".
- **Para parar la bola, rampas y no caídas**: una `caida` al final de un tramo hace que la bola se pare en el
  borde, se salga volando o caiga a otra terraza según la fuerza (caos entre el 66 y el 90 %). Dos `rampa`
  seguidas que bajan hacia la paja dan siempre el mismo resultado. Un `medio-tubo` con `sube: 2` lanza la bola
  por encima de lo que haya después: no ponerle una `curva` justo detrás.
- **Ventana de fuerza con golpes encadenados** (J): un golpe fijo (ángulo y fuerza) que sigue a otro depende de
  dónde haya parado la bola. Si una ventana sale rara, jugar la ruta entera cambiando la fuerza de UN golpe y mirar
  dónde acaba cada uno; una variación de 0,2 m en la parada puede cambiar un rebote en una curva: probar otro
  ángulo (hoyo 5: 170° en vez de 180°) antes de retocar la geometría.
- **Cinta junto a una paja**: la bola sobre una cinta nunca reposa y se queda empujando contra la paja
  ("atascada" a los 30 s). La cinta solo cubre el tramo, no la cámara del rincón.
- **El borde abierto de la salida** (`abierto: ['S']` en la salida y `abierto: ['N']` en la casilla de abajo) hace
  de atajo "tirarse": la bola cae a la casilla de abajo. Hoyos 4 y 5 (ventana del 15–16 %).
- **Plataformas**: ciclo común de 10 s con 3 s de pausa en cada extremo da ventanas de momento del 30–38 %; el
  `desfase` de cada una se calcula con sus posiciones (`poseAt`) para que el tronco llegue al muelle del este
  cuando el ascensor está abajo. Las barandas de una plataforma cierran su lado: en el ascensor, solo la del
  norte (por el sur sale el atajo).
- **Catapulta**: el vector es fijo; se barre la `fuerza` (8,5–9 m/s con 50° llega a la cumbre T a 8 m) y la bola
  cae siempre en el mismo sitio.
- **Rampa de salto**: la `suave` con la misma fuerza solo acierta con un 1 % de ventana; la `media`, un 10–25 %.
  Una explanada de aterrizaje estrecha (una casilla) estrecha la ventana del atajo.
- **Tema `cueva`** (hoyo 5): oscuro, con recinto de roca y antorchas y las ayudas de visibilidad de las
  mazmorras; el arco y el túnel dejan ver dentro con `roofFade`. Una cámara de depuración fuera de los muros del
  recinto ve solo un muro negro: usar `golf.vista` desde dentro.

**5f. El Torneo** (prompt 23a)
- Tema `torneo` (castillo con más color: madera pintada, tiendas, banderines, estandartes) y pistas de tierra batida
  (`aspecto: 'tierra'`). Decoración nueva (`client/torneoModels.js`, un InstancedMesh por tipo): `tienda`, `puesto`,
  `escudo`, `lanza` (clavada), `banderin` (ondea con un shader) y `gradas` (con público). Las que se pintan con la
  paleta de estandartes (`PALETTE_TYPES`): tienda, puesto, escudo, lanza y estandarte; NO las gradas (la madera
  multiplicada por un azul queda negra).
- **Público** (`client/crowd.js`): 2 llamadas de dibujo, ~16 figuras por grada (máximo 4 gradas por hoyo); levantan
  los brazos 2 s en el evento `'embocada'` (`decor.cheer`). Sin toldo: desde arriba tapaba al público.
- **Presupuesto**: ≤ ~100.000 triángulos en alta; el hoyo 3 llegó a 124.000 con 4 gradas y las torres, y se bajó
  recortando la vegetación del tema (pinos 8, árboles 10, matorral 24, rocas 16, flores 50, hierba 120).
- **Una barrera central** sin obstáculo nuevo: un pasillo vacío de dos casillas entre dos carriles (los muros
  automáticos son la valla); se cambia de carril por una casilla de enlace con un rastrillo. Un salto sobre la
  barrera = una rampa de salto al sur de la salida (como el foso del hoyo 1).
- **Lanzas** (barra con aspecto `lanza`) en un carril de 2 m: el poste va pegado al muro (z = ±0,45 casillas) y el
  brazo (1,8 m) barre el carril entero; así solo bloquea un 30 % de la vuelta, dos veces por vuelta. Con el
  mismo sentido y `desfase` = −tiempo de viaje, en ola, dejan pasar 5 s de cada 10.
- **El hoyo cerca de una ruta con `objetivo: 'hoyo'`** vuelve trivial el golpe siguiente: la ruta pierde sentido de
  momento (J tiempo 100 %). Poner el hoyo lejos (8 m) y dar a los golpes de aproximación `objetivo` con una
  velocidad fija.
- **Catapulta con vector fijo**: se barre `fuerza` (16,7 m/s a 45°, `angulo` −126° con `rot: 180`) hasta que cae
  en una zona de **arena** (rebota poco: sobre madera la bola salta 0,8 m y se sale por encima de la paja).
- **Trampolín fijo**: 45° y 11 m/s llevan la bola 4 m más arriba y 6 m más allá (aterrizaje en la grada alta).

**5g. Lo aprendido en El Torneo 4–6 y al endurecer 1–3** (prompt 23b)
- **`objetivo` va en CASILLAS, no en metros** (`{ objetivo: { x: 9.2, z: -5.6 } }` = casilla 9,2 × 2 m); `'hoyo'` es el
  hoyo. Se tardó en verlo: un objetivo en metros apuntaba a otra punta del hoyo.
- **Un hoyo a más de ~40 m del origen pierde la mitad de su copa** en la física de Rapier (rayos dentro del agujero
  no tocaban nada: la prueba B lo detecta). Hoyos largos: centrarlos en el origen (torneo6 se desplaza 12 casillas
  con `SHIFT`, al final del archivo).
- **Ciclo común y momento ≥ 25 %**: el ariete solo admite `periodo` ≤ 8 s y la barra de bloqueo de un carro tapa el
  carril ~60 % del ciclo con periodo 5. Con periodo 8 se llega a ~28 %. Cada `momento` lleva su propio `periodo`, así
  que un hoyo puede mezclar ciclos de 8 y 10 s (torneo5: carro 8 s, tablado 10 s; torneo6: todo a 8 s).
- **Golpes encadenados con `objetivo` fijo**: para que una ventana de momento no dependa del azar de dónde para la bola,
  los golpes que la siguen llevan `velocidad` fija (`{ objetivo: 'hoyo', velocidad: 2.5 }`) o `angulo` fijo, y la ruta
  que choca con un obstáculo cerrado FALLA (si el golpe siguiente se adapta, el obstáculo no cuesta nada: torneo1).
- **`momento.desde/hasta` es solo el inicio del golpe**: si la ventana buena va de 3 a 5,5 s, la ruta tiene que
  golpear en el centro ({3,8–4,4}), no en el borde (la bola tarda en llegar y llega al borde del obstáculo).
- **Catapultas**: la bola nunca pasa de `MAX_BALL_SPEED` (20 m/s), así que `fuerza` > 20 no alcanza más; el alcance
  útil es ~36 m con +4 m de altura. La gran catapulta de torneo6 cae exactamente en el ala de arena (36,3 m); la
  arena frena (sobre madera la bola rebota 0,8 m y se sale por encima de la paja).
- **Atajos ≤ 2 golpes**: se mide con la comprobación K (`test:holes`, solo `torneo*`): fuerza (la ventana de fuerza
  más estrecha de la ruta), momento (el más estrecho) y puntería (± grados hasta que la ruta deja de embocar en
  par). El atajo tiene que ser más estrecho que el camino seguro en alguna, y no ahorrar más de 2 golpes. Una
  valla (paja `valla`) entre el aterrizaje y el hoyo, o un hoyo a ≥ 8 m, impiden que el atajo emboque de un putt.
- **Presupuesto de triángulos** (≤ ~100.000 en alta): un `plataforma` con `cadenas: 4` pesa 11.000 triángulos
  (usar 0 o 1), el estilo de pared `almena` en todas las piezas suma ~4.000 (mejor `piedra` y almenas solo donde
  se vean) y el recuento de la vista general cuenta la sombra dos veces.
- **Pasillo de brasas**: el foso de brasas entre dos calles sin paredes (como el trigo) da un castigo claro; un
  fuelle que sopla hacia ellas con `encendido: 7, apagado: 3` da una ventana de momento del 28–30 %.

**6. Revisión con capturas** (antes de dar un hoyo por bueno)
- Capturas con `golf.vista(posición, objetivo)` desde varios ángulos: general, salida, cada obstáculo,
  cada salto, los soportes y el agua. Mirarlas con ojo crítico: ¿se lee el camino? ¿hay costuras,
  huecos o soportes que se salen? ¿se repite mucho una textura? ¿se ven las franjas del césped
  desde lejos?
- Chrome sin ventana usa la tarjeta gráfica con `--headless=new` (sin ella iba a 1–3 FPS); los
  shaders que fallan salen como `[ERROR]` en la consola.
- Pasar todas las pruebas (`test:holes`, `test:rules`, `test:obstacles`, `test:game`…) y jugarlo de
  verdad una vez.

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

## Estilo visual

- Estilo **cartoon/low-poly** original, con colores vivos. Debe ir fluido en ordenadores
  del instituto.
- **Sin internet**: nada de CDNs, texturas ni fuentes externas. Las texturas se generan con
  canvas (`textures/`) o shaders.
- **Pocos draw calls**: geometrías fusionadas por tag y un InstancedMesh por tipo de vegetación
  y de nube (~36 draw calls en total, contando la sombra).
- Render (prompt 5c): tone mapping ACESFilmic, salida sRGB, sombras `PCFShadowMap` con radio
  (en Three r186 `PCFSoftShadowMap` ya no existe: PCFShadowMap ya es suave). HemisphereLight +
  sol con sombra cuya caja se ajusta a los límites del hoyo. Niebla del color del horizonte.
- Mundo: cúpula de cielo con degradado y sol (sin tone mapping, para que el horizonte coincida
  con la niebla), nubes low-poly que giran despacio, isla (terreno con colores por altura y
  pendiente), agua con shader (profundidad, espuma y reflejo del cielo) y vegetación determinista
  fuera del recorrido.
- Recorrido: césped con franjas de cortacésped (UV del mundo, continuo entre piezas), baranda
  de madera con remate redondeado bicolor, borde fino de tierra y, debajo, soportes de roca (acantilados con estratos y cornisa de hierba)
  o de madera (pilares, vigas, cruces y escaleras), aro
  blanco en el hoyo, bandera a rayas con banderín que ondea, alfombrilla y marcadores de salida.
- **Temas** (`client/themes/`): cada hoyo dice su `tema`; el tema da todos los colores, la luz,
  la niebla, el agua, el terreno y la decoración (tipos y cantidades). Para crear otro tema,
  copiar `pradera.js`, cambiar valores y registrarlo en `themes/index.js` (`npm run check:themes`).
  - Hay siete: `pradera`, **`torneo`** (prompt 23a: el campo de un torneo medieval al atardecer, delante de un
    castillo; copia de `castillo` con madera pintada de rojo, estandartes de 4 colores, tarjeta roja con un
    escudo y poca vegetación), **`cueva`** (prompt 22b: el pasadizo tras la cascada del hoyo 5; copia de `cascadas`
    con cielo y niebla oscuros verdosos —niebla a 12–58 m—, roca gris oscura, recinto de roca con antorchas y
    las ayudas de `visibility` de las mazmorras), **`cascadas`** (prompt 22a: bosque fresco con agua turquesa, bruma, muchos pinos
    y rocas; tarjeta turquesa con una gota; ver 5d en la Guía), **`valle`** (prompt 18a: la pradera con ambiente rural; ver 5c en la Guía), **`castillo`** (exterior al atardecer: piedra gris cálida,
    madera oscura, estandartes rojos y azules, cielo de tarde —cenit azul violeta, horizonte
    melocotón—, sol bajo y anaranjado y foso de agua verdosa; decoración con torres, estandartes,
    barriles y cajas) y **`mazmorras`** (interior SIN TECHO: cielo, niebla y "sol" casi negros y
    cálidos, niebla cerca (10–46 m), luz anaranjada desde arriba, piedra húmeda con musgo, agua
    oscura, sin árboles ni nubes ni mar, y un **recinto** de muros altos con antorchas).
  - Claves nuevas del prompt 15 (las tienen los tres): `card` (color e icono de la tarjeta de la
    sala; `ui/courseThemes.js` lo lee de aquí, salvo `mezcla`), `stone` (`light`, `dark`, `mortar`,
    `moss`: losas, adoquines y sillería), `carpet` (`base`, `pattern`), `course.planks`/`planksGrain`
    (suelos de tablones), `course.rope`/`chain` (puentes), `clouds.amount` (fracción de las nubes:
    1 / 0,6 / 0), `enclosure` (null, o `{ height, margin, torchEvery }`), las decoraciones `tower`,
    `banner`, `barrel` y `crate` (`castleModels.js`; `count: 0` no necesita colores) y los tags de
    obstáculo `hierro`, `cadena`, `sillar`, `maderaOscura` y `hoja`.
  - Clave del prompt 17a, `visibility` (ayudas para ver en la oscuridad; en pradera y castillo,
    "apagadas": se ven igual que antes): `ballGlow` (brillo propio de la bola, de su color: emisivo),
    `ballHalo` (halo suave de su color, un punto aditivo de 0,75 m en `ballsView.js`), `ringOpacity`
    (anillo de "lista"), `arrowGlow` (rastro de fondo más fuerte y chevrones más claros en `aimArrow.js`),
    `edges` (color de los bordes peligrosos, tag `borde`; null = no se dibujan), `torchPools` (charcos de
    luz aditivos de 2,4 m de radio bajo las antorchas de la decoración, un InstancedMesh en
    `holeDecor.js`) y `obstacleGlow` (emisivo en el metal de los obstáculos: hierro, cadenas, hojas…).
    Mazmorras: 0,35 / 0,55 / 1 / 0,6 / ámbar / 1 / 0,15, y el hierro, las cadenas y las hojas más claros.
  - **Recinto** (`enclosure.js`, solo con `theme.enclosure`): un rectángulo de muros de sillería
    (bloques de 50 cm) `margin` m más allá de los límites del hoyo, `height` m por encima de lo más
    alto, con contrafuertes y una antorcha cada `torchEvery` m. Antorchas sin luz de verdad (para no
    bajar los FPS): llama emisiva que parpadea (InstancedMesh) y halo con puntos aditivos. Sin
    física y la cámara no lo choca. Con recinto no se dibuja el mar.
- **Suelos y paredes del castillo** (prompt 15): texturas `sillar.js` (bloques de 25 cm con juntas
  de mortero, cincel y musgo: paredes de piedra, albardilla, zócalo, murallas, arco y túnel, con
  `boxUV` de 1 m), `cobble.js` (adoquines irregulares de ~20 cm con cúpula suave en el relieve: con
  escalones en la altura salían "botones"), `carpet.js` (rombos dorados y flores en los cruces) y
  `floorPlankMaps` de `wood.js` (tablones de suelo con `theme.course.planks`). Las losas (`stone.js`)
  toman los colores de `theme.stone`.
- **Calidad** (`settings.QUALITY` y panel F1, se guarda en el navegador):

  | Calidad | Sombra | pixelRatio máx. | Antialias | Vegetación | Nubes | Texturas |
  |---|---|---|---|---|---|---|
  | baja | 1024 | 1 | no | 35 % | 4 | 256 px |
  | media (por defecto) | 2048 | 1,5 | sí | 70 % | 9 | 512 px |
  | alta | 4096 | 2 | sí | 100 % | 14 | 1024 px |

  Todo cambia en vivo salvo el antialias (hay que recargar). Las texturas se redibujan en el mismo
  objeto Texture, así que los materiales ni se enteran.
- **Texturas con relieve** (prompt 14, `client/textures/`): cada superficie dibuja DOS canvas, el de
  color y el de ALTURA (gris), y el mapa de normales sale de la altura con Sobel
  (`normalFromHeight`), así color y relieve coinciden y la luz resalta briznas, juntas, clavos o
  grietas. Los dibujos se piensan en 256 × 256 y se escalan al tamaño de la calidad; son repetibles
  (`wrap`: lo que sale por un borde entra por el otro). Se generan UNA vez y se guardan en una caché
  (`surfaceMaps(clave, semilla, dibujar, { strength })`) compartida entre materiales y entre hoyos, y
  solo las que el hoyo usa (`courseView.js` crea cada aspecto la primera vez que un tag lo pide). Los
  materiales llevan `normalMap` y `normalScale` (`SPECIAL_LOOKS` en `courseView.js`).
  - Césped (2 × 2 m): franjas, manchas de tono, briznas, tréboles, parches secos y 2 margaritas;
    las franjas del cortacésped se refuerzan para que se lean desde lejos. Arena: ondulaciones de
    viento, zonas húmedas y granos. Hielo: grietas con sombra azul, escarcha y destellos. Nieve: casi
    plana, con sombras azuladas en el color (el relieve fuerte la dejaba "sucia") y motas. Goma: tacos
    en relieve. Piedra: losas desiguales con juntas hundidas y bisel. Madera (1 × 1 m): tablones con
    vetas, nudos y clavos (paredes y soportes de madera). Los colores de las superficies especiales
    están fijos en cada archivo, no en el tema.
  - **Roca en triplanar** (`rockMaterial.js`): `soporte-roca` no tiene UV (solo un color por
    triángulo). Se proyecta la textura desde los 3 ejes con la posición del mundo (`onBeforeCompile` de
    `MeshStandardMaterial`; relieve mezclado con "whiteout") y multiplica los colores de los estratos.
    Se ve igual en suelos y paredes, sin estirarse.
  - **Trampa que costó encontrar**: un degradado de canvas que acaba en `rgba(0,0,0,0)` (negro
    transparente) se oscurece por el camino y deja halos grises; `softBlob` acaba en el mismo color
    con opacidad 0 (`fade`).
- **Agua** (prompt 14, `waterShading.js`, `poolWater.js`, `water.js`, `shoreMap.js`): los dos shaders
  (piscinas opacas y océano transparente junto a la costa) comparten olas con normales animadas (un
  mapa repetible leído a tres escalas), reflejo del cielo (el mismo degradado y halo de sol que la
  cúpula) con fresnel, brillo del sol y espuma. `shoreMap.js` calcula UNA vez por hoyo, en la CPU y
  dibujando los triángulos reales, una textura de 8 bits: en las piscinas la distancia a lo que sobresale
  del agua (suelo, paredes, pilares; la roca y la base que hay DEBAJO no cuentan: sin ese filtro toda
  la piscina salía blanca de espuma) y en el océano la profundidad real del terreno bajo el nivel del
  mar. Con ella, el agua es más clara junto a las orillas y más oscura al centro, y hace espuma en
  costas, paredes y pilares de la pasarela.
- **Rendimiento (medido)**: Chrome sin ventana con tarjeta gráfica (`--headless=new`), 1920×1080 y sin límite de FPS, comparando con el código anterior al prompt 14. Los FPS salen **iguales dentro del ruido del equipo** (calidad media: hoyo 1 general ~57 antes / 51–64 ahora; laboratorio, con todas las superficies, ~37 antes / ~40 ahora; baja y alta, parecido). Dibujar las texturas de un hoyo cuesta solo la primera vez (después salen de la caché): unos 0,2 s en baja, 0,35–0,45 s en media y ~0,7 s en alta para las 9 superficies (la mayor parte, el mapa de normales de cada una; 20–60 ms por superficie a 512 px). Mazmorras (medido en el 16a, mismas condiciones, 2 pasadas): igual o algo mejor que el tema normal en la misma vista (hole03: baja 98–110 / media 84–89 / alta 63 FPS, frente a 88–90 / 90 / 54–56 con pradera; laboratorio del castillo: 96–108 / 60–64 / 59–61 frente a 100–106 / 57 / 53 con castillo), porque dibuja menos triángulos (sin árboles, nubes ni mar); el recinto y las antorchas añaden ~4 llamadas de dibujo. Los hoyos de Las Mazmorras (17a, vista general, 2 pasadas): baja 136–183 / media 82–87 / alta 45–55 FPS (la referencia del 16a, hole03 con mazmorras, dio en las mismas pasadas 153–176 / 93–108 / 52–53); el hoyo 2 llega a 128 llamadas de dibujo (cinco péndulos) y el 3 a ~105.000 triángulos (eslabones de las cadenas). Hoyos 4–6 (17b, vista general, 2 pasadas): baja 158–162 / media 120–126 / alta 62–68 FPS. Valle de los Molinos (18a, vista general, 2 pasadas): baja 156–169 / media 112–122 / alta 52–57 FPS (64–103 llamadas de dibujo; el hoyo 3, con el molino grande y la noria, la más alta). Hoyos 4–6 del Valle (18b, mismas condiciones, 2 pasadas): baja 114–150 / media 100–106 / alta 41–54 FPS (85–110 llamadas de dibujo; hasta ~183.000 triángulos en alta con los trigales). Las Cascadas (22a, vista general, 2 pasadas): baja 74–97 / media 78–86 / alta 45–49 FPS (65–91 llamadas de dibujo, hasta ~108.000 triángulos); ese día el PC iba más lento: valle1/valle2 dieron en la misma sesión 74–89 (baja) y 85 (media), así que rinde igual que el Valle. Hoyos 4–6 (22b, vista general, 1 pasada): baja 94–97 / media 89–96 / alta 37–54 FPS (60–88 llamadas de dibujo, hasta ~137.000 triángulos en alta en el hoyo 6). Aviso para futuras mediciones: en este PC el proceso gráfico de Chrome da parones intermitentes de ~20 s (también con el código antiguo: una carga de 19 s y otra de 108 s), así que hay que repetir cada medida varias veces y quedarse con la mediana.
- Sin modelos 3D externos: todo con geometrías de Three.js.
- Estela del color del jugador detrás de la bola, partículas y temblor de cámara (prompt 21; ver "Sonido y
  efectos").

## Comandos

- `npm install`: instalar dependencias.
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

### Jugar desde otro dispositivo de la misma Wi-Fi
1. En mi ordenador: `npm run partida` (o `npm run dev` para desarrollar).
2. El servidor muestra un recuadro con las direcciones: usar la del **Wi-Fi**, por ejemplo
   `http://192.168.1.134:3000` (en desarrollo, la misma IP con `:5173`). Las marcadas como
   virtuales no sirven.
3. La primera vez, Windows pregunta si Node puede usar la red: permitir en **redes privadas**.
   Si no lo preguntó o se denegó, en "Firewall de Windows → Permitir una aplicación" activar
   Node.js para redes privadas. La red Wi-Fi tiene que estar marcada como **privada**.
4. Los amigos escriben esa dirección en su navegador. Las redes de algunos institutos aíslan a
   los dispositivos entre sí: entonces no se ven y hace falta otra red (p. ej. un móvil
   compartiendo datos).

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
Torneo, hoyos 4 a 6 y endurecer los hoyos 1 a 3.

(En el prompt 7 se cambió el orden: los obstáculos van antes que la sala, los nombres y el
marcador. En el prompt 9 se juntaron la entrada y la sala.)

## Estado actual

- Prompt actual: "23b" del usuario (El Torneo, hoyos 4 a 6 y hoyos 1 a 3 endurecidos) terminado. El Torneo está
  completo (6 hoyos, par 27). Siguiente: lo que decidas.
- Hecho:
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
- Notas:
  - **Las Cascadas** (prompt 22a; tema `cascadas`; "J" = ventana de fuerza de cada golpe del camino seguro;
    el par es el de la ruta o menos):
    - `cascadas1` "Las piedras del río" (par 4, ~27 m):
      - la salida en una orilla medio metro más alta, un río ancho de piezas `agua` y dos piedras de 2
        casillas (losas con soportes de roca), cada una con paja en la punta; el verde al nordeste;
      - ruta (3 saltos y putt): 270° 7 m/s a la piedra A (rampa media; F 59–79 %), 0° 8,5 m/s a la
        piedra B (F 66–100 %), 90° 8,5 m/s al verde (F 68–100 %) y putt; J 20 / 35 / 32,5 %;
      - atajo: desde la salida, 0° 9,5 m/s por la rampa de bajada a la orilla baja y rebotando en el río
        hasta el verde (F 89–100 %, el 12 %; ±5° de puntería) y putt: 2.
    - `cascadas2` "La corriente" (par 4):
      - la salida en la orilla norte (n2); al sur, una corriente de 4 casillas que arrastra al este hasta
        una cascada pequeña (caída de 1 m, losa de hielo) sobre una poza; al otro lado, el verde (n0), en
        columna;
      - ruta: 180° 6 m/s cruzando la corriente y bajando las dos rampas (flojo, 20–30 %, la corriente lo
        lleva al agua), 90° 7 m/s por la orilla baja al verde y putt: 3; J 20 / 40 %;
      - atajo: 102° 9,4 m/s, dejarse llevar por la corriente con fuerza: salta la poza desde la cascada y
        cae en el verde (F 88–100 %, el 13 %; 100–108°) y putt: 2.
    - `cascadas3` "El lago de los nenúfares" (par 5):
      - un lago de 3 × 3 casillas `hueco` con agua (y dos más al este); el tronco va y viene de sur a
        norte junto a la salida y la hoja de oeste a este (ciclo común de 8 s);
      - camino seguro, rodeándolo: 270° 6 m/s a la paja de la esquina sur, 0° 8 m/s rampa arriba y por los
        tablones de 1 m de la orilla alta, 90° 6 m/s por la orilla norte y la caída al verde, y putt: 4;
        J 85 / 45 / 97,5 %;
      - camino de los troncos (`rutaAlternativa`): al tronco 3,25 m/s (momento 0–0,5 de 8), a la hoja
        5 m/s (momento 4–4,5), a la orilla este 5 m/s (momento 0–0,5) y putt: 4; J 85 / 37,5 / 72,5 %;
        tiempo 98 / 38 / 40 %;
      - atajo: 90° 6 m/s por un tablón de 24 cm (86–94°) hasta el trampolín (fijo, 45°, 9 m/s), que la
        deja en el verde, y putt: 2.
    - Prompt 22b, `cascadas3` rehecho (antes se emboca en 4 con par 5): el verde pasa de la plaza a un
      rincón al nordeste (rampa, curva y verde en alto, n2) y la plaza gana paja al este. Ahora: ruta segura
      270° 6 m/s, 0° 8 m/s, 90° 6 m/s, 0° 7 m/s y putt = 5 (J 85 / 45 / 55 / 55 %), ruta de los troncos 5
      (J 85 / 37,5 / 60 / 50 %; tiempo 98 / 35 / 40 %) y atajo del trampolín en 3.
    - `cascadas4` "La cascada" (par 4, tema `cascadas`, ~40 m, 7 niveles = 3,5 m):
      - tres terrazas en zigzag: T1 hacia el oeste (salida en n14, medio tubo, rampa y caída al rincón L1 de
        paja), T2 hacia el este (curva, medio tubo y tres rampas hasta la plataforma n6) y T3 hacia el oeste
        (curva, rampa, medio tubo y tres casillas hasta el verde, n4); cascada grande al oeste;
      - ruta (4 golpes): 270° 8 m/s al rincón L1 (F 43–99 %, J 47,5 %), 180° 8 m/s a la plataforma (F 38–100 %,
        J 65 %), 180° 10 m/s por T3 (J 65 %) y putt de ~2,4 m/s;
      - atajo (3 golpes): 180° 3 m/s, el borde sur de la salida cae 4 m a la plataforma (F 16–30 %, el 15 %),
        180° 7 m/s por T3 y putt;
      - 2 AVISOS conocidos: ventanas "demasiado anchas" (57 y 63 %) por la paja alta de los rincones.
    - `cascadas5` "La cueva tras la cascada" (par 5, tema `cueva`, ~45 m, 6 niveles):
      - fila 1: salida n8, dos rampas, arco (la boca) y túnel con corriente a favor hasta la cámara PA (n6);
        fila 2: curva, túnel y rampas hasta PB (n3, paja); fila 3: curva, arco, rampa y túnel hasta PC (n2);
        fila 4: curva y tres casillas hasta el hoyo;
      - ruta (5 golpes): 90° 3,5 m/s a PA (F 16–61 %, J 17,5–62,5 %), 170° 8 m/s a PB (F 55–100 %, J 47,5 %),
        180° 10 m/s a PC (F 75–100 %, J 17,5 %), 180° 8 m/s (J 82,5 %) y putt;
      - atajo (4 golpes): 180° 2,5 m/s por el borde abierto de la salida, que cae 2,5 m (F 20–35 %, el 16 %,
        más estrecha que el golpe más estrecho del camino seguro), 180° 10 m/s, 180° 8 m/s y putt;
      - 2 AVISOS conocidos: ventanas "demasiado anchas" en los dos primeros saltos (46 %).
    - `cascadas6` "El gran salto" (par 5, tema `cascadas`, ~45 m, 8 niveles = 4 m; ciclo común de 10 s):
      - canal con un tronco (`plataforma` con aspecto `tronco`) que cruza entre dos orillas, ascensor de troncos
        que sube 4 m, cumbre con la catapulta (boca al oeste, 8,75 m/s, 50°), que cruza el barranco y deja la
        bola en T, cascada gigante de cuatro medios tubos (`sube: 2`) hasta el verde del pie (paja al sur y al
        este); el hoyo está 8 m al oeste;
      - ruta (5 golpes): 90° 3 m/s al tronco (momento 0,3–2,5 de 10; J 17,5–40 %; tiempo 38 %), 90° 5 m/s del
        tronco al ascensor (momento 5,3–7,5; J 42,5–60 %; tiempo 35 %), 90° 7 m/s a la catapulta (momento
        0,3–2,7; J 47,5–100 %; tiempo 33 %), 180° 5 m/s por la cascada (J 15–80 %) y putt;
      - atajo (4 golpes): los dos primeros iguales; 180° 7,5 m/s desde lo alto del ascensor por la rampa de
        salto (`media`): vuela por encima del barranco y aterriza en la explanada del pie (F 70–80 %, el 12,5 %;
        el 97–100 % también aterriza), y putt;
      - no lleva corriente (se probó una cinta junto a la catapulta y estrechaba las ventanas al 7,5 %).
    - Lecciones: ver 5d y 5e en la Guía.
  - **El Torneo** (prompt 23a; tema `torneo`; ciclo común de 10 s; "J" = ventana de fuerza de cada golpe del camino
    seguro; "tiempo" = ventana de momento; 0 avisos):
    - `torneo1` "La entrada al torneo" (par 4, ~40 m, 3 niveles):
      - camino de banderines de tierra (n4) con rampa a la plaza PA (n3); rampa al campo (n2), curva al oeste,
        rastrillo (abierto 5,35 s de cada 10), puente de madera con baranda baja sobre el foso y el hoyo a 8 m;
      - ruta (4 golpes): 90° 7 m/s a PA (F 48–100 %, J 55 %), 180° 9 m/s por el rastrillo y el puente (momento 0–5; J 30 %), aproximación de
        4,5 m/s y putt;
      - atajo (3 golpes): 180° 6,5 m/s por la rampa de salto de la salida, sobre el foso, al campo (F 55–65 %, el
        11 %; corto, "¡Al agua!"; largo, al terreno), aproximación y putt;
      - el rastrillo cuesta tiempo pero no golpes (J tiempo 100 %): la ruta sigue en par aunque llegue cerrado.
    - `torneo2` "El campo de justas" (par 4, ~38 m, 2 niveles):
      - carril norte (n3, 9 casillas) con tres lanzas en ola, pasillo vacío de dos casillas (la barrera), rampa de
        enlace y rastrillo en el extremo este y carril sur (n2) con dos arietes (periodo 5 s) hasta el hoyo;
      - ruta (4 golpes): 90° 8 m/s por las lanzas (momento 3,2–5,2; J 77,5–100 %; tiempo 28 %), 180° 8 m/s por el
        rastrillo y la curva (J 60–97,5 %; tiempo 55 %), 270° 7 m/s y putt;
      - atajo (2 golpes): 180° 6 m/s por la rampa de salto: salta la barrera y cae junto al hoyo (F 59–81 %, el
        23 %) y putt.
    - `torneo3` "Las gradas" (par 5, ~40 m, 8 niveles = 4 m):
      - tablado 1 (sube 2 m), grada baja, trampolín fijo (45°, 11 m/s) a la grada alta, tablado 2 sobre el vacío
        hasta el palco real (n8; ala oeste de arena) con el hoyo a 8 m; público en cuatro gradas;
      - ruta (5 golpes): 90° 6,5 m/s al tablado 1 (J 40–100 %; tiempo 35 %), 90° 8 m/s al trampolín (J
        40–100 %; tiempo 60 %), 0° 4 m/s al tablado 2 (J 5–100 %), 0° 6 m/s al palco (J 50–100 %) y putt;
      - atajo (2 golpes): 180° 3 m/s a la boca de la catapulta (al sur de la salida; 50°, 16,7 m/s, −126°), que
        cae en la arena del palco a 2 m del hoyo, y putt (es el atajo más fuerte del juego: de par 5 a 2).
    - FPS (23a, vista general, 1 pasada): baja 159–160 / media 105–111 / alta 47–60; triángulos en alta 63.000, 75.000 y
      93.500; 91–153 llamadas de dibujo (el hoyo 2, con 3 lanzas, 2 arietes y 2 gradas, las más altas).
  - **El Torneo, prompt 23b** (hoyos 4–6 nuevos y 1–3 endurecidos; "J" = ventana de fuerza de un golpe del camino
    seguro; "tiempo" = ventana de momento; 0 avisos; comprobación K = atajo más estrecho y ≤ 2 golpes ahorrados):
    - cambios de `torneo1`–`3`:
      - `torneo1`: el rastrillo está cerrado 5,55 s de 10 (abierto 3,3 s) y los golpes siguientes llevan fuerza fija: con
        el rastrillo cerrado la ruta no emboca en par (antes pasaba igual); el hoyo se aleja a 8 m;
      - `torneo2`: la calle norte pasa a 10 casillas (PA en x = 9), el rastrillo abre 4,2 s de 10 (desfase −1,5),
        valla de aterrizaje en el atajo y arietes de amplitud 55;
      - `torneo3`: tablados con pausa 2,7 s (ciclo de 10 s con 2,3 s de movimiento), el hoyo del palco a 8 m del aterrizaje
        (z = −10), la catapulta del atajo al final de un pasillo de 3 casillas con boca de 0,5 m (±2°), ala de arena
        con una barandilla de vallas que obliga a rodear (antes el atajo dejaba el hoyo en 2; ahora en 3);
    - `torneo1`: J 52,5 / 17,5 / 27,5 / 20 %; tiempo 35 %; atajo (rampa sobre el foso, F 12,5 %) en 3.
    - `torneo2`: J 17,5 / 35 / 57,5 / 22,5 %; tiempo 33 y 45 %; atajo en 2 (F 15 %).
    - `torneo3`: J 22,5 / 47,5 / 15 / 15 / 17,5 %; tiempo 33 / 35 / 38 / 43 %; atajo en 3 (puntería ±2° frente a ±4°).
    - `torneo4` "La herrería" (par 4, ~38 m, 2 niveles: n4 y n3):
      - calle norte con mesa de forja (cinta `mesa`) y martillo (periodo 10), foso de brasas sin paredes en medio y calle
        sur con un fuelle (7 s encendido, 3 apagado) que sopla hacia las brasas; la rampa del final frena la bola;
      - ruta (3 golpes): 90° 8 m/s (momento 1,5–3 de 10; J 17,5 %; tiempo 43 %), 180° 8 m/s por el fuelle (momento 3,8–4,4;
        J 57,5 %; tiempo 28 %) y putt; atajo (2 golpes): 180° 5 m/s por un tablón de 0,5 m (F 28–55 %; ±2°).
    - `torneo5` "El mercado" (par 5, ~40 m, 2 niveles):
      - calle A con un carro (ariete `carro`, periodo 8), puesto de arena y bajada a las calles B y C; la B cruza un canal en
        un carro de transbordo (plataforma `carro`, 10 s) y la C, por tablones de 1 m; la plaza y el hoyo a 8 m;
      - ruta (5): 90° 9 m/s (momento 0,8–1,6 de 8; J 27,5 %; tiempo 28 %), 180° 3 m/s a la arena (J 37,5 %), 270° 6 m/s al
        carro (momento 0,3–1,3 de 10; J 20 %; tiempo 40 %), 270° 5 m/s (tiempo 55 %) y putt;
      - ruta alternativa (4): por los tablones sin esperar a nadie; atajo (3): 50° 4 m/s por la puerta de feriante A (±4°), que
        sale por la B junto a la plaza, `objetivo: 'hoyo'` a 4 m/s y putt.
    - `torneo6` "La gran final" (par 5, ~48 m, 4 m de desnivel, el más largo; ciclo común de 8 s):
      - puente levadizo (abajo 3,6 s), ariete en el patio (desfase 3), torre de asedio (plataforma, sube 4 m), adarve de
        almenas con dos hachas en ola, catapulta que cruza la brecha (8 m/s) al ala de arena del palco, rastrillo y hoyo;
      - ruta (5, TODOS los golpes con momento): 90° 6,5 m/s (momento 0,2–1,2; J 17,5 %; tiempo 28 %), 90° 3 m/s a la torre
        (J 27,5 %; 30 %), 90° 9 m/s por el adarve (J 27,5 %; 33 %), 90° 5 m/s por el rastrillo (53 %) y putt;
      - atajo (3): la gran catapulta (20 m/s, 45°, −102,5°) al sur de la salida, tras un rastrillo que abre 1,6 s de 8 (23 %),
        cruza todo el campo y cae en el ala de arena a 36,3 m; gradas llenas, castillo al fondo y público que celebra;
      - el hoyo se dibuja con `SHIFT` = −12 casillas (ver 5g).
    - FPS (23b, vista general, 1 pasada): baja 154–163 / media 58–120 / alta 46–58; triángulos en alta ~47.000 (torneo4),
      ~70.000 (torneo5) y ~95.600 (torneo6, tras quitar las cadenas de la torre, las almenas del patio y 3 torres de decoración).
  - **Ventanas tras el 20c** (uniones de pared limpias; `test:holes -- --ventanas` antes y después; 0
    fallos y 0 avisos, ningún hoyo ni ruta cambiados; las notas de cada hoyo de abajo son las de antes
    del 20c). Sin cambios: hole01, fortaleza6, mazmorras2, mazmorras4, valle1 y valle6. Cambian
    ("J" = ventana de fuerza de un golpe del camino seguro, "F" = de un salto, "tiempo" = de momento):
    - hole02, J golpe 3: 25 → 22,5 %;
    - hole03, J golpes 1/2/3: 30/22,5/22,5 → 32,5/40/35 %; F de la pasarela: 10 → 11 %;
    - fortaleza1: F del puente 34 → 33 %; J golpe 3: 40 → 45 %; tiempo: 60 → 58 %;
    - fortaleza2: F de la brecha 17 → 18 %; J golpe 3: 65 → 67,5 %;
    - fortaleza3: F de la brecha 23 → 16 % (77–92 %); J golpe 2: 32,5 → 25 %; tiempo del golpe 4:
      50 → 53 %;
    - fortaleza4: J golpes 1–4: 27,5/42,5/27,5/25 → 35/45/37,5/27,5 %; tiempo del golpe 5: 33 → 30 %;
    - fortaleza5, J golpe 3: 47,5 → 45 %;
    - mazmorras1: J golpe 1: 32,5 → 25 %; golpe 2: 40 → 77,5 %;
    - mazmorras3, J golpe 4: 32,5 → 40 %;
    - mazmorras5, J golpe 1: 30 → 50 %; la ruta emboca en 5 (antes, en 4);
    - mazmorras6: F de la caída 29 → 37 %; J golpe 3: 37,5 → 20 %;
    - valle2, J golpe 2: 35 → 40 %;
    - valle3: J golpes 1–4: 35/20/35/52,5 → 37,5/17,5/55/50 %; noria, golpe 4: 52,5 → 57,5 %;
    - valle4, J golpe 1: 45 → 52,5 %;
    - valle5, tiempo del golpe 2: 48 → 43 %.

    Las más justas: valle3 golpe 2 (17,5 %), fortaleza3 brecha (16 %) y, en tiempo, fortaleza4 golpe 5
    (30 %). Los atajos no cambian.
  - **La Fortaleza** (prompts 16a y 16b; rutas y ventanas medidas con `test:holes`; los momentos, con
    el tiempo del hoyo; "J" = ventana de cada golpe del camino seguro):
    - `fortaleza1` "El foso" (par 4, el más asequible): salida en una colina → camino de adoquines a
      lo largo del foso → puente levadizo (bajado 5 s de cada 10) → puerta (túnel) → patio de armas.
      Ruta: 0° 25 % (al camino; 16b: recentrado desde el 32 %, J 17,5–32,5 %), 75 % hacia el puente, 62 % al norte con el puente bajado (momento
      0,5–2,5 s de 10; ventana 49–79 %) y putt. Atajo: desde la salida, recto, rampa de salto sobre el
      foso hasta la brecha de la muralla (76–100 %; corto, al agua) y putt: 2.
    - `fortaleza2` "Las almenas" (par 4): "U" por el adarve a 2 m, con tramos sin barandilla. Ruta:
      90 % al norte (la esquina la lleva al adarve norte), salto de la brecha de 4 m hasta la arena junto
      a la torre NE (84–100 %; corto, a la brecha; largo, rebota en la torre), 45 % por las tres rampas
      al verde y putt. Atajo: 50 % hasta la mitad del adarve oeste y, apuntando al puente de 1 m, caída
      al puente y caída al verde (38–47 %; más fuerte, por encima del borde del verde sin barandilla) y
      putt: 3.
    - `fortaleza3` "El patio de armas" (par 5): rastrillo de la puerta (ciclo 5 s,
      abierto de 0 a 2,5 s), patio con dos arietes (ciclo 2,5 s), escalera al adarve, segundo rastrillo,
      brecha y rampa a la torre (2 m; sin almenas al este: pasarse = caerse). Ruta: 40 % al patio con el
      rastrillo abierto, 45 % al pie de la escalera pasando el ariete (momento 2,1–2,3 s de 2,5), 80 %
      escalera arriba, 80 % salto de la brecha y rampa a la torre con el rastrillo abierto (74–86 %) y
      putt. Atajo: 46 % al este, a la boca de la catapulta pasando su ariete (momento 0,6–0,8 s; 43–47 %:
      la ventana más estrecha), que la deja en la esquina NE de la torre, y putt hacia la SO: 3.
      16b (no cumplía la regla: golpes 1 y 2 con un 12,5 %): rellano de alfombra al entrar al patio
      (fila −4), pie de la escalera de 2 casillas, la torre de 2 casillas de aterrizaje y la ruta
      nueva: 3,5 m/s al patio (momento 0–1,5 s de 5), 5 m/s al pie de la escalera, 8 m/s escalera
      arriba, 8 m/s el salto de la brecha (momento 0–1,2 s de 5) y putt. J: 22,5 / 32,5 / 30 / 25 %;
      F: brecha 78–100 %, catapulta 41–49 % (atajo: 4,5 m/s a la fila −5 y 4,6 m/s a la catapulta con
      el momento 0,6–0,8 s de 2,5).
    - `fortaleza4` "La torre del homenaje" (par 5, 16b): espiral por fuera de una torre escalonada
      (lado sur con dos rampas, curva peraltada SE, lado este por una pasarela de madera de 1 m sin
      barandilla, curva peraltada NE, lado norte, curva peraltada NO, dos rampas de bajada al rellano)
      y un ascensor (`plataforma` de n3 a n7, ciclo 10 s: abajo de 0 a 2 s, arriba de 5 a 7 s; su
      pozo es una pieza `hueco`) que sube a la cima con el hoyo. Ruta: 90° 8,5 m/s (J 27,5 %), al
      (4, −4) 7,5 m/s (J 42,5 %), al (0, −4,4) 7 m/s (por fuera de la curva NO; J 27,5 %), al ascensor
      4 m/s (momento 0–0,6 s de 10; J 25 %) y putt arriba (momento 5,2–6,6 s). Atajo: 5 m/s al
      (2, 0), por la pasarela de 0,8 m al trampolín (fijo al norte, 65°, 11 m/s; ±5° de puntería), que
      la deja en la cima (a veces emboca directa): 3. Salto: el trampolín (las caídas llanas paraban
      la bola antes del borde).
    - `fortaleza5` "Las caballerizas" (par 4, 16b, de precisión): establos de tablones en "U" alrededor
      de las cuadras (fosos de tierra: caer = fuera). Ariete nada más salir (ciclo 4 s; el tronco solo
      barre el centro), esquinas SE y NE con balas de paja que paran la bola en seco, trampilla (ciclo
      5 s, cerrada de 0 a 2,8 s), pasillo norte con paja contra la pared, curva NO normal y rampa abajo
      al cuarto de los arreos (alfombra). Ruta: al (2,5; 0,3) 5,5 m/s (momento 0–0,8 s de 4; J 25 %),
      0° 8 m/s por la trampilla (momento 0–1,5 s de 5; J 50 %), al (0, −3,7) 7,5 m/s (J 47,5 %) y putt.
      Atajo: recto desde la salida (±2°) por el pajar (rampa y 4 m de tablón de 0,6 m), que cae a la
      curva NO y la manda rampa abajo a los arreos (61–100 %) y putt: 2.
    - `fortaleza6` "El asalto final" (par 5, 16b, el más difícil): campamento → puente de cadenas sobre
      el foso → rastrillo (ciclo 6 s, abierto de 0 a 3 s) → patio → dos rampas al adarve (paja contra
      la muralla) → adarve con dos hachas (ciclo 3 s) y paja al fondo → caída de 1 m al patio de la
      torre (el verde). Ruta: 0° 6,5 m/s (momento 0–1 s de 6; J 57,5 %), 8 m/s rampas arriba (J 45 %),
      90° 7 m/s entre las hachas (momento 1,6–2 s de 3; J 57,5 %), 4,25 m/s la caída (F 24–63 %, J
      47,5 %; más fuerte, por encima de la muralla del fondo) y putt. Las ventanas de fuerza son anchas:
      la dificultad está en los momentos. Atajo: 2,25 m/s al borde del campamento y 90° por una pasarela
      de asedio de 0,5 m a la boca de la catapulta (boca 0,5 m; ±3,5° de puntería; 65°, 13,7 m/s), que
      la lanza por encima del foso y las dos murallas al verde, y putt: 3.
    - Lecciones: una rampa hacia una plaza pequeña hace que la bola vuelva rampa abajo; arena o una
      torre al final de un salto evita que pasarse regale el hoyo; dos arietes seguidos no dejan pasar
      nunca; una catapulta solo atrapa la bola si le llega de frente a la boca. Del 16b: ver "Cómo
      conseguir ventanas anchas" en la Guía (topes de paja, curvas, pozos de ascensor).
  - **Pradera arreglada** (prompt 18a; antes J daba 2,5 % / 7,5 y 5 % / 12,5 %):
    - hole01: la explanada del salto 1 sube por una rampa (n2→n3) hasta la rampa de salto del atajo (ahora
      `fuerte`, en n3): lo que se pasa vuelve a la arena; pasarela de 1,2 m (antes 1 m); el aterrizaje del
      salto 2 baja (n3→n2) hasta una esquina con paja (antes arena y una curva peraltada) y el tramo de
      arriba pasa a n2. Ruta: 0° 7 m/s, a la pasarela 9 m/s, al (6, −10) 8,5 m/s, al (1,5; −10,35) 7 m/s
      y putt. J: 15 / 22,5 / 35 / 47,5 %. Atajo: desde la arena, 0° 9,5 m/s (90–100 %; antes 73–100 %).
    - hole02: el cruce sigue con una rampa (n1→n2, antes la pasarela) hasta el molino (n2) y la caída de
      1 m al verde; el aterrizaje del salto baja (n1→n0) a la curva y una rampa (n0→n1) sube al péndulo;
      el verde, sin pared al norte en la casilla del atajo. Ruta: 16° 5,5 m/s (momento 2,1–4,6 de 6,25),
      al (3, −2) 7,5 m/s, al ascensor 7 m/s (momento 0,4–1,4 de 10), arriba 4 m/s y putt. J: 22,5 / 30 /
      25 / 70 %; tiempo 48 / 30 / 40 %. Atajo: al molino 6,25 m/s (57,5–67,5 %; momento 0,8–1 de 1,25).
    - hole03: bala de paja girada 25° al fondo de la orilla (lo que se pasa ya no cae al lago). J: 30 /
      22,5 / 22,5 / 27,5 %. El atajo por el agua no cambia.
  - **Valle de los Molinos** (prompt 18a; tema `valle`; "J" = ventana de cada golpe del camino seguro):
    - `valle1` "El arroyo" (par 4): colina de salida con caída a la orilla sur, arroyo de piezas `agua` en
      "S" con una charca, dos puentes con agua debajo, paja al final de la orilla y del prado. Ruta: 270°
      7 m/s (J 57,5–100 %), 0° 5 m/s por el puente 1 (J 42,5–100 %), 90° 5 m/s por el puente 2 (J
      30–82,5 %) y putt. Atajo: desde el final de la orilla, 29° 9 m/s rebotando en la charca (F 80–99 %,
      ±2° de puntería) y putt: 3.
    - `valle2` "Las colinas" (par 4): de la colina A (n4) por una loma con dos jorobas, curva peraltada y
      bajada larga (n3→n0) a una esquina con paja en el fondo del valle; subida (n0→n2) con joroba al verde
      de la colina B. Ruta: 90° 8 m/s (J 62,5–100 %), 270° 7,5 m/s (J 67,5–100 %; una paja antes de la
      arena del atajo) y putt: 3. Atajo: rampa de salto fuerte desde la salida, 4 m de vacío, a la arena del
      verde (F 76–82 %) y putt: 2. Lección: tras una curva peraltada la bola no sube 1 m.
    - `valle3` "El gran molino" (par 5): arena delante del molino grande; tres caminos. Seguro: 4 m/s a la
      arena (J 12,5–45 %), por el túnel 6,5 m/s (momento 0,3–1,8 de 3,57; tiempo 85 %; J 50–67,5 %) a la
      arena del prado, 90° 6 m/s (curva peraltada al puente de barandas bajas; J 45–77,5 %), 0° 5 m/s
      rampa arriba (J 45–95 %) y putt: 5. Noria (`rutaAlternativa`): al cangilón 5,5 m/s (momento 2–3 de
      12), fuera arriba 4 m/s (momento 8,5–10 de 12), por el acueducto 6 m/s y putt: 5 (J 27,5–52,5 %;
      tiempo 43 %). Atajo: desde el prado, 0° 8,1 m/s rampa arriba y salto sobre la balsa en línea con el
      hoyo: emboca (F 77–85 %): 3.
    - `valle4` "El granero" (par 4, 18b): granero sin tejado; planta baja con dos cintas de grano que
      llevan la bola a la paja de la esquina, dos rampas al altillo, pasillo con dos trampillas en ola
      (ciclo 6 s) y dos bajadas al verde. Ruta: 90° 4 m/s (J 17,5–60 %), 0° 7 m/s rampas arriba (J
      62,5–80 %; lo fuerte sube la rampa del fondo y vuelve), al (0, −3) 7 m/s por las trampillas (momento
      0–2,5 de 6; tiempo 68 %; J 60–77,5 %) y putt. Atajo: desde la esquina del altillo, 0° 7,25 m/s:
      rampa y rampa de salto en línea con el hoyo; emboca (F 66–76 %): 3.
    - `valle5` "Los campos de trigo" (par 5, 18b): senderos de 1 m entre trigales; molinillos en ola junto
      al sendero largo (3 s de cada 6) y aceleradores; una meseta de trigo (n1) con la senda de 0,5 m del
      atajo. Ruta: 270° 7 m/s hasta la paja del oeste (J 55–100 %), al (0, −8) 8,5 m/s por el sendero
      largo con los molinillos apagados (momento 2,5–4 de 6; tiempo 48 %; J 82,5–100 %), 90° 5 m/s al verde
      (J 30–85 %) y putt: 4. Atajo: 270° 3,9 m/s para quedarse en el cruce (2,5 %) y 0° 7 m/s por la senda
      con su molinillo apagado (tiempo 45 %) y putt: 3.
    - `valle6` "La presa" (par 5, 18b; endurecido en el 19): coronación a 4 m con el embalse detrás,
      compuerta (abierta 3,5 s de 10), esclusa 1, canal entre agua, esclusa 2 y el verde al pie. Prompt 19:
      las esclusas bajan EN DIAGONAL (n8 → n4 y una casilla al sur; n4 → n0 y otra al sur) y sus dos
      casillas son pozos con agua: si llegas cuando no está, al agua. Esclusa 1: pausa 4 s, baja en 1 s,
      desfase −0,5. Ruta: 90° 4,5 m/s (momento 0–1,5 de 10; tiempo 30 %; J 37,5–77,5 %), 180° 4 m/s con la
      esclusa abajo (momento 5,5–8; tiempo 50 %; J 40–100 %), 270° 3 m/s a la esclusa 2 arriba (momento
      4,5–6,5; tiempo 33 %; J 15–35 %), 180° 4 m/s (momento 0,5–2,5; tiempo 33 %; J 40–72,5 %) y putt: 5.
      Comparado con valle3 (ventana mínima de fuerza 20 %, de tiempo 85 %, un golpe con momento), valle6
      tiene cuatro golpes con momento, la ventana de tiempo más estrecha en el 30 % y agua si fallas.
      Antes del 19 (esclusas verticales): Ruta: 90° 4 m/s por
      la compuerta a la esclusa 1 (momento 0–1,5 de 10; tiempo 38 %; J 40–77,5 %), 180° 5,5 m/s por el canal
      (J 47,5–100 %), 270° 3 m/s a la esclusa 2 (J 5–70 %), 180° 4 m/s al verde (J 5–72,5 %) y putt: 5. Las
      esclusas casi no castigan: si están abajo, la bola cae encima (tiempo 100 %). Atajo (igual en el 19): 270° 3 m/s a la
      casilla del aliviadero y, cuando su compuerta se abre (1,2 s de cada 10), 180° 3 m/s por el medio tubo
      que baja 4 m hasta la paja del verde (tiempo ~16 %) y putt: 3.
  - **Las Mazmorras** (prompt 17a; tema `mazmorras`; "J" = ventana de cada golpe del camino seguro):
    - `mazmorras1` "La bajada" (par 4, el más suave): zigzag que baja 3 m (n8 → n2) en tres tramos con
      caídas, rampas y curvas peraltadas en las esquinas, hasta una sala. 17b: la salida pasa a (1, 0) y
      la rampa de salto a (1, −1), porque el atajo era más fácil que el camino seguro (43–66 % frente al
      22,5 % del golpe 1). Ruta: 90° 6,25 m/s (el tramo 1, gira y se queda al principio del tramo 2; J
      47,5–67,5 %), 270° 5,5 m/s (tramo 2 y rampa abajo a la sala, la pared norte la para; J 25–77,5 %) y
      putt de ~4 m. Atajo: desde la salida, recto al norte por la rampa de salto fuerte: cae en la rampa
      del tramo 2 y sigue rodando hasta la sala (41–51 %, el 11 %; corto o largo, al vacío) y putt: 2–3.
      La sala acaba en una esquina normal: con una curva peraltada, el salto llegaba a embocar desde la
      salida (hoyo en uno al azar).
    - `mazmorras2` "El pasillo de las cuchillas" (par 4): "U" de pasillos con cinco péndulos, jergones de
      paja en las esquinas y una caída al verde (abierto al sur: pasarse = caerse). 17b: los péndulos
      (antes de 2 y 3 s, con ventanas de tiempo del 13 y el 10 %) tienen todos un periodo de 6 s (hachas
      de 40° y cuchillas de 55°) y van "en ola" (desfases de −0,85 s en el pasillo oeste y −0,27 / −0,55 s
      en el norte). Ruta: 0° 8 m/s (momento 0,3–2,2 s de 6; tiempo 2,25 s = 38 %; J 52,5–100 %), 90° 8 m/s
      (momento 0,1–2,6 s; tiempo 3,15 s = 53 %; J 52,5–100 %), 180° 4,25 m/s la caída (F 29–55 %) y putt. Atajo: justo al este
      (±2°) por un tablón de 0,6 m hasta un tubo que baja un nivel y deja la bola junto al hoyo (40–70 %;
      flojo, se queda en el tubo; fuerte, rebota) y putt: 2. Al entrar en diagonal en un tubo, la bola
      rebota en sus paredes y se queda dentro: los tubos se embocan de frente.
    - `mazmorras3` "El abismo de las cadenas" (par 5, el más difícil): sala a 3 m de alto con un pozo; se
      cruza en dos plataformas colgadas de cadenas (ciclo común de 8 s; suelo de material `arena`, que frena:
      se ve igual): la 1 de norte a sur, la 2 de oeste a este con baranda al norte (la bola que llega de la 1
      choca y se queda); luego un rellano con paja y una caída al verde. Ruta: 0° 3,25 m/s a la plataforma 1
      (momento 0–0,5 s de 8; J 17,5–45 %), 0° 6 m/s a la 2 (momento 4–4,5 s; J 42,5–70 %), 90° 6,5 m/s al
      rellano (momento 0–0,5 s; J 32,5–100 %), 0° 4 m/s la caída (F 23–58 %) y putt. Atajo: justo al
      oeste (±3,5°) por 4 m de tablón de 0,5 m hasta un trampolín fijo (45°, 10,75 m/s) que la lanza por
      encima del pozo hasta la otra punta del verde (una bala de paja la para) y putt: 2–3.
    - `mazmorras4` "Los calabozos" (par 4, 17b): cuadrícula de celdas unidas por pasillos con rastrillos
      que abren en ola (ciclo de 8 s: abiertos 3,5 s; el segundo de cada ola, 0,8 s después). El hoyo está
      en la celda del centro, más baja, con dos caídas: por el oeste (C1 → C4 → C7 → C8) o por el este
      (C1 → C2 → C3 → C6). Ruta (oeste): 0° 7 m/s por dos rastrillos a la paja de C7 (momento 0–2,6 s de
      8; tiempo 3,8 s = 48 %; J 45–92,5 %), 90° 5 m/s a la paja de C8 (tiempo 4 s = 50 %; J 22,5–100 %), al
      hoyo 4,5 m/s por la caída (F 29–57 %; a veces emboca) y putt. Atajo: 3 m/s hasta C2 y, por una
      grieta (tablón de 0,5 m, ±3° de puntería), al hoyo (30–48 %, muchas veces emboca): 2.
    - `mazmorras5` "El pozo" (par 5, 17b): pozo cuadrado de 4 × 4; se baja en espiral por el anillo desde
      5 m (rampa, caídas, tubo, rampa, medio tubo), de paja en paja en las esquinas, hasta el fondo (2 × 2,
      a 1 m). Ruta: 0° 5 m/s (J 27,5–55 %), 90° 5,5 m/s por el tubo (J 22,5–82,5 %), 180° 5 m/s (J
      20–100 %), hacia la curva peraltada SO 6,5 m/s (que la mete rampa abajo en el fondo; J 35–85 %) y
      putt. Atajo: muy suave (1,75 m/s, 15–20 %) para pararse en la caída del lado oeste y tirarse al pozo
      por el hueco del brocal de paja (2,25 m/s, F 15–33 %) y putt: 3. Sin el brocal, la salida rebotaba
      bolas al pozo (hoyos en uno al azar); paja también en las paredes de la salida.
    - `mazmorras6` "La salida secreta" (par 5, 17b, el gran final): cripta con un rastrillo (ciclo de 6 s,
      abierto 3 s) → portal de runas A → portal B en la mina → vía de vagoneta (`cinta` con aspecto
      `railes`) → caída → pasillo de la salida con la luz de fuera (decoración `luz`) y el hoyo. Ruta:
      90° 6,5 m/s (momento 0–2,2 s de 6; tiempo 3,45 s = 58 %; J 45–100 %), 90° 4 m/s a los raíles (J
      15–75 %), 0° 4 m/s la caída (F 24–52 %), al hoyo 5 m/s (J 5–100 %; a veces emboca) y putt. Atajo:
      casi a tope (88–100 %) al sur por una rampa de salto, a través del portal C que flota sobre el
      vacío (nivel 5,25): sale despacio por el portal D, a 3,5 m del hoyo, y putt: 2–3.
    - Lecciones: una plataforma no puede llevar baranda en el lado por el que se sale de ella; para que
      la bola se pare encima, suelo de `arena` y una baranda en el lado de enfrente de por donde llega.
      `velocidadSalida` se pone en el portal de entrada. Un hoyo con un portal o un tubo que deja la bola
      cerca del hoyo: que la suelte despacio (si no, emboca de un golpe).
  - hole01 (antes del 18a; ahora ver "Pradera arreglada"): el salto 1 decide el camino. Corto (~65 %), la bola queda en línea con la pasarela
    (camino seguro); largo (~75 %), queda delante del salto del atajo. Ventanas medidas: salto 1
    64–81 %, salto 2 63–100 % (desde el 75 % sigue por la curva hasta el tramo de arriba), atajo
    73–100 % (si se pasa, rebota en la pared del fondo del verde).
  - Los tres hoyos son distintos y cada vez más difíciles: hole01 es un bucle alrededor de un
    barranco; hole02 sube y baja (barra → cruce → salto → péndulo y puerta → ascensor a la cima →
    canal en U y tres tubos al verde; atajo: túnel del molino, por una pasarela hasta el 18a y ahora por una rampa), con
    todo sincronizado cada 10 s (puerta abierta = ascensor abajo); hole03 va de isla en isla
    (salto desde el acantilado → orilla → medio tubo → pasarela de 0,8 m → islote alto → cinta y
    cañón al verde; atajo: rebote rasante por el agua hasta la isla del verde, en L).
  - Ventanas de hole02: salto del cruce 71–92 %, atajo del molino 48–60 % (y con el momento: las
    aspas, cada 1,25 s). 17b (regla de momento; antes 18 % la barra y 10 % el péndulo y la puerta):
    barra a 0,08 vueltas/s y 1,2 m (se pasa a 16°, más lejos del poste: 3 s de 6,25 = 48 %), péndulo de
    10 s, puerta abierta 5,5 s y ascensor con pausas de 3,5 s (golpe 3: 3,25 s de 10 = 33 %; golpe 4:
    4 s = 40 %). fortaleza4: el ascensor espera 2,5 s (antes 2) para tener margen (30 % y 32,5 %). hole03: salto del acantilado 53–60 % (18a: 55–80 % con la paja), pasarela
    al islote 69–78 % (con el 80 % sigue por la cinta y el cañón), atajo por el agua 84–100 %
    apuntando a 319° ± 2°. Desde la arena el putt necesita más fuerza (la ruta usa 4,2 m/s).
  - Física de los saltos: con la amortiguación de la bola, un tramo largo de césped come mucha
    velocidad (a 7 m/s pierde ~2,6 m/s cada segundo) y subir la rampa otro ~1,6 m/s. Los saltos
    necesitan poca carrera (≤ 4–5 m) o una bajada antes; la arena antes de un salto lo mata.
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