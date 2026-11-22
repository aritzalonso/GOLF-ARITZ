// Tabla de medidas del rebote (prompt 20b). Sin DOM ni Node: la usan `npm run check:bounce` y el
// servidor (F1 → Rebote → "Mostrar tabla", en un hilo aparte).
//
// measureBounceTable(RAPIER, { lab, castillo, labData, castilloData }, params)
//     → { preset, sections: [{ title, header, rows }] }
//   lab / castillo: buildCourse(lab.js) y buildCourse(labCastillo.js); labData / castilloData: los datos
//   de esos hoyos (sus puntos del laboratorio); params: los de la física (se copian a un mundo nuevo).
//   Cada fila: { cells: [...], ref: 'referencia real', far: true si se aleja de la referencia }
// formatBounceTable(tabla) → texto con columnas, para la consola o el panel.
//
// Dónde se mide: la pista larga del laboratorio, cuya pared oeste tiene la cara en x = −1, con
// tramos de 2 m (una unión cada 2 m: z = −5 es una unión, z = −6 el centro de un tramo); la esquina
// NE de la zona de paredes (caras x = 23 y z = −9); la curva de x = 68; la plataforma de caídas y
// los tablones del laboratorio del castillo; y el hoyo del laboratorio.
//
// Referencias reales (una bola de golf): contra una superficie dura conserva ~60 % de la velocidad
// que lleva hacia ella; la parte paralela se conserva casi entera (poco rozamiento). Así, a un ángulo
// θ con la pared sale a atan(0,6 · tan θ) (más plano que en un espejo).

import { BALL_RADIUS as R } from '../constants.js';
import { createPhysics } from './createPhysics.js';
import { currentBouncePreset, BOUNCE_PRESETS } from './bouncePresets.js';

const DT_STEPS = 600; // pasos como mucho por tiro (5 s)
const WALL_X = -1; // cara de la pared oeste de la pista
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const H = (v) => Math.hypot(v.x, v.z);
const pct = (v) => `${Math.round(v * 100)} %`;
const cm = (v) => `${(v * 100).toFixed(1)} cm`;
const ang = (v) => `${v.toFixed(1)}°`;

// Velocidad angular a partir de dos rotaciones seguidas (q1 · q0⁻¹), en rad/s
function omega(q0, q1, dt) {
  const c = { x: -q0.x, y: -q0.y, z: -q0.z, w: q0.w };
  const w = q1.w * c.w - q1.x * c.x - q1.y * c.y - q1.z * c.z;
  const x = q1.w * c.x + q1.x * c.w + q1.y * c.z - q1.z * c.y;
  const y = q1.w * c.y - q1.x * c.z + q1.y * c.w + q1.z * c.x;
  const z = q1.w * c.z + q1.x * c.y - q1.y * c.x + q1.z * c.w;
  const s = Math.sign(w) || 1;
  return { x: (2 * x * s) / dt, y: (2 * y * s) / dt, z: (2 * z * s) / dt };
}
// Desfase entre el giro y la velocidad: 0° = rueda limpio en la dirección en que va
function spinMismatch(w, v) {
  const roll = { x: -w.z * R, z: w.x * R }; // velocidad que daría ese giro rodando por el suelo
  if (H(roll) < 0.05 || H(v) < 0.05) return 0;
  const cos = (roll.x * v.x + roll.z * v.z) / (H(roll) * H(v));
  return deg(Math.acos(Math.max(-1, Math.min(1, cos))));
}

// Un mundo por laboratorio, con los parámetros pedidos; la bola se quita y se pone entre tiro y tiro
export function makeWorld(RAPIER, course, params) {
  const physics = createPhysics(RAPIER, course);
  Object.assign(physics.params, structuredClone(params));
  physics.applyParams();
  const dt = physics.params.PHYSICS_STEP;
  return {
    physics,
    dt,
    // Golpe desde start; onStep(bola, paso) cada paso hasta que devuelva true, se pare o caiga
    shoot(start, dir, speed, onStep) {
      physics.removeBall('b');
      physics.addBall('b', start);
      physics.step(dt * 2);
      physics.hit('b', dir, speed);
      for (let i = 0; i < DT_STEPS; i++) {
        physics.step(dt);
        const ball = physics.getBallState('b');
        if (!ball || onStep(ball, i) || ball.stopped || ball.holed || ball.position.y < course.killY) break;
      }
      return physics.getBallState('b');
    },
    drop(floor, height, onStep) {
      physics.removeBall('b');
      physics.addBall('b', { x: floor.x, y: floor.y + R, z: floor.z });
      physics.dropBall('b', { x: floor.x, y: floor.y + R + height, z: floor.z });
      for (let i = 0; i < DT_STEPS * 2; i++) {
        physics.step(dt);
        const ball = physics.getBallState('b');
        onStep(ball, i);
        if (ball.stopped) break;
      }
    },
  };
}

