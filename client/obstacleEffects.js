// Efectos visuales de los obstáculos (solo en el cliente, no cambian la física):
// - flechas del acelerador y cinta que se desplazan;
// - líneas de viento del ventilador (solo cuando está encendido);
// - la seta y el trampolín se "aplastan" al recibir su evento;
// - el disco del portal late y destella al cruzarlo;
// - el cañón apunta mientras la bola está dentro, retrocede y echa humo al disparar;
// - salpicaduras en el agua.
// Todo se calcula con el tiempo del hoyo t (el mismo instante que se dibuja) y con los eventos
// 'obstaculo', que traen su t: un efecto empieza cuando el dibujo llega a ese instante.

import * as THREE from 'three';
import { fanIsOn } from '@shared/obstacles/types/ventilador.js';
import { aimDirection, ARM_TAGS } from '@shared/obstacles/types/canon.js';

const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(u, 0), 1));

// view: lo que devuelve createObstaclesView (sus "views": un grupo por cuerpo)
export function createObstacleEffects({ root, obstacles, view }) {
  const handlers = new Map(); // id del obstáculo → { update(t), onEvent(e) }
  for (const obstacle of obstacles) {
    const bodies = new Map(view.views.filter((v) => v.obstacle === obstacle).map((v) => [v.name, v]));
    const factory = FACTORIES[obstacle.tipo];
    if (factory) handlers.set(obstacle.id, factory(obstacle, bodies));
  }
  const splashes = createSplashes(root);

  return {
    update(t) {
      for (const handler of handlers.values()) handler.update?.(t);
      splashes.update(t);
    },
    onEvent(event) {
      if (event.tipo === 'agua') splashes.add(event);
      handlers.get(event.obstaculo)?.onEvent?.(event);
      // El portal de salida también destella
      if (event.tipo === 'teletransporte') {
        const from = obstacles.find((o) => o.id === event.obstaculo);
        const to = obstacles.find((o) => o.params.nombre && o.params.nombre === from?.params.destino);
        if (to) handlers.get(to.id)?.onEvent?.(event);
      }
    },
  };
}

const FACTORIES = {
  acelerador(obstacle, bodies) {
    const map = bodies.get('placa').meshes.get('flechas').material.map;
    map.repeat.set(1, Math.max(1, Math.round(obstacle.params.largo / 0.6)));
    return { update: (t) => (map.offset.y = -((t * 1.5) % 1)) };
  },

  cinta(obstacle, bodies) {
    // La corriente (prompt 22a) avanza igual que la cinta; su textura cubre 1,5 m de río
    const meshes = bodies.get('cinta').meshes;
    const current = meshes.get('corriente');
    const map = (current ?? meshes.get('cinta')).material.map;
    const tile = current ? 1.5 : 0.5; // la textura de la cinta cubre 50 cm
    map.repeat.set(current ? obstacle.params.ancho / tile : 1, obstacle.params.largo / tile);
    return { update: (t) => (map.offset.y = -((t * obstacle.params.velocidadCinta) / tile) % 1) };
  },

  ventilador(obstacle, bodies) {
    // Líneas de viento: palitos blancos que avanzan por la zona de viento
    const p = obstacle.params;
    const count = 14;
    const streaks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.012, 0.012, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }),
      count,
    );
    streaks.frustumCulled = false;
    bodies.get('carcasa').object.add(streaks);
    const seeds = Array.from({ length: count }, (_, i) => ({ x: ((i * 0.618) % 1) - 0.5, y: 0.12 + ((i * 0.37) % 1) * 0.45, phase: (i * 0.29) % 1 }));
    const matrix = new THREE.Matrix4();
    return {
      update(t) {
        streaks.visible = fanIsOn(p, t);
        if (!streaks.visible) return;
        seeds.forEach((s, i) => {
          const u = (s.phase + t * (2.5 / p.alcance)) % 1; // recorren el alcance en ~1/2,5 s por metro
          matrix.makeTranslation(s.x * p.ancho, s.y, -0.12 - u * p.alcance);
          streaks.setMatrixAt(i, matrix);
        });
        streaks.instanceMatrix.needsUpdate = true;
      },
    };
  },

  seta(obstacle, bodies) {
    const parts = ['sombrero', 'lunares'].map((tag) => bodies.get('seta').meshes.get(tag));
    let start = -Infinity;
    return {
      onEvent: (e) => (start = e.t),
      update(t) {
        const u = (t - start) / 0.18;
        const squash = u >= 0 && u <= 1 ? 1 - 0.3 * Math.sin(Math.PI * u) : 1;
        for (const mesh of parts) mesh.scale.set(2 - squash, squash, 2 - squash);
      },
    };
  },

  trampolin(obstacle, bodies) {
    const pad = bodies.get('placa').meshes.get('trampolin');
    let start = -Infinity;
    return {
      onEvent: (e) => (start = e.t),
      update(t) {
        const u = (t - start) / 0.3;
        pad.position.y = u >= 0 && u <= 1 ? -0.004 + 0.02 * Math.sin(Math.PI * u) : 0;
      },
    };
  },

  teletransporte(obstacle, bodies) {
    const disk = bodies.get('portal').meshes.get('portal');
    let flash = -Infinity;
    return {
      onEvent: (e) => (flash = e.t),
      update(t) {
        const u = (t - flash) / 0.5;
        const boost = u >= 0 && u <= 1 ? 1 - u : 0;
        disk.material.opacity = 0.45 + 0.12 * Math.sin(t * 3) + 0.45 * boost;
        disk.scale.setScalar(1 + 0.04 * Math.sin(t * 2.2) + 0.15 * boost);
      },
    };
  },

  canon(obstacle, bodies) {
    const p = obstacle.params;
    if (p.aspecto === 'catapulta') return catapultEffect(p, bodies.get('tubo'));
    const barrel = bodies.get('tubo').object;
    const d = aimDirection(p);
    const back = new THREE.Vector3(-d.x, -d.y, -d.z);
    const up = new THREE.Vector3(0, 1, 0);
    const wiggle = new THREE.Quaternion();
    let captured = -Infinity;
    let fired = -Infinity;
    const smoke = Array.from({ length: 6 }, () => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xeeeeee, transparent: true, depthWrite: false }));
      puff.visible = false;
      barrel.add(puff);
      return puff;
    });
    return {
      onEvent(e) {
        if (e.accion === 'captura') captured = e.t;
        if (e.accion === 'disparo') fired = e.t;
      },
      update(t) {
        // Apuntar: mientras la bola está dentro, el cañón se gira desde un lado hasta su sitio
        const aiming = (t - captured) / p.espera;
        const angle = aiming >= 0 && aiming < 1 ? 0.7 * (1 - ease(aiming)) * Math.cos(aiming * 9) : 0;
        wiggle.setFromAxisAngle(up, angle);
        // Disparo: retrocede y vuelve; el humo sale por la punta, crece y se desvanece
        const recoil = (t - fired) / 0.35;
        const push = recoil >= 0 && recoil <= 1 ? 0.14 * (1 - recoil) : 0;
        for (const child of barrel.children) {
          if (smoke.includes(child)) continue;
          child.quaternion.copy(wiggle);
          child.position.copy(back).multiplyScalar(push);
        }
        const puffing = (t - fired) / 0.9;
        smoke.forEach((puff, i) => {
          puff.visible = puffing >= 0 && puffing <= 1;
          if (!puff.visible) return;
          const k = 0.95 + i * 0.12 + puffing * (0.4 + i * 0.05);
          puff.position.set(d.x * k, d.y * k + puffing * 0.3, d.z * k);
          puff.scale.setScalar(0.6 + puffing * (1.2 + i * 0.2));
          puff.material.opacity = 0.7 * (1 - puffing);
        });
      },
    };
  },
};

