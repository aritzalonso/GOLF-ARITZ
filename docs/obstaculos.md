# Obstáculos (`shared/obstacles/`)

Tipos, parámetros, aspectos, acciones sobre la bola y sus pruebas. Movido tal cual desde CLAUDE.md en el prompt 24.

# Obstáculos (`shared/obstacles/`, prompt 7)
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
