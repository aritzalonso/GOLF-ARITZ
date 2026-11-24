// Fila de tarjetas para elegir recorrido en la sala: color e icono del tema, nombre, número de
// hoyos, par total y dificultad con estrellas. Un recorrido sin hoyos sale apagado, como
// "próximamente", y no se puede elegir. Los que no son anfitrión ven la elección pero no la cambian.
// Los datos salen de shared/courses (nombres propios: textContent, nunca innerHTML).

import './courseCards.css';
import { COURSES, courseStats, isCourseAvailable } from '@shared/courses/index.js';
import { icons } from './icons.js';
import { courseLook } from './courseThemes.js';

const MAX_STARS = 5;

// onSelect(id): el anfitrión elige un recorrido
export function createCourseCards({ onSelect }) {
  const element = document.createElement('div');
  element.className = 'course-cards';
  element.setAttribute('role', 'radiogroup');
  element.setAttribute('aria-label', 'Recorrido');

  const cards = new Map(); // id → botón
  const metas = new Map(); // id → su texto de hoyos y par (el de «Hoyos propios» cambia: prompt 26a)
  for (const course of Object.values(COURSES)) {
    const look = courseLook(course.tema);
    const available = isCourseAvailable(course);
    const stats = courseStats(course);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `course-card${available ? '' : ' is-soon'}`;
    card.style.setProperty('--tone', look.color);
    card.setAttribute('role', 'radio');
    card.title = course.descripcion;

    const banner = document.createElement('span');
    banner.className = 'course-card__banner';
    banner.innerHTML = look.icon; // icono fijo del código, sin datos de nadie

    const name = document.createElement('span');
    name.className = 'course-card__name';
    name.textContent = course.nombre;

    const meta = document.createElement('span');
    meta.className = 'course-card__meta';
    if (available) {
      meta.textContent = `${stats.hoyos} hoyos · Par ${stats.par}`;
    } else {
      meta.textContent = 'próximamente';
      meta.classList.add('is-soon');
    }

    const stars = document.createElement('span');
    stars.className = 'course-card__stars';
    stars.setAttribute('aria-label', `Dificultad ${course.dificultad} de ${MAX_STARS}`);
    for (let i = 1; i <= MAX_STARS; i++) {
      stars.insertAdjacentHTML('beforeend', icons.star);
      if (i <= course.dificultad) stars.lastElementChild.classList.add('is-on');
    }

    const body = document.createElement('span');
    body.className = 'course-card__body';
    body.append(name, meta, stars);
    card.append(banner, body);
    card.addEventListener('click', () => isCourseAvailable(COURSES[course.id]) && onSelect(course.id));
    metas.set(course.id, meta);
    element.appendChild(card);
    cards.set(course.id, card);
  }

  return {
    element,
    // selectedId: el recorrido elegido en la sala; editable: si eres el anfitrión
    update(selectedId, editable) {
      for (const [id, card] of cards) {
        // Los hoyos propios van y vienen (prompt 26a): el texto y el "próximamente" se rehacen cada vez
        const available = isCourseAvailable(COURSES[id]);
        const stats = courseStats(COURSES[id]);
        const meta = metas.get(id);
        meta.textContent = available ? `${stats.hoyos} hoyos · Par ${stats.par}` : 'próximamente';
        meta.classList.toggle('is-soon', !available);
        card.classList.toggle('is-soon', !available);
        const selected = id === selectedId;
        card.classList.toggle('is-selected', selected);
        card.setAttribute('aria-checked', String(selected));
        card.disabled = !editable || !isCourseAvailable(COURSES[id]);
      }
    },
  };
}