// Catapulta (prompt 15, aspecto del cañón): el brazo gira alrededor del eje (horizontal y
// perpendicular al disparo). Al atrapar la bola se carga hacia atrás (tumbado), y al disparar se
// suelta de golpe: pasa un poco de su sitio (rebote) y vuelve. Mismo disparo que el cañón.
const COCKED = -1.25; // radianes: brazo cargado (hacia atrás)
function catapultEffect(p, tubo) {
  const d = aimDirection(p);
  const axle = new THREE.Vector3(d.z, 0, -d.x).normalize();
  const arm = [...tubo.meshes].filter(([tag]) => ARM_TAGS.includes(tag)).map(([, mesh]) => mesh);
  const turn = new THREE.Quaternion();
  let captured = -Infinity;
  let fired = -Infinity;
  return {
    onEvent(e) {
      if (e.accion === 'captura') captured = e.t;
      if (e.accion === 'disparo') fired = e.t;
    },
    update(t) {
      let angle = 0;
      const loading = (t - captured) / Math.min(0.6, p.espera);
      const release = (t - fired) / 0.5;
      if (fired < captured && loading >= 0) angle = COCKED * ease(loading); // cargando y cargada
      else if (release >= 0 && release < 1) {
        // Suelta: de cargada a +0,25 rad (se pasa) en el primer 20 %, y vuelve a 0 botando
        angle = release < 0.2 ? COCKED + (0.25 - COCKED) * (release / 0.2) : 0.25 * Math.cos(((release - 0.2) / 0.8) * Math.PI * 2.5) * (1 - release);
      }
      turn.setFromAxisAngle(axle, angle);
      for (const mesh of arm) mesh.quaternion.copy(turn);
    },
  };
}

// Salpicaduras en el agua: un anillo que se abre y unas gotas que saltan
function createSplashes(root) {
  const active = [];
  const ringGeometry = new THREE.RingGeometry(0.12, 0.16, 24).rotateX(-Math.PI / 2);
  const dropGeometry = new THREE.SphereGeometry(0.03, 6, 4);
  return {
    add(event) {
      const group = new THREE.Group();
      group.position.set(event.position.x, event.position.y - 0.1, event.position.z); // a la altura del agua
      const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      group.add(ring);
      const big = event.accion === 'hundida';
      const drops = Array.from({ length: big ? 12 : 7 }, (_, i) => {
        const drop = new THREE.Mesh(dropGeometry, ring.material);
        const angle = (i / (big ? 12 : 7)) * Math.PI * 2;
        drop.userData.v = { x: Math.cos(angle) * 0.8, y: big ? 2.6 : 1.6, z: Math.sin(angle) * 0.8 };
        group.add(drop);
        return drop;
      });
      root.add(group);
      active.push({ group, ring, drops, start: event.t, big });
    },
    update(t) {
      for (let i = active.length - 1; i >= 0; i--) {
        const splash = active[i];
        const age = t - splash.start;
        splash.group.visible = age >= 0;
        if (age < 0) continue;
        if (age > 0.8) {
          root.remove(splash.group);
          splash.ring.material.dispose();
          active.splice(i, 1);
          continue;
        }
        splash.ring.scale.setScalar(1 + age * (splash.big ? 9 : 6));
        splash.ring.material.opacity = 0.9 * (1 - age / 0.8);
        for (const drop of splash.drops) {
          const { x, y, z } = drop.userData.v;
          drop.position.set(x * age, Math.max(0, y * age - 4.9 * age * age), z * age);
        }
      }
    },
  };
}
