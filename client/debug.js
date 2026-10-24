// Herramientas de depuración (solo para desarrollo).

// F2: alterna el modo alambre en todos los materiales de la escena, para revisar que no
// hay costuras ni agujeros raros en la geometría.
export function setupWireframeToggle(scene) {
  let wireframe = false;
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F2') return;
    event.preventDefault();
    wireframe = !wireframe;
    scene.traverse((object) => {
      if (object.material) object.material.wireframe = wireframe;
    });
    console.log(`Modo alambre: ${wireframe ? 'activado' : 'desactivado'}`);
  });
}
