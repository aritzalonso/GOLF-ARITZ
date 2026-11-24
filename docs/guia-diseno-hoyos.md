# Guía de diseño de hoyos

Léela ENTERA antes de diseñar o retocar un hoyo. Movida tal cual desde CLAUDE.md en el prompt 24 (las notas medidas de cada hoyo están en `docs/notas-hoyos/`).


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
- ~~**Un hoyo a más de ~40 m del origen pierde la mitad de su copa**~~ (23b). **Arreglado de raíz en el prompt 24**:
  no era la distancia, sino una arista de la copa justo sobre el eje (ver "La copa y los rayos" en `docs/fisica.md`).
  Un hoyo puede ir en cualquier sitio; `npm run test:shift` lo comprueba moviendo hoyos 0, 50, 100 y 200 m.
  torneo6 ha vuelto a su sitio de diseño (sin `SHIFT`).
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
- Pasar todas las pruebas (`npm run test:full`) y jugarlo de verdad una vez.

**7. Qué prueba usar y cuándo** (prompt 24)
- **Mientras diseñas un hoyo**: `npm run check:course -- shared/holes/<id>.js` (0 avisos) y
  `npm run test:holes -- <id>` (todas las comprobaciones de ESE hoyo: putts, copa, rutas, ventanas de fuerza y de
  tiempo, atajos, golpes al azar…). Para afinar un golpe, las herramientas de `scripts/holeRoutes.js`.
- **Tras cualquier cambio, en el día a día**: `npm test` (~1 min). Comprueba lo esencial y, en CADA hoyo, que la
  copa se puede alcanzar (B) y que la ruta de prueba emboca en par o menos (E). Si un cambio de física o de piezas
  rompe un hoyo, aquí se ve enseguida.
- **Antes del commit de un prompt, o de dar un hoyo por bueno**: `npm run test:full` (unos 55 min, casi todo `test:holes --ventanas`). Todo:
  ventanas de todos los hoyos, recorridos enteros en un servidor de verdad con y sin colisión, obstáculos,
  colisión, rebote, red, sala, partida, hoyos desplazados, empaquetado y sin internet. Tiene que pasar entero.
