// Recetas de las estelas (prompt 25). Funciones PURAS (sin Three.js ni navegador): para un punto de la estela
// dicen su color, su transparencia, su tamaño, su forma y cuánto se desplaza. Las usa effects/trails.js, que sigue
// dibujando todo en UN solo Points (una llamada de dibujo para todas las bolas).
//
//   pointLook(style, point, out) → out = { r, g, b, alpha, size, shape, dx, dy, dz }
//   point = { age (s), life (s), k (0 = el más viejo … 1 = el más nuevo), seed (0–1), time (s), base: { r, g, b } }
//   `base` es el color del jugador (más claro, como la estela de siempre)
//
// Estelas: normal (la de siempre), ninguna, arcoiris, estrellas, fuego, burbujas, hojas, chispas y dorada (premio).

import { SHAPE } from '../effects/pointsMaterial.js';

export const TRAIL_STYLE_IDS = ['normal', 'ninguna', 'arcoiris', 'estrellas', 'fuego', 'burbujas', 'hojas', 'chispas', 'dorada'];

// ¿Esta estela dibuja puntos? ('ninguna' no)
export const trailDraws = (style) => style !== 'ninguna';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;

// HSL (h, s, l en 0–1) a RGB, escrito en out
function hsl(h, s, l, out) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  out.r = f(0);
  out.g = f(8);
  out.b = f(4);
}

function rgbMix(out, a, b, t) {
  out.r = mix(a[0], b[0], t);
  out.g = mix(a[1], b[1], t);
  out.b = mix(a[2], b[2], t);
}

// Cuánto queda de vida (1 → 0) y el "fundido" de siempre: más fuerte en los puntos nuevos
const lifeLeft = (p) => clamp01(1 - p.age / p.life);
const classicFade = (p) => lifeLeft(p) ** 0.7 * (0.4 + 0.6 * p.k);

const FIRE = [[1, 0.95, 0.5], [1, 0.62, 0.1], [0.9, 0.18, 0.05], [0.25, 0.1, 0.08]];
const LEAF_COLORS = [[0.3, 0.75, 0.25], [0.55, 0.85, 0.3], [0.8, 0.55, 0.18], [0.6, 0.35, 0.15]];
const GOLD = [1, 0.82, 0.25];

export function pointLook(style, p, out) {
  out.dx = 0;
  out.dy = 0;
  out.dz = 0;
  out.shape = SHAPE.CIRCLE;
  const fade = classicFade(p);
  const left = lifeLeft(p);
  const t = p.age / p.life;
  switch (style) {
    case 'arcoiris': {
      // El tono cambia a lo largo de la estela (de la bola hacia atrás)
      hsl((p.k * 0.85 + p.time * 0.1) % 1, 0.9, 0.58, out);
      out.alpha = 0.85 * fade;
      out.size = 0.09 + 0.12 * fade;
      break;
    }
    case 'estrellas': {
      out.r = mix(p.base.r, 1, 0.35);
      out.g = mix(p.base.g, 0.95, 0.35);
      out.b = mix(p.base.b, 0.6, 0.35);
      const twinkle = 0.65 + 0.35 * Math.sin(p.time * 18 + p.seed * 40);
      out.alpha = 0.95 * fade * twinkle;
      out.size = 0.1 + 0.12 * fade;
      out.shape = SHAPE.STAR + ((p.seed + p.time * 0.4) % 1) * 0.99;
      out.dy = t * 0.06;
      break;
    }
    case 'fuego': {
      // Amarillo → naranja → rojo → ceniza, y sube
      const f = t * (FIRE.length - 1);
      const i = Math.min(Math.floor(f), FIRE.length - 2);
      rgbMix(out, FIRE[i], FIRE[i + 1], f - i);
      out.alpha = 0.85 * left ** 0.8 * (0.55 + 0.45 * p.k);
      out.size = (0.11 + 0.1 * p.k) * (0.6 + 0.4 * left);
      out.dy = t * 0.3 + p.seed * 0.03;
      out.dx = Math.sin(p.seed * 30 + p.time * 6) * 0.025 * t;
      break;
    }
    case 'burbujas': {
      out.r = mix(p.base.r, 0.85, 0.55);
      out.g = mix(p.base.g, 0.95, 0.55);
      out.b = mix(p.base.b, 1, 0.55);
      out.alpha = 0.9 * left ** 0.6;
      out.size = (0.07 + 0.1 * p.seed) * (0.6 + 0.7 * t);
      out.shape = SHAPE.BUBBLE;
      out.dy = t * 0.28;
      out.dx = Math.sin(p.seed * 20 + p.time * 3) * 0.04 * t;
      out.dz = Math.cos(p.seed * 17 + p.time * 3) * 0.04 * t;
      break;
    }
    case 'hojas': {
      const color = LEAF_COLORS[Math.floor(p.seed * LEAF_COLORS.length) % LEAF_COLORS.length];
      out.r = color[0];
      out.g = color[1];
      out.b = color[2];
      out.alpha = 0.95 * left ** 0.5;
      out.size = 0.13 + 0.06 * p.seed;
      out.shape = SHAPE.LEAF + ((p.seed * 7 + t * 0.8) % 1) * 0.99;
      out.dy = -t * 0.1;
      out.dx = Math.sin(p.seed * 25 + t * 9) * 0.05 * t;
      break;
    }
    case 'chispas': {
      const warm = p.seed > 0.5;
      out.r = 1;
      out.g = warm ? 0.9 : 1;
      out.b = warm ? 0.5 : 0.85;
      out.alpha = (0.55 + 0.45 * Math.sin(p.time * 40 + p.seed * 90) ** 2) * left;
      out.size = 0.035 + 0.04 * p.seed;
      // Saltan hacia los lados y se apagan rápido
      out.dx = (p.seed - 0.5) * 0.35 * t;
      out.dy = (((p.seed * 7) % 1) - 0.3) * 0.25 * t;
      out.dz = (((p.seed * 13) % 1) - 0.5) * 0.35 * t;
      break;
    }
    case 'dorada': {
      out.r = GOLD[0];
      out.g = GOLD[1] + 0.1 * Math.sin(p.time * 12 + p.k * 9);
      out.b = GOLD[2];
      out.alpha = 0.95 * fade;
      out.size = 0.1 + 0.11 * fade;
      out.shape = p.k > 0.55 && p.seed > 0.55 ? SHAPE.STAR + ((p.seed * 3 + p.time * 0.5) % 1) * 0.99 : SHAPE.CIRCLE;
      break;
    }
    case 'normal':
    default: {
      // La de siempre: puntos del color del jugador (más claro, para que se vea sobre el césped)
      out.r = p.base.r;
      out.g = p.base.g;
      out.b = p.base.b;
      out.alpha = 0.8 * fade;
      out.size = 0.08 + 0.12 * fade;
    }
  }
  return out;
}
