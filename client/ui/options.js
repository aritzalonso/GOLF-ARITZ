// Menú de opciones (prompt 19): se abre desde el menú de pausa y desde la sala. Cada cambio se aplica
// y se guarda al momento (client/preferences.js; la calidad, en quality.js a través de onQuality).
//
//   const options = createOptions({ onQuality, getQuality, onChange })
//   options.open() / options.close() / options.isOpen

import './options.css';
import { preferences, savePreferences } from '../preferences.js';

const QUALITIES = [
  ['baja', 'Baja'],
  ['media', 'Media'],
  ['alta', 'Alta'],
];

// onQuality(nombre): cambiar la calidad gráfica; getQuality(): la actual; onChange(): tras cualquier cambio;
// onTutorial(): volver a ver el tutorial del golpe (prompt 21)
export function createOptions({ onQuality, getQuality, onChange = () => {}, onTutorial = () => {} }) {
  const root = document.createElement('div');
  root.className = 'options';
  root.hidden = true;
  root.innerHTML = `
    <div class="options__card ui-panel" role="dialog" aria-label="Opciones">
      <div class="options__title outlined">Opciones</div>
      <div class="options__row">
        <span class="options__label">Modo de golpe</span>
        <span class="options__choice" data-key="modoGolpe">
          <button type="button" data-value="clasico">Clásico</button>
          <button type="button" data-value="alternativo">Alternativo</button>
        </span>
      </div>
      <div class="options__hint" data-hint="modo"></div>
      <label class="options__row">
        <span class="options__label">Sensibilidad de la cámara</span>
        <input type="range" min="0.25" max="3" step="0.05" data-key="sensCamara">
        <span class="options__value" data-value-of="sensCamara"></span>
      </label>
      <label class="options__row">
        <span class="options__label">Sensibilidad del palo (clásico)</span>
        <input type="range" min="0.25" max="3" step="0.05" data-key="sensPalo">
        <span class="options__value" data-value-of="sensPalo"></span>
      </label>
      <label class="options__row">
        <span class="options__label">Invertir eje vertical de la cámara</span>
        <input type="checkbox" data-key="invertirY">
      </label>
      <label class="options__row">
        <span class="options__label">Mostrar la fuerza tras el golpe</span>
        <input type="checkbox" data-key="mostrarFuerza">
      </label>
      <label class="options__row">
        <span class="options__label">Temblor de cámara en los golpes fuertes</span>
        <input type="checkbox" data-key="temblor">
      </label>
      <div class="options__section">Sonido</div>
      <label class="options__row">
        <span class="options__label">Volumen general</span>
        <input type="range" min="0" max="1" step="0.05" data-key="volGeneral">
        <span class="options__value" data-value-of="volGeneral" data-percent></span>
      </label>
      <label class="options__row">
        <span class="options__label">Efectos</span>
        <input type="range" min="0" max="1" step="0.05" data-key="volEfectos">
        <span class="options__value" data-value-of="volEfectos" data-percent></span>
      </label>
      <label class="options__row">
        <span class="options__label">Música</span>
        <input type="checkbox" data-key="musica">
        <input type="range" min="0" max="1" step="0.05" data-key="volMusica">
        <span class="options__value" data-value-of="volMusica" data-percent></span>
      </label>
      <div class="options__hint">M silencia todo el sonido.</div>
      <div class="options__row">
        <span class="options__label">Calidad gráfica</span>
        <span class="options__choice" data-key="calidad">
          ${QUALITIES.map(([value, label]) => `<button type="button" data-value="${value}">${label}</button>`).join('')}
        </span>
      </div>
      <button class="options__link" type="button" data-action="tutorial">Ver el tutorial del golpe</button>
      <button class="menu__play options__close" type="button"><span>Listo</span></button>
    </div>`;
  document.body.appendChild(root);

  const hint = root.querySelector('[data-hint="modo"]');

  function refresh() {
    for (const group of root.querySelectorAll('.options__choice')) {
      const current = group.dataset.key === 'calidad' ? getQuality() : preferences[group.dataset.key];
      for (const button of group.querySelectorAll('button')) button.classList.toggle('is-selected', button.dataset.value === current);
    }
    for (const input of root.querySelectorAll('input[type="range"]')) input.value = preferences[input.dataset.key];
    for (const input of root.querySelectorAll('input[type="checkbox"]')) input.checked = preferences[input.dataset.key];
    for (const span of root.querySelectorAll('[data-value-of]')) {
      const value = Number(preferences[span.dataset.valueOf]);
      span.textContent = 'percent' in span.dataset ? `${Math.round(value * 100)} %` : `${value.toFixed(2)}×`;
    }
    hint.textContent =
      preferences.modoGolpe === 'clasico'
        ? 'Mantén clic, lleva el ratón hacia ti y empújalo hacia delante: la fuerza es la velocidad del palo.'
        : 'Mantén clic, tira hacia atrás para cargar la fuerza y suelta para golpear.';
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('.options__choice button');
    if (!button) return;
    const key = button.parentElement.dataset.key;
    if (key === 'calidad') onQuality(button.dataset.value);
    else savePreferences({ [key]: button.dataset.value });
    refresh();
    onChange();
  });
  root.addEventListener('input', (event) => {
    const input = event.target;
    if (!input.dataset.key) return;
    savePreferences({ [input.dataset.key]: input.type === 'checkbox' ? input.checked : Number(input.value) });
    refresh();
    onChange();
  });
  root.querySelector('.options__close').addEventListener('click', () => close());
  root.querySelector('[data-action="tutorial"]').addEventListener('click', () => {
    close();
    onTutorial();
  });
  // Clic fuera de la tarjeta: cerrar
  root.addEventListener('mousedown', (event) => {
    if (event.target === root) close();
  });

  function open() {
    refresh();
    root.hidden = false;
  }
  function close() {
    root.hidden = true;
  }

  return {
    open,
    close,
    get isOpen() {
      return !root.hidden;
    },
  };
}
