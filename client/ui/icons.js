// Iconos SVG en línea (nada externo). Usan currentColor: toman el color del texto que los rodea.

const svg = (body, viewBox = '0 0 24 24') =>
  `<svg class="icon" viewBox="${viewBox}" aria-hidden="true" fill="none" stroke="currentColor" ` +
  `stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  // Bola con bandera (logotipo)
  logo: `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="57" rx="20" ry="4" fill="rgba(0,0,0,0.25)"/>
      <path d="M38 8v40" stroke="#0f1d2b" stroke-width="6" stroke-linecap="round"/>
      <path d="M38 8v40" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <path d="M39 8l18 7-18 7z" fill="#ff5a5f" stroke="#0f1d2b" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="24" cy="44" r="12" fill="#ffffff" stroke="#0f1d2b" stroke-width="3"/>
      <circle cx="20" cy="40" r="1.6" fill="#c9d3dd"/><circle cx="26" cy="38" r="1.6" fill="#c9d3dd"/>
      <circle cx="29" cy="44" r="1.6" fill="#c9d3dd"/><circle cx="23" cy="47" r="1.6" fill="#c9d3dd"/>
      <circle cx="18" cy="46" r="1.6" fill="#c9d3dd"/><circle cx="28" cy="50" r="1.6" fill="#c9d3dd"/>
    </svg>`,
  flag: svg('<path d="M6 21V4"/><path d="M6 4h11l-2.5 4L17 12H6"/>'),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>'),
  warning: svg('<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.01"/>'),
  star: svg('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4"/><path d="M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4"/><path d="M8 20h8"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  // Temas de los recorridos (tarjetas de la sala): hoja, castillo, antorcha y escudo
  leaf: svg('<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z"/><path d="M5 19L14 10"/>'),
  // Prompt 22a: gota de agua con una onda (Las Cascadas)
  drop: svg('<path d="M12 3c3.5 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.4 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>'),
  castle: svg('<path d="M4 21V7h3v2h2V7h6v2h2V7h3v14z"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>'),
  torch: svg('<path d="M12 21v-8"/><path d="M9 13h6"/><path d="M12 3c3 3 4 5 4 7a4 4 0 0 1-8 0c0-1.5.8-2.6 2-3.6.2 1 .6 1.6 1.2 2C11.2 6.6 11.4 5 12 3z"/>'),
  shield: svg('<path d="M12 3L4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/><path d="M12 3v18"/>'),
  // Ratón: botón izquierdo, derecho, rueda o movimiento resaltados
  mouseLeft: mouse('<path d="M12 3.5v6H6.5V9a5.5 5.5 0 0 1 5.5-5.5z" fill="currentColor" stroke="none"/>'),
  mouseRight: mouse('<path d="M12 3.5v6h5.5V9A5.5 5.5 0 0 0 12 3.5z" fill="currentColor" stroke="none"/>'),
  mouseWheel: mouse('<rect x="10.6" y="5.5" width="2.8" height="4" rx="1.4" fill="currentColor" stroke="none"/>'),
  mouseMove: mouse('', '<path d="M2 12h2.5M19.5 12H22M3.5 10.5L2 12l1.5 1.5M20.5 10.5L22 12l-1.5 1.5"/>'),
};

function mouse(highlight, extra = '') {
  return svg(`<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M6.5 9.5h11M12 3.5v6"/>${highlight}${extra}`);
}
