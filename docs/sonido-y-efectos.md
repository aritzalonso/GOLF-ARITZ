# Sonido y efectos (prompt 21)

Movido tal cual desde CLAUDE.md en el prompt 24.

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

## Estelas elegibles (prompt 25)

Las estelas de `effects/trails.js` ya no son todas iguales: cada jugador elige la suya (normal, ninguna, arcoíris,
estrellas, fuego, burbujas, hojas, chispas y dorada). Siguen siendo UN solo `Points` y no suenan. Recetas en
`client/cosmetics/trailStyles.js` y formas (estrella, hoja, burbuja) en el sombreador de `pointsMaterial.js`. Detalle
en `docs/cliente.md` ("Personalización de la bola").
