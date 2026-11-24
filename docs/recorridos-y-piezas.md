# Recorridos hechos con piezas (`shared/course/`)

Formato de un hoyo, tipos de pieza, paredes, soportes, terreno y decoración. Movido tal cual desde CLAUDE.md en el prompt 24.

# Recorridos hechos con piezas (`shared/course/`)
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
  - `semilla` y `desplazamiento: { x, z }` (prompt 24, internos: los pone `shiftHole`): la isla y los soportes se
    generan con la semilla de `semilla` (en vez del id) y con su ruido calculado como si el hoyo estuviera
    `desplazamiento` casillas más atrás. Así el MISMO hoyo movido tiene las mismas colinas y rocas (`test:shift`);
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

## Hoyos propios (prompt 26a)

Un hoyo creado en el editor es un JSON con **los mismos campos** que un archivo de `shared/holes/` (`id`, `nombre`, `par`,
`tema`, `piezas`, `obstaculos`, `decoracion`, `terreno`, `estiloPared`, `materialPared`, `soportes`, `camara`, `marcas`,
`rutaPrueba`/`rutaAtajo`/`rutaAlternativa`, `atajos`), más `tiempo` (recomendado, solo informativo) y `propio: { completado,
creado, modificado }` (lo pone el servidor). Su `id` es `propio-letras-números-guiones` (hasta 40 caracteres): así no pisa a
ninguno del juego y es seguro como nombre de archivo.
- **Validador** (`shared/holes/validateHole.js`, puro, lo usan el servidor, el editor y las pruebas):
  `validateHole(hoyo | texto JSON) → { ok, jugable, hole, errores, avisos }`.
  - Hace una **copia limpia con lista blanca de campos** (`__proto__`, `constructor`, campos desconocidos…: fuera) y se
    niega a mirar nada de un JSON demasiado grande o anidado (`LIMITS`: 300 KB, 8 niveles, 60.000 nodos).
  - Límites: 400 piezas, 120 obstáculos, 200 de decoración, x/z enteros en ±100 y recorrido de como mucho 90 × 90
    casillas, nivel −6…20, par 1–10, textos de 40 caracteres, rutas de 40 golpes y velocidad ≤ 10 m/s.
  - Tipos y valores contra los registros del juego (`PIECE_TYPES`, `OBSTACLE_TYPES`, materiales, estilos de pared,
    aspectos, soportes, temas). Un parámetro de obstáculo fuera de rango es un **error** (`buildObstacles` solo lo recorta).
  - Exactamente una `salida` y un `hoyo`.
  - `ok` = sin errores (se puede guardar como borrador); `jugable` = además `buildCourse` no avisa de nada y hay salida y
    hoyo (solo un hoyo jugable se puede probar, registrar y jugar).
  - Los 36 hoyos del juego, copiados como propios, son válidos y jugables (`test:customholes`).
- **Registro** (`shared/holes/index.js`): `getHole(id)` mira primero `HOLES` y luego un `Map` aparte de hoyos propios
  (`registerCustomHole`, `unregisterCustomHole`, `customHoleIds`; solo ids `propio-…` y nunca pisan uno del juego). El
  servidor registra los guardados al arrancar y al guardar; el cliente, al recibirlos por la red.
- **Recorrido "Hoyos propios"** (`COURSES.propios`, tema `mezcla`): sus `hoyos` son los **completados** (`setCustomCourse`) y
  `pares` lleva el par de cada uno (para que la tarjeta de la sala lo sepa sin los datos). Sin ninguno, "próximamente".
- **Ruta de prueba** (`shared/holes/playRoute.js`, movido de `scripts/holeRoutes.js`, que lo reexporta): `playShotsWith(RAPIER,
  hoyo, golpes)`. Un golpe puede llevar `en` (instante exacto del hoyo en que se dio): lo graba el servidor al probar en el
  editor, para repetir igual una ruta con obstáculos que se mueven.
- **Carpeta** `hoyos-propios/` (`.gitignore`; `--hoyos <carpeta>` para otra): un `<id>.json` por hoyo, escritura atómica
  (archivo temporal + rename). Un archivo roto, con otro id que su nombre o inválido se ignora con un `[aviso]`.
