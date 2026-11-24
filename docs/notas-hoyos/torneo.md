# Notas de El Torneo (torneo1–6)

Movido tal cual desde CLAUDE.md en el prompt 24.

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
    - el hoyo se dibujaba con `SHIFT` = −12 casillas (ver 5g). Prompt 24: el fallo de la copa se arregló de raíz y
      torneo6 ha vuelto a su sitio de diseño (sin `SHIFT`), con la misma ruta y las mismas ventanas (fuerza 17,5 %,
      momento 28 %, atajo en 3).
  - FPS (23b, vista general, 1 pasada): baja 154–163 / media 58–120 / alta 46–58; triángulos en alta ~47.000 (torneo4),
    ~70.000 (torneo5) y ~95.600 (torneo6, tras quitar las cadenas de la torre, las almenas del patio y 3 torres de decoración).

## torneo4 en el prompt 24 (el camino seguro emboca en el par)

- **Problema**: el camino seguro embocaba en 3 con par 4. El golpe 2 dejaba la bola justo pasado el fuelle, a ~9 m
  del hoyo, y la rampa de detrás del hoyo (que subía a la salida) devolvía la bola que se pasaba: un embudo. Desde
  cualquier punto de la calle sur, un putt largo entraba casi siempre.
- **Arreglo** (misma identidad: mesa, martillo, brasas, fuelle y el tablón del atajo): el hoyo sube a lo ALTO de la
  rampa (rampa en x = 2, hoyo en x = 1 a n4, el yunque detrás). Desde abajo solo entra de un golpe con la fuerza
  justa (7–7,5 m/s y 8,5 m/s, ~2,5 %); a 9–10 m/s la bola acaba siempre contra el yunque, a 2,4 m del hoyo.
  La brasa de x = 2 lleva `pared: ['S']` (pared contra el lateral de la rampa, a propósito).
- **Ruta** (4 golpes = par): 90° 8 m/s (momento 1,5–3 de 10; J 17,5 %; tiempo 43 %), 180° 8 m/s por la curva hasta
  justo antes del fuelle (momento 3,8–4,4; J 55 %), aproximación al hoyo a 10 m/s (el máximo) rampa arriba CON EL FUELLE APAGADO
  (momento 7,8–8,6 de 10; J 37,5 %; tiempo 30 %: de 7 a 10 s) y putt. Lección: la primera versión no llevaba
  momento en el golpe 3 y en la simulación pasaba por suerte; en la partida real (prueba D) el fuelle la tiraba a
  las brasas. Un golpe que cruza un obstáculo móvil SIEMPRE lleva su momento. Y además pedía 11 m/s: el servidor
  rechaza los golpes de más de `MAX_SHOT_SPEED` (10 m/s) y la simulación solo los recortaba; desde el 24, la prueba E
  da FALLO si una ruta pide más de 10 m/s.
- **Atajo** (2 golpes): el verde alto no tiene pared al sur (`abierto: ['S']`), así que el tablón solo vale con la
  fuerza justa: 180° a 3–3,5 m/s (F 28–36 %, el 9 %; la ruta usa 3,25 m/s). Flojo, se queda en el tablón y cae;
  fuerte, cruza el verde y cae por el sur. K: el atajo es más estrecho en fuerza (10 % frente a 17,5 %) y ahorra 2.
