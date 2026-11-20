// Llamas de antorcha (prompt 15, sacado de enclosure.js en el 16a para usarlo también en la
// decoración de los hoyos): un cono emisivo por antorcha que parpadea (UN InstancedMesh) y un halo
// suave con puntos de mezcla aditiva (UNA llamada de dibujo). Sin luces de verdad: no bajan los FPS.
// El soporte de cada antorcha lo pone quien la usa (el recinto, la decoración del hoyo).

import * as THREE from 'three';

// Textura del halo: punto suave naranja
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,190,110,1)');
  g.addColorStop(0.35, 'rgba(255,140,50,0.45)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// torches: [{ x, y, z }] (la base de la llama). Devuelve { object, update(segundos) }
export function createTorches(torches, { glowSize = 2.2 } = {}) {
  const group = new THREE.Group();
  if (torches.length === 0) return { object: group, update() {} };
  const phases = torches.map((_, i) => (i * 37.7) % 100); // cada una parpadea a su aire

  const flameGeometry = new THREE.ConeGeometry(0.1, 0.34, 7).translate(0, 0.17, 0);
  const flames = new THREE.InstancedMesh(flameGeometry, new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false }), torches.length);
  group.add(flames);
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(torches.flatMap((t) => [t.x, t.y + 0.22, t.z])), 3));
  const glow = new THREE.Points(
    glowGeometry,
    new THREE.PointsMaterial({ map: glowTexture(), size: glowSize, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  group.add(glow);

  const dummy = new THREE.Object3D();
  return {
    object: group,
    // Escala y algo de inclinación con un "ruido" de senos por antorcha
    update(time) {
      torches.forEach((torch, i) => {
        const t = time * 9 + phases[i];
        const flicker = 0.82 + 0.12 * Math.sin(t) + 0.08 * Math.sin(t * 2.3 + 1.7);
        dummy.position.set(torch.x, torch.y, torch.z);
        dummy.rotation.set(0.12 * Math.sin(t * 0.7), 0, 0.12 * Math.sin(t * 0.9 + 2));
        dummy.scale.set(1, flicker * 1.15, 1);
        dummy.updateMatrix();
        flames.setMatrixAt(i, dummy.matrix);
      });
      flames.instanceMatrix.needsUpdate = true;
      glow.material.size = glowSize * (0.95 + 0.11 * Math.sin(time * 7.3));
    },
  };
}
