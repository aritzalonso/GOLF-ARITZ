// Búfer de instantáneas e interpolación.
//
// El servidor manda dónde están las bolas unas 60 veces por segundo. En vez de dibujar la última
// que ha llegado (se vería a saltitos), dibujamos un poco en el pasado (INTERP_DELAY) y
// calculamos la posición entre las dos instantáneas que rodean ese momento:
//   - posición: interpolación lineal (lerp);
//   - rotación: interpolación esférica de cuaterniones (slerp).
// Si falta una instantánea más nueva, se mantiene la última.
// Si el contador de teletransportes (tp) cambia, la bola salta sin interpolar.

import * as THREE from 'three';

const KEEP_MS = 1000; // cuánto historial se guarda

export function createSnapshotBuffer() {
  let snapshots = [];

  function push(snapshot) {
    const last = snapshots.at(-1);
    if (last && snapshot.t <= last.t) return; // repetida o fuera de orden
    snapshots.push(snapshot);
    while (snapshots.length > 2 && snapshots[0].t < snapshot.t - KEEP_MS) snapshots.shift();
  }

  // Tiempo del hoyo (s) en el instante renderTime: el de la última instantánea anterior más lo que
  // ha pasado desde ella. Es lo mismo que "inicio del hoyo + reloj compartido", pero se corrige
  // con cada instantánea, así nunca se desincroniza aunque el servidor se atasque un momento.
  // Los obstáculos se dibujan con este tiempo: en el mismo instante que las bolas.
  function holeTimeAt(renderTime) {
    if (snapshots.length === 0) return null;
    let ref = snapshots[0];
    for (const snapshot of snapshots) {
      if (snapshot.t <= renderTime) ref = snapshot;
      else break;
    }
    return Math.max(0, ref.ht + (renderTime - ref.t) / 1000);
  }

  // Estado de cada bola en el instante renderTime (ms, en la hora del servidor).
  // Devuelve un Map id → { id, position, quaternion, parada, embocada, oculta, fantasma, tp }
  function sample(renderTime) {
    const result = new Map();
    if (snapshots.length === 0) return result;

    let older = snapshots[0];
    let newer = null;
    if (renderTime >= snapshots.at(-1).t) {
      older = snapshots.at(-1); // no hay nada más nuevo: se mantiene la última
    } else if (renderTime > snapshots[0].t) {
      for (let i = 0; i < snapshots.length - 1; i++) {
        if (snapshots[i + 1].t > renderTime) {
          older = snapshots[i];
          newer = snapshots[i + 1];
          break;
        }
      }
    }

    const alpha = newer ? (renderTime - older.t) / (newer.t - older.t) : 0;
    const fromList = newer ?? older;
    for (const ball of fromList.bolas) {
      const before = newer ? older.bolas.find((b) => b.id === ball.id) : ball;
      // Sin interpolar si no estaba antes, si está oculta o si ha saltado (teletransporte)
      const jump = !before || before.oculta || ball.oculta || before.tp !== ball.tp;
      const from = jump ? ball : before;
      const to = ball;
      const position = new THREE.Vector3(...from.p).lerp(new THREE.Vector3(...to.p), jump ? 0 : alpha);
      const quaternion = new THREE.Quaternion(...from.q).slerp(new THREE.Quaternion(...to.q), jump ? 0 : alpha);
      // El estado (parada, embocada…) es el de la instantánea anterior, salvo si ha saltado
      result.set(ball.id, {
        id: ball.id,
        position,
        quaternion,
        parada: from.parada,
        embocada: from.embocada,
        oculta: from.oculta,
        fantasma: Boolean(from.fantasma), // prompt 20: aún no choca con otras bolas
        tp: from.tp,
      });
    }
    return result;
  }

  return {
    push,
    sample,
    holeTimeAt,
    reset() {
      snapshots = [];
    },
    get size() {
      return snapshots.length;
    },
  };
}
