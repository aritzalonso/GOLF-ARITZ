# Física de la bola (`shared/physics/`)

Movido tal cual desde CLAUDE.md en el prompt 24. Léelo antes de tocar la física, el rebote, la colisión entre bolas o los presets de rebote.

# Módulo de física compartido (`shared/physics/`)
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
- **La copa y los rayos** (prompt 24, el "fallo de los hoyos lejanos" del 23b):
  - **Síntoma**: en torneo6, con el hoyo a más de ~46 m del origen, la prueba B veía rayos dentro del agujero que no
    tocaban nada, en el lado oeste ("pierde la mitad de su copa"). Se esquivó moviendo el hoyo (`SHIFT`).
  - **Causa medida**: el fondo de la copa es un abanico de triángulos desde el centro (`cup()` en
    `shared/course/geometry.js`), y `circlePoints` empezaba en el ángulo 0. Por eso había aristas EXACTAMENTE sobre
    los ejes este, norte, oeste y sur que pasan por el centro de la copa. Rapier calcula en float32, y su prueba
    rayo-triángulo no es "estanca" en una arista compartida: un rayo que baja justo por la arista puede no tocar
    ninguno de los dos triángulos, según cómo se redondeen las coordenadas.
  - **Datos**: con la copa sola, el rayo por z = copa.z fallaba en el lado oeste a CUALQUIER distancia (de 22 a
    222 m), y movido 1 mm acertaba. En torneo6 (z de la copa = 0) empezaba a fallar a partir de x ≈ 46 m, porque
    el redondeo cambia con la magnitud. En hole01 y valle3 (z de la copa = −16) no fallaba nunca: sin(π)·r no da
    exactamente 0 y el rayo ya no cae sobre la arista. No eran los límites de la isla, ni el terreno, ni el
    sensor, ni un búfer: la geometría era idéntica en cualquier sitio (y soldar los vértices no lo arreglaba).
  - **Arreglo**: `circlePoints` empieza medio segmento girado (`(i + 0,5) / segmentos · 2π`). Lo usan el agujero
    del suelo y la copa, que siguen encajando, y ninguna arista cae sobre los ejes, que es por donde van la bola que
    llega recta y los rayos "naturales". En el juego casi no afectaba: la bola es una esfera y choca bien; solo
    fallaban rayos que bajaban justo por la arista, como el rayo de suelo de una bola centrada en esa línea.
  - **Prueba** (`npm run test:shift`, `scripts/testShift.js`): hole01, valle3, cascadas4, mazmorras2, fortaleza4 y
    torneo6 desplazados 0, 50, 100 y 200 m (valle3, también en diagonal). La prueba B, un barrido denso de 289
    rayos dentro del agujero y la ruta de prueba tienen que dar lo mismo: en cada golpe, los mismos eventos (fuera,
    embocada), el mismo nivel y la bola parada a menos de 0,75 m; y los mismos golpes al final. Sin el arreglo,
    torneo6 falla a 50, 100 y 200 m.
  - **"Exactamente" igual, bit a bit, no puede ser**: 200,3 m se guarda en float32 con menos decimales que 0,3 m
    (unos 15 µm frente a 0,03 µm), y en cada rebote esa diferencia crece. Medido: la bola acaba a entre 0,1 mm
    (mazmorras2) y 0,63 m (cascadas4) del mismo sitio, siempre con el mismo resultado de juego.
  - Para mover un hoyo entero sin cambiarlo: `shiftHole(datos, dx, dz)` (`shared/holes/shiftHole.js`); usa los
    campos internos `semilla` y `desplazamiento` para que la isla y las rocas salgan iguales.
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
