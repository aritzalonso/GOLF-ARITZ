import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Carpeta raíz del proyecto (donde está este archivo)
const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const page = (name) => fileURLToPath(new URL(`./client/${name}.html`, import.meta.url));

// Prompt 24: en desarrollo, /prueba y /ayuda (sin .html) abren sus páginas, igual que en modo partida (Express)
const cleanPageUrls = {
  name: 'paginas-sin-html',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const match = /^\/(prueba|ayuda)\/?(\?.*)?$/.exec(req.url ?? '');
      if (match) req.url = `/${match[1]}.html${match[2] ?? ''}`;
      next();
    });
  },
};

export default defineConfig({
  // El cliente vive en client/: ahí está el index.html
  root: 'client',
  plugins: [cleanPageUrls],

  resolve: {
    alias: {
      // Permite escribir: import { BALL_RADIUS } from '@shared/constants.js'
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },

  server: {
    // Escucha en todas las interfaces de red para poder abrirlo desde otro dispositivo
    host: true,
    // El puerto del juego en desarrollo (el servidor lo muestra en su recuadro de direcciones)
    port: 5173,
    strictPort: true,
    fs: {
      // Por seguridad, Vite solo sirve archivos de dentro de la raíz (client/).
      // Le dejamos acceder a todo el proyecto para que pueda leer shared/.
      allow: [projectRoot],
    },
    // La conexión del juego (Socket.IO) se reenvía al servidor del puerto 3000. Así en desarrollo
    // todos los jugadores usan la dirección de Vite y no hace falta abrir dos puertos
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },

  build: {
    // La ruta es relativa a "root", así que ../dist es GOLF/dist
    outDir: '../dist',
    emptyOutDir: true,
    // El juego pesa ~1,2 MB (Three.js): en red local carga al momento, así que no hace falta el aviso de Vite
    chunkSizeWarningLimit: 2000,
    // Tres páginas: el juego, la prueba de conexión (/prueba) y la hoja de instrucciones (/ayuda)
    rollupOptions: {
      input: { main: page('index'), prueba: page('prueba'), ayuda: page('ayuda') },
    },
  },
});
