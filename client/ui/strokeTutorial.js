// Tutorial del golpe clásico (prompt 21).
// - Tarjeta con una animación en 3 pasos (un ratón dibujado que se mueve): "Mantén el clic", "Lleva el
//   ratón hacia ti" y "Empuja hacia delante". Sale la primera vez que se juega en clásico (al pulsar
//   "Jugar") y se puede volver a ver desde Opciones. "Saltar" la cierra.
// - Pista corta encima de la pantalla durante los primeros golpes; se va sola.
//
//   const tutorial = createStrokeTutorial()
//   await tutorial.show()      // se resuelve al cerrarla
//   tutorial.setHint(visible)  // la pista de los primeros golpes

import './strokeTutorial.css';

const STEPS = [
  ['Mantén el clic', 'Mantén pulsado el botón izquierdo: aparece el palo detrás de la bola.'],
  ['Lleva el ratón hacia ti', 'El palo se aleja de la bola. Cuanto más atrás, más recorrido.'],
  ['Empuja hacia delante', 'Al cruzar la bola, la fuerza es la velocidad del palo: rápido = fuerte.'],
];
const STEP_MS = 2600;

// Ratón dibujado: el cuerpo, el botón izquierdo (que se ilumina) y una flecha del movimiento
const MOUSE_SVG = `
  <svg class="tutorial__mouse" viewBox="0 0 80 120" aria-hidden="true">
    <rect x="12" y="10" width="56" height="96" rx="28" class="tutorial__body"/>
    <path d="M12 46 V38 a28 28 0 0 1 28 -28 V46 Z" class="tutorial__button"/>
    <line x1="40" y1="10" x2="40" y2="46" class="tutorial__line"/>
  </svg>
  <svg class="tutorial__arrow" viewBox="0 0 40 120" aria-hidden="true">
    <path d="M20 10 V100 M8 86 L20 104 L32 86" class="tutorial__arrow-path"/>
  </svg>`;

export function createStrokeTutorial() {
  const root = document.createElement('div');
  root.className = 'tutorial';
  root.hidden = true;
  root.innerHTML = `
    <div class="tutorial__card ui-panel" role="dialog" aria-label="Cómo se golpea">
      <div class="tutorial__title outlined">Cómo se golpea</div>
      <div class="tutorial__stage">${MOUSE_SVG}</div>
      <div class="tutorial__step outlined"></div>
      <div class="tutorial__text"></div>
      <div class="tutorial__dots">${STEPS.map(() => '<span></span>').join('')}</div>
      <div class="tutorial__buttons">
        <button type="button" class="tutorial__skip">Saltar</button>
        <button type="button" class="menu__play tutorial__ok"><span>¡Entendido!</span></button>
      </div>
    </div>`;
  document.body.appendChild(root);

  const hint = document.createElement('div');
  hint.className = 'tutorial-hint outlined';
  hint.hidden = true;
  hint.textContent = 'Mantén clic · ratón hacia ti · empuja hacia delante';
  document.body.appendChild(hint);

  const stepTitle = root.querySelector('.tutorial__step');
  const stepText = root.querySelector('.tutorial__text');
  const dots = [...root.querySelectorAll('.tutorial__dots span')];
  let step = 0;
  let timer = null;
  let resolve = null;

  function showStep(n) {
    step = n % STEPS.length;
    root.dataset.step = String(step);
    stepTitle.textContent = `${step + 1}. ${STEPS[step][0]}`;
    stepText.textContent = STEPS[step][1];
    dots.forEach((dot, i) => dot.classList.toggle('is-on', i === step));
  }

  function close() {
    clearInterval(timer);
    root.hidden = true;
    resolve?.();
    resolve = null;
  }
  root.querySelector('.tutorial__skip').addEventListener('click', close);
  root.querySelector('.tutorial__ok').addEventListener('click', close);
  // Clic en un punto: ir a ese paso
  dots.forEach((dot, i) =>
    dot.addEventListener('click', () => {
      clearInterval(timer);
      showStep(i);
    }),
  );

  return {
    show() {
      showStep(0);
      root.hidden = false;
      clearInterval(timer);
      timer = setInterval(() => showStep(step + 1), STEP_MS);
      return new Promise((r) => (resolve = r));
    },
    get isOpen() {
      return !root.hidden;
    },
    setHint(visible) {
      if (hint.hidden === !visible) return;
      hint.hidden = !visible;
    },
  };
}
