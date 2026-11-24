# El día de clase

Cómo jugar con los amigos en clase: el lanzador, la conexión y qué hacer si alguien no puede entrar.

## Jugar desde otro dispositivo de la misma Wi-Fi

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

## El lanzador: `Jugar ARITZ GOLF.bat` (prompt 24)

Doble clic en el archivo de la raíz del proyecto (o `npm run jugar`). Hace esto, en orden:
1. comprueba que Node.js está instalado (si no: "Instálalo en casa, CON internet, desde nodejs.org");
2. comprueba las librerías (`node_modules`): si faltan, avisa de que hay que ejecutar `npm install` EN CASA, con
   internet, y se para;
3. si `dist/` no existe o es más antiguo que `client/`, `shared/`, `vite.config.js` o `package.json`, empaqueta el
   juego (no necesita internet);
4. arranca el servidor en modo partida EN ESA VENTANA: enseña las direcciones, la del Wi-Fi en letras grandes y el
   aviso de enchufar el portátil y quitar la suspensión;
5. abre el navegador en `http://localhost:3000` cuando el servidor contesta.

**Cerrar la ventana para el servidor.** El código está en `scripts/launcher.js` (con `--sin-navegador` y
`--solo-comprobar` para probarlo); el `.bat` solo comprueba Node y lo llama.

## Antes de ir a clase (en casa, con internet)

1. `npm install` (si has cambiado de ordenador o de versión).
2. `npm run test:full`: todo pasa (incluye `check:offline`).
3. Doble clic en `Jugar ARITZ GOLF.bat` una vez: así el juego queda empaquetado.
4. Imprime la hoja de `/ayuda` (o `INSTRUCCIONES.md`) si quieres repartirla.

## En clase: comprobar la conexión

1. Enchufa el portátil y quita la suspensión (Configuración → Sistema → Energía).
2. Doble clic en `Jugar ARITZ GOLF.bat`. La primera vez en esa red, si Windows pregunta, permite Node.js en
   **redes privadas**.
3. Un amigo abre `http://<dirección grande>:3000/prueba` en su ordenador:
   - **"Conectado ✓" y su ping**: todo bien. En tu ventana sale `[prueba] Conectado desde <su IP> (ping N ms)`.
     Que pulse "Ir a jugar".
   - **La página ni carga**: no llega al portátil. Mira "No puedo conectarme" en la sala (misma Wi-Fi,
     cortafuegos, red privada). Si nada funciona, la red aísla los equipos: comparte datos desde un móvil y
     conectaos todos a él (la dirección cambia: mírala otra vez en la ventana o en la sala).
   - **Carga pero sale "Sin conexión ✗"**: la página llega, pero la conexión del juego no (algo corta los
     WebSocket). Recargar; si sigue, la red del móvil.
4. En la sala, la dirección sale en grande con el botón **Copiar** y las otras IP debajo.

## Sin internet: cómo se ha comprobado (prompt 24)

`npm run check:offline` (`scripts/checkOffline.js`, hace falta haber empaquetado):
- **A. En lo empaquetado** (`dist/`) busca todo lo que cargaría algo de fuera: `<script src="http…">`,
  `<link href="http…">`, `@import`, `url(http…)` en CSS, Google Fonts, CDNs… No hay ninguno. Las fuentes (Fredoka)
  van dentro (6 archivos en `dist/assets`). Los únicos textos con "http" dentro del código son un enlace a la
  documentación de Socket.IO en un mensaje de error, el nombre `http://www.w3.org/2000/svg` (no se descarga) y una
  referencia a un artículo en un comentario de un shader (`jcgt.org`).
- **B. De verdad**: arranca el servidor en modo partida y Chrome sin ventana, y apunta TODAS las peticiones de la
  página con el protocolo de depuración de Chrome (`Network.requestWillBeSent` y `Network.webSocketCreated`), por la
  entrada → la sala (con el hoyo de fondo) → Empezar → un hoyo → `/prueba` → `/ayuda`. Resultado: 34 peticiones,
  todas a `localhost`; ninguna fuera. Y sin errores en la página.

- **Hoyos propios** (prompt 26a): los hoyos que se crean en el editor se guardan en la carpeta `hoyos-propios/` del proyecto
  (no va a git): para llevárselos a otro ordenador, copiar esa carpeta (o usar Exportar/Importar en el editor).
