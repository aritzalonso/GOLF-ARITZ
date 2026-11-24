# Estilo visual

Temas, texturas, calidad, agua y rendimiento medido. Movido tal cual desde CLAUDE.md en el prompt 24.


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

## Gorros y estelas en los temas (prompt 25)

- Capturas de 8 bolas con gorro en un hoyo de cada tema (Pradera, Valle, castillo, Mazmorras, Cascadas, Cueva y
  Torneo) y de las estelas en la pista del laboratorio: se leen bien también en las Mazmorras y la Cueva (con
  `visibility.ballGlow` el gorro lleva un poco de luz propia; el sombrero de copa negro sale gris).
- Coste: ver "Rendimiento de los cosméticos" más abajo (+7 llamadas de dibujo con 8 gorros, FPS iguales).

### Rendimiento de los cosméticos (prompt 25, medido)

Chrome sin ventana con GPU, 1920×1080 sin límite de FPS, hole01 con 8 bolas rodando sin parar (7 jugadores falsos
disparando + el navegador; colisión desactivada), 2 pasadas por calidad. Con los 8 jugadores con gorro, dibujo y
estela distintos frente a todos con lo de siempre:

| Calidad | Con cosméticos (1.ª vez) | Con cosméticos (2.ª vez) | Sin cosméticos |
|---|---|---|---|
| baja | 91–95 | 69–71 | 73–77 |
| media | 90–95 | 54–55 | 55–56 |
| alta | 54 | 36 | 36–38 |

- La primera tanda salió más rápida porque el PC iba en una racha buena (ya se avisó en "Rendimiento": hay que repetir
  y quedarse con lo comparable). En la segunda, con los mismos cosméticos y en el mismo estado del equipo, sale **igual
  que sin ellos** (dentro del ruido: ±3 %).
- Lo que se añade es medible y pequeño: **+7 llamadas de dibujo** (una por gorro, 74 → 81) y **+5.000–7.000
  triángulos** (~4 %); las estelas no añaden ninguna llamada (siguen siendo un solo `Points`, 0–76 puntos vivos).