// Tiro contra la pared oeste de la pista: `angle` con la pared (90 = de frente), llega a la pared
// en z = hitZ tras `run` metros. Mide justo antes y después del choque
export function wallShot(world, angle, speed, hitZ, run = 1) {
  const a = rad(angle);
  const dir = { x: -Math.sin(a), z: -Math.cos(a) };
  const start = { x: Math.min(0.9, WALL_X + R + Math.sin(a) * run), y: R, z: hitZ + Math.cos(a) * run };
  let last = null;
  let hit = null;
  const out = { flips: 0, hop: 0, upSpeed: 0, stuck: 0 };
  world.shoot(start, dir, speed, (ball, i) => {
    const v = ball.velocity;
    const w = omega(ball.previousRotation, ball.rotation, world.dt);
    if (last && last.v.x < -0.02 && v.x >= -0.02 && (hit === null || i < hit + 18)) {
      out.flips++; // cambios de sentido contra la pared en los 0,15 s del choque: más de 1 = doble choque
      if (hit === null) {
        hit = i;
        out.before = last.v;
        out.spinBefore = last.w;
      }
    }
    if (hit !== null) {
      if (i === hit + 2) out.after = { ...v };
      if (i === hit + 12) {
        out.spinAfter = w;
        out.after12 = { ...v };
      }
      if (i === hit + 36) out.after36 = { ...v };
      if (i < hit + 60) {
        out.hop = Math.max(out.hop, ball.position.y - R);
        out.upSpeed = Math.max(out.upSpeed, v.y);
      }
      if (i > hit + 5 && i < hit + 120 && ball.position.x < WALL_X + R + 0.01) out.stuck++;
    }
    last = { v: { ...v }, w };
    return hit !== null && i > hit + 120;
  });
  if (!out.before || !out.after) return null;
  const b = out.before;
  const exitAngle = (v) => deg(Math.atan2(v.x, Math.abs(v.z) || 1e-9));
  return {
    ...out,
    impact: H(b),
    inAngle: deg(Math.atan2(-b.x, Math.abs(b.z) || 1e-9)),
    outAngle: exitAngle(out.after),
    outAngle36: out.after36 ? exitAngle(out.after36) : null,
    keep: H(out.after) / H(b),
    normal: out.after.x / -b.x,
    parallel: Math.abs(b.z) > 0.05 ? Math.abs(out.after.z) / Math.abs(b.z) : null,
    stuckTime: out.stuck * world.dt,
  };
}

