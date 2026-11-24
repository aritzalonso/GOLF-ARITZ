// Página /ayuda (prompt 24): la hoja de instrucciones para los amigos, con el estilo del juego y lista para imprimir
// en una sola hoja A4 (ayuda.css, @media print). El texto está en ayuda.html (y el mismo en INSTRUCCIONES.md).

import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '../ui/theme.css';
import '../ui/menu.css';
import './pages.css';
import './ayuda.css';
import { logoHtml } from '../ui/logo.js';

document.querySelector('.sheet__logo').innerHTML = logoHtml();
// La dirección de este servidor, para el paso de la página de prueba
for (const span of document.querySelectorAll('.here')) span.textContent = location.host;
