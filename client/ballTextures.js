// Texturas de la bola de golf, generadas con canvas:
// - dimpleNormalMap(): mapa de normales con los hoyuelos (da relieve sin más triángulos).
// - ballPatternTexture(color): dibujo sutil (dos líneas y una banderita) para que se note el giro.
// Las texturas de una esfera se "envuelven" de izquierda a derecha y de polo a polo, así que
// cerca de los polos cada píxel ocupa menos: allí los hoyuelos se dibujan más anchos para que
// en la bola se vean redondos.

import * as THREE from 'three';

const WIDTH = 512;
const HEIGHT = 256;
const DIMPLES_AROUND = 36; // hoyuelos alrededor del ecuador
const DIMPLE_RADIUS = 4.2; // en píxeles (en el ecuador)
const BUMP_STRENGTH = 2.2; // cuánto se notan los hoyuelos

let normalMapCache = null;

export function dimpleNormalMap() {
  if (normalMapCache) return normalMapCache;

  // 1. Mapa de alturas: blanco (alto) con hoyuelos oscuros (hundidos)
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = WIDTH;
  heightCanvas.height = HEIGHT;
  const ctx = heightCanvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const spacing = WIDTH / DIMPLES_AROUND;
  const rows = Math.floor(HEIGHT / (spacing * 0.87));
  for (let row = 0; row <= rows; row++) {
    const v = (row + 0.5) / (rows + 1); // 0 = polo norte, 1 = polo sur
    const latitude = (v - 0.5) * Math.PI;
    const stretch = 1 / Math.max(Math.cos(latitude), 0.12);
    const count = Math.max(1, Math.round(DIMPLES_AROUND / stretch));
    for (let i = 0; i < count; i++) {
      const u = ((i + (row % 2) * 0.5) / count) * WIDTH;
      const y = v * HEIGHT;
      // También a ±WIDTH para que la textura empalme sin costura
      for (const offset of [-WIDTH, 0, WIDTH]) drawDimple(ctx, u + offset, y, DIMPLE_RADIUS * stretch, DIMPLE_RADIUS);
    }
  }

  // 2. Normales a partir de las diferencias de altura entre píxeles vecinos
  const heights = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
  const output = ctx.createImageData(WIDTH, HEIGHT);
  const h = (x, y) => heights[(((y + HEIGHT) % HEIGHT) * WIDTH + ((x + WIDTH) % WIDTH)) * 4] / 255;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * BUMP_STRENGTH;
      const dy = (h(x, y + 1) - h(x, y - 1)) * BUMP_STRENGTH;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * WIDTH + x) * 4;
      output.data[i] = ((dx / length) * 0.5 + 0.5) * 255;
      output.data[i + 1] = ((dy / length) * 0.5 + 0.5) * 255;
      output.data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      output.data[i + 3] = 255;
    }
  }
  ctx.putImageData(output, 0, 0);

  const texture = new THREE.CanvasTexture(heightCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace; // es información (normales), no un color
  normalMapCache = texture;
  return texture;
}

// Un hoyuelo: elipse con degradado radial, más oscura (más honda) en el centro
function drawDimple(ctx, x, y, radiusX, radiusY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX / radiusY, 1);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radiusY);
  gradient.addColorStop(0, '#6a6a6a');
  gradient.addColorStop(0.7, '#b8b8b8');
  gradient.addColorStop(1, '#ffffff');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, radiusY, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Dibujo de la bola: blanco con dos líneas finas cruzadas y una banderita a cada lado.
// El color base de cada bola se pone en el material (se multiplica por este blanco).
export function ballPatternTexture(accent = '#e8483b') {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.globalAlpha = 0.85;
  ctx.fillStyle = accent;
  ctx.fillRect(0, HEIGHT / 2 - 2, WIDTH, 4); // ecuador
  ctx.fillRect(WIDTH * 0.25 - 2, 0, 4, HEIGHT); // de polo a polo
  ctx.fillRect(WIDTH * 0.75 - 2, 0, 4, HEIGHT);

  // Banderitas a los dos lados
  for (const u of [0, 0.5]) {
    const x = WIDTH * u + WIDTH * 0.12;
    const y = HEIGHT * 0.36;
    ctx.fillRect(x, y, 3, 26);
    ctx.beginPath();
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + 20, y + 6);
    ctx.lineTo(x + 3, y + 12);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Anillo suave para el suelo (bola lista para golpear): transparente por dentro y por fuera
export function softRingTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.72, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.82, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
