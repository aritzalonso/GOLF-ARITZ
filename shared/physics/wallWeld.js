// Paredes soldadas (prompt 20b, WALL_JOINT_FIX). Sin DOM ni Node.
//
// Las paredes de un hoyo son muchas cajas (un tramo por lado de casilla, postes en las esquinas)
// fusionadas en una malla, pero sin unir: dos tramos seguidos tienen cada uno su propia tapa en la
// unión, y sus vértices están repetidos. Rapier ve entonces el canto de la caja de al lado y, si la
// bola pasa rasante justo por la unión, la empuja según una normal inclinada (medido: a 5° y 5 m/s
// salía a 39° con 6 veces la velocidad hacia fuera).
//
// Aquí:
// 1. se unen los vértices que coinciden (a 0,1 mm);
// 2. se quitan los triángulos sin área y las caras INTERIORES: las que tienen otra cara en el mismo
//    plano mirando al lado contrario por encima (las tapas que se tocan entre dos tramos);
// Con eso las caras de fuera de dos tramos seguidos comparten arista, y FIX_INTERNAL_EDGES (que pone
// courseColliders.js) deja de ver el canto.

const WELD = 1e-4; // m
const PLANE_EPS = 1e-3;

export function weldWallMesh(vertices, indices) {
  // 1. Vértices únicos
  const map = new Map();
  const outVertices = [];
  const remap = new Uint32Array(vertices.length / 3);
  for (let i = 0; i < vertices.length / 3; i++) {
    const x = vertices[i * 3];
    const y = vertices[i * 3 + 1];
    const z = vertices[i * 3 + 2];
    const key = `${Math.round(x / WELD)},${Math.round(y / WELD)},${Math.round(z / WELD)}`;
    let index = map.get(key);
    if (index === undefined) {
      index = outVertices.length / 3;
      map.set(key, index);
      outVertices.push(x, y, z);
    }
    remap[i] = index;
  }
  const P = (i) => [outVertices[i * 3], outVertices[i * 3 + 1], outVertices[i * 3 + 2]];

  // 2. Triángulos con su plano
  const triangles = [];
  for (let k = 0; k < indices.length; k += 3) {
    const a = remap[indices[k]];
    const b = remap[indices[k + 1]];
    const c = remap[indices[k + 2]];
    if (a === b || b === c || a === c) continue;
    const [pa, pb, pc] = [P(a), P(b), P(c)];
    const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const v = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-9) continue;
    n[0] /= len;
    n[1] /= len;
    n[2] /= len;
    const d = n[0] * pa[0] + n[1] * pa[1] + n[2] * pa[2];
    const centroid = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
    triangles.push({ a, b, c, n, d, centroid, pts: [pa, pb, pc] });
  }

  // Agrupados por plano sin signo (la cara y su contraria caen en el mismo grupo)
  const groups = new Map();
  for (const t of triangles) {
    const flip = t.n[0] < -1e-6 || (Math.abs(t.n[0]) <= 1e-6 && (t.n[1] < -1e-6 || (Math.abs(t.n[1]) <= 1e-6 && t.n[2] < 0)));
    const s = flip ? -1 : 1;
    const key = `${Math.round((t.n[0] * s) / 0.01)},${Math.round((t.n[1] * s) / 0.01)},${Math.round((t.n[2] * s) / 0.01)},${Math.round((t.d * s) / PLANE_EPS)}`;
    t.side = s;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  for (const group of groups.values()) {
    const up = group.filter((t) => t.side > 0);
    const down = group.filter((t) => t.side < 0);
    if (up.length === 0 || down.length === 0) continue;
    for (const t of up) if (down.some((o) => inside(t.centroid, o))) t.internal = true;
    for (const t of down) if (up.some((o) => inside(t.centroid, o))) t.internal = true;
  }

  const outIndices = [];
  for (const t of triangles) if (!t.internal) outIndices.push(t.a, t.b, t.c);
  return { vertices: new Float32Array(outVertices), indices: new Uint32Array(outIndices) };
}

// ¿Está el punto p (en el plano del triángulo) dentro del triángulo t? (con un margen mínimo)
function inside(p, t) {
  const [a, b, c] = t.pts;
  const n = t.n;
  const edge = (p0, p1) => {
    const e = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const w = [p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]];
    const cr = [e[1] * w[2] - e[2] * w[1], e[2] * w[0] - e[0] * w[2], e[0] * w[1] - e[1] * w[0]];
    return cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2];
  };
  const margin = -1e-6;
  return edge(a, b) >= margin && edge(b, c) >= margin && edge(c, a) >= margin;
}
