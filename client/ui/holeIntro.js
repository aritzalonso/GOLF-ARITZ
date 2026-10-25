// Tarjeta de presentación del hoyo ("Hoyo 2 · El molino del prado · Par 4"), mientras se carga y
// durante el vuelo de cámara. Mientras faltan jugadores por cargar: "Esperando a los jugadores…".

import './holeIntro.css';

export function createHoleIntro() {
  const card = document.createElement('div');
  card.className = 'hole-intro';
  card.hidden = true;
  const number = document.createElement('div');
  number.className = 'hole-intro__number outlined';
  const name = document.createElement('div');
  name.className = 'hole-intro__name outlined';
  const par = document.createElement('div');
  par.className = 'hole-intro__par ui-panel';
  const waiting = document.createElement('div');
  waiting.className = 'hole-intro__waiting outlined';
  waiting.textContent = 'Esperando a los jugadores…';
  card.append(number, name, par, waiting);
  document.body.appendChild(card);

  let shownFor = null;

  return {
    // info: { numero, total, nombre, par }; waitingForPlayers: si aún falta alguien por cargar
    show(info, waitingForPlayers) {
      const key = `${info.numero}/${info.nombre}`;
      if (shownFor !== key) {
        number.textContent = `Hoyo ${info.numero}${info.total ? ` de ${info.total}` : ''}`;
        name.textContent = info.nombre;
        par.textContent = `Par ${info.par}`;
        shownFor = key;
        // Vuelve a lanzar la animación de entrada
        card.classList.remove('is-in');
        void card.offsetWidth;
        card.classList.add('is-in');
      }
      waiting.hidden = !waitingForPlayers;
      card.hidden = false;
    },
    hide() {
      card.hidden = true;
      shownFor = null;
    },
  };
}
