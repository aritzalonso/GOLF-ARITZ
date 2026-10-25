// Nombres flotando sobre las bolas de los DEMÁS jugadores (sobre la tuya, no).
// Son etiquetas HTML que se colocan cada fotograma proyectando la posición 3D de la bola en la
// pantalla. Tienen el color del jugador y se desvanecen (y se encogen) con la distancia, para no
// tapar demasiado. El nombre se pone con textContent.

import * as THREE from 'three';
import './ui/nameTags.css';

const HEIGHT = 0.34; // por encima del centro de la bola (m)
const NEAR = 4; // hasta aquí, del todo visibles
const FAR = 18; // a partir de aquí, invisibles
const cssColor = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

export function createNameTags() {
  const container = document.createElement('div');
  container.className = 'name-tags';
  document.body.appendChild(container);
  const tags = new Map(); // id → elemento
  const point = new THREE.Vector3();

  // entries: [{ id, position (Vector3 o null si no se ve), nombre, color (hex) }]
  function update(camera, entries) {
    const seen = new Set();
    const width = window.innerWidth;
    const height = window.innerHeight;
    for (const { id, position, nombre, color } of entries) {
      if (!position) continue;
      seen.add(id);
      let tag = tags.get(id);
      if (!tag) {
        tag = document.createElement('div');
        tag.className = 'name-tag outlined';
        container.appendChild(tag);
        tags.set(id, tag);
      }
      if (tag.textContent !== nombre) tag.textContent = nombre;
      tag.style.color = cssColor(color);

      const distance = camera.position.distanceTo(position);
      point.copy(position).setY(position.y + HEIGHT).project(camera);
      const behind = point.z > 1; // detrás de la cámara
      const fade = 1 - Math.min(1, Math.max(0, (distance - NEAR) / (FAR - NEAR)));
      if (behind || fade <= 0) {
        tag.style.opacity = '0';
        continue;
      }
      const x = (point.x * 0.5 + 0.5) * width;
      const y = (-point.y * 0.5 + 0.5) * height;
      const scale = 0.7 + 0.3 * fade;
      tag.style.opacity = String(fade);
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(2)})`;
    }
    for (const [id, tag] of tags) {
      if (!seen.has(id)) {
        tag.remove();
        tags.delete(id);
      }
    }
  }

  return {
    update,
    setVisible(visible) {
      container.hidden = !visible;
    },
  };
}