export function measureBounceTable(RAPIER, courses, params) {
  const lab = makeWorld(RAPIER, courses.lab, params);
  const castle = makeWorld(RAPIER, courses.castillo, params);
  const S = params.SURFACES;
  const sections = [];

  // --- Caídas ---
  {
    const rows = [];
    const drops = courses.labData.laboratorio.caidas;
    // [nombre, mundo, punto, material, proporción real (rebote real²)]
    const floors = [
      ['césped', lab, drops.cesped, 'cesped', 0.2],
      ['madera', castle, courses.castilloData.laboratorio.caidas.tablones, 'madera', 0.36],
      ['piedra', lab, drops.piedra, 'piedra', 0.56],
      ['goma', lab, drops.goma, 'goma', 0.72],
    ];
    for (const [label, world, floor, material, real] of floors) {
      for (const height of [1, 2]) {
        let air = false;
        let peak = 0;
        const peaks = [];
        world.drop(floor, height, (ball) => {
          const gap = ball.position.y - R - floor.y;
          if (ball.velocity.y > 0.05) {
            air = true;
            peak = Math.max(peak, gap);
          } else if (air && ball.velocity.y <= 0) {
            peaks.push(peak);
            air = false;
            peak = 0;
          }
        });
        const bounces = peaks.filter((p) => p > 0.002);
        const ratios = bounces.map((p, i) => p / (i ? bounces[i - 1] : height));
        const ratio = ratios.length ? ratios.slice(0, 2).reduce((a, b) => a + b, 0) / Math.min(2, ratios.length) : 0;
        rows.push({
          cells: [label, `${height} m`, String(bounces.length), bounces.slice(0, 4).map(cm).join(' · ') || '—', ratio.toFixed(2), (S[material].restitution ** 2).toFixed(2)],
          ref: `~${real.toFixed(2)}`,
          far: Math.abs(ratio - real) > 0.12,
        });
      }
    }
    sections.push({ title: 'Caídas (altura de cada bote; proporción = bote / altura anterior)', header: ['suelo', 'altura', 'botes', 'alturas', 'proporción', 'rebote²'], rows });
  }

  // --- De frente ---
  {
    const rows = [];
    for (const speed of [2, 5, 10]) {
      const r = wallShot(lab, 90, speed, -6, 0.4);
      if (!r) continue;
      rows.push({
        cells: [`${speed} m/s`, `${r.impact.toFixed(2)} m/s`, pct(r.keep), cm(r.hop), `${r.upSpeed.toFixed(2)} m/s`, String(r.flips)],
        ref: '~60 %, sin salto',
        far: Math.abs(r.keep - 0.6) > 0.1 || r.hop > 0.02 || r.flips > 1,
      });
    }
    sections.push({ title: 'Choque de frente contra la pared de madera', header: ['golpe', 'llega a', 'conserva', 'saltito', 'v. hacia arriba', 'choques'], rows });
  }

  // --- En ángulo ---
  {
    const rows = [];
    for (const angle of [15, 30, 45, 60]) {
      const r = wallShot(lab, angle, 5, -6);
      if (!r) continue;
      const real = deg(Math.atan(0.6 * Math.tan(rad(angle))));
      const spin = `${H({ x: r.spinBefore.x, z: r.spinBefore.z }).toFixed(0)} → ${H({ x: r.spinAfter.x, z: r.spinAfter.z }).toFixed(0)} rad/s (desfase ${spinMismatch(r.spinAfter, r.after12).toFixed(0)}°)`;
      rows.push({
        cells: [`${angle}°`, ang(r.outAngle), r.outAngle36 === null ? '—' : ang(r.outAngle36), pct(r.normal), r.parallel === null ? '—' : pct(r.parallel), pct(r.keep), spin],
        ref: `sale a ${ang(real)} (espejo ${angle}°)`,
        far: Math.abs(r.outAngle - real) > 6 || (r.outAngle36 !== null && Math.abs(r.outAngle36 - r.outAngle) > 6),
      });
    }
    sections.push({
      title: 'Choque en ángulo contra la pared (5 m/s, centro de un tramo)',
      header: ['ángulo', 'sale', 'a los 0,3 s', 'normal', 'paralela', 'conserva', 'giro antes → después'],
      rows,
    });
  }

  // --- Rasantes: centro de un tramo y unión ---
  {
    const rows = [];
    for (const [where, hitZ] of [['centro', -6], ['unión', -5]]) {
      for (const [angle, speed] of [[5, 3], [5, 5], [10, 5], [15, 8]]) {
        const r = wallShot(lab, angle, speed, hitZ);
        if (!r) continue;
        const real = deg(Math.atan(0.6 * Math.tan(rad(angle))));
        const what = r.stuckTime > 0.1 ? `se pega ${r.stuckTime.toFixed(2)} s` : r.normal > 1.3 ? 'empujón' : 'rebota';
        rows.push({
          cells: [where, `${angle}°`, `${speed} m/s`, ang(r.outAngle), pct(r.normal), what],
          ref: `sale a ${ang(real)}, normal ~60 %`,
          far: r.stuckTime > 0.1 || r.normal > 1.3 || Math.abs(r.outAngle - real) > 6,
        });
      }
    }
    sections.push({ title: 'Casi paralela a la pared (rasante)', header: ['dónde', 'ángulo', 'golpe', 'sale', 'normal', 'qué hace'], rows });
  }

  // --- Esquina ---
  {
    const rows = [];
    for (const speed of [3, 6]) {
      // Mide 0,1 s después de haber rebotado en las dos paredes (x y z cambian de sentido)
      let v = null;
      let both = null;
      let last = null;
      lab.shoot({ x: 21.5, y: R, z: -7.5 }, { x: Math.SQRT1_2, z: -Math.SQRT1_2 }, speed, (ball, i) => {
        const vel = ball.velocity;
        if (last && both === null && vel.x < 0 && vel.z > 0) both = i;
        if (both !== null && i === both + 12) v = { ...vel };
        last = { ...vel };
        return v !== null;
      });
      if (!v) {
        rows.push({ cells: [`${speed} m/s`, 'no llega a la esquina', '—'], ref: 'vuelve a −135°', far: true });
        continue;
      }
      const heading = deg(Math.atan2(-v.z, v.x));
      rows.push({ cells: [`${speed} m/s`, ang(heading), pct(H(v) / speed)], ref: 'vuelve a −135°', far: Math.abs(heading + 135) > 5 });
    }
    sections.push({ title: 'Dos choques seguidos en una esquina (45°)', header: ['golpe', 'rumbo al salir', 'conserva'], rows });
  }

  // --- Pared curva ---
  {
    const rows = [];
    const p = courses.labData.laboratorio.puntos.curva;
    for (const speed of [4, 6]) {
      let hop = 0;
      let exit = null;
      // Por el lado de fuera (a 0,4 m de la pared de fuera), justo antes de entrar en la curva
      lab.shoot({ x: p.x - 0.6, y: p.y + R, z: p.z - 2.8 }, { x: 0, z: -1 }, speed, (ball) => {
        hop = Math.max(hop, ball.position.y - R - p.y);
        if (!exit && ball.position.x > p.x + 1.4) exit = { ...ball.velocity };
        return Boolean(exit);
      });
      if (!exit) {
        rows.push({ cells: [`${speed} m/s`, 'no sale de la curva', '—', cm(hop)], ref: 'sale hacia el este', far: true });
        continue;
      }
      const heading = deg(Math.atan2(-exit.z, exit.x));
      rows.push({ cells: [`${speed} m/s`, ang(heading), pct(H(exit) / speed), cm(hop)], ref: 'sale hacia el este (0°), sin salto', far: Math.abs(heading) > 20 || hop > 0.02 });
    }
    sections.push({ title: 'Pared curva (curva normal, entrando por el lado de fuera)', header: ['golpe', 'sale con rumbo', 'conserva', 'saltito'], rows });
  }

  // --- Borde de la copa ---
  {
    const rows = [];
    const hole = courses.lab.hole.position;
    for (const offset of [0.12, 0.18]) {
      for (const speed of [2, 3]) {
        let hop = 0;
        let dip = 0;
        const end = lab.shoot({ x: hole.x + offset, y: hole.y + R, z: hole.z + 1 }, { x: 0, z: -1 }, speed, (ball) => {
          if (Math.abs(ball.position.z - hole.z) < 0.4) {
            hop = Math.max(hop, ball.position.y - R - hole.y);
            dip = Math.min(dip, ball.position.y - R - hole.y);
          }
          return ball.position.z < hole.z - 1.5;
        });
        const holed = end?.holed;
        const turn = !end || holed ? '—' : ang(deg(Math.atan2(end.position.x - hole.x - offset, -(end.position.z - hole.z - 1))));
        rows.push({ cells: [`${offset} m`, `${speed} m/s`, holed ? 'EMBOCA' : 'pasa', turn, cm(hop), cm(-dip)], ref: 'se desvía o entra; sin salto', far: hop > 0.03 });
      }
    }
    sections.push({ title: 'Rebote en el borde de la copa (pasa a un lado del centro)', header: ['a', 'golpe', 'qué hace', 'desvío', 'sube', 'se hunde'], rows });
  }

  lab.physics.dispose();
  castle.physics.dispose();
  const preset = currentBouncePreset(params);
  return { preset: preset ? BOUNCE_PRESETS[preset].nombre : 'a mano', sections };
}

export function formatBounceTable(table) {
  const lines = [`Rebote — preset: ${table.preset}   (◀ = se aleja de la referencia real)`];
  for (const section of table.sections) {
    lines.push('', section.title);
    const header = [...section.header, 'referencia real'];
    const all = [header, ...section.rows.map((r) => [...r.cells, r.ref])];
    const widths = header.map((_, i) => Math.max(...all.map((row) => String(row[i] ?? '').length)));
    const fmt = (row) => '  ' + row.map((c, i) => String(c ?? '').padEnd(widths[i])).join('  ');
    lines.push(fmt(header));
    for (const r of section.rows) lines.push(fmt([...r.cells, r.ref]) + (r.far ? '  ◀' : ''));
  }
  return lines.join('\n');
}
