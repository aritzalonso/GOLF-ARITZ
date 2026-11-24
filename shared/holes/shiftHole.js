// Mover un hoyo entero dx, dz casillas (prompt 24). Lo usa la prueba de desplazamiento (npm run test:shift):
// el MISMO hoyo en otro sitio del mundo tiene que jugarse igual.
//
// Se mueven las piezas, los obstáculos, la decoración, la cámara de la presentación y las rutas de prueba
// (objetivos en casillas y zonas de los saltos). El hoyo movido lleva:
//   - otro id (las herramientas guardan los recorridos construidos por id);
//   - `semilla`: el id original, para que la isla y los soportes salgan con la misma semilla;
//   - `desplazamiento`: las casillas movidas, para que buildCourse calcule el ruido de la isla y de las rocas en el
//     sitio original (si no, serían otras colinas y otras rocas: ya no sería el mismo hoyo).

const moveXZ = (item, dx, dz) => ({ ...item, x: item.x + dx, z: item.z + dz });

function moveDecoration(item, dx, dz) {
  const moved = moveXZ(item, dx, dz);
  if (Array.isArray(item.puntos)) moved.puntos = item.puntos.map((p) => moveXZ(p, dx, dz));
  for (const k of ['x0', 'x1']) if (typeof item[k] === 'number') moved[k] = item[k] + dx;
  for (const k of ['z0', 'z1']) if (typeof item[k] === 'number') moved[k] = item[k] + dz;
  return moved;
}

function moveShot(shot, dx, dz) {
  const moved = { ...shot };
  if (shot.objetivo && typeof shot.objetivo === 'object') moved.objetivo = moveXZ(shot.objetivo, dx, dz);
  if (shot.salto?.zona) {
    const z = shot.salto.zona;
    moved.salto = { ...shot.salto, zona: { ...z, x0: z.x0 + dx, x1: z.x1 + dx, z0: z.z0 + dz, z1: z.z1 + dz } };
  }
  return moved;
}

export function shiftHole(data, dx, dz = 0) {
  const list = (items, fn) => (items ? items.map((item) => fn(item, dx, dz)) : items);
  const routes = {};
  for (const key of ['rutaPrueba', 'rutaAtajo', 'rutaAlternativa']) if (data[key]) routes[key] = list(data[key], moveShot);
  return {
    ...data,
    ...routes,
    id: `${data.id}@${dx},${dz}`,
    semilla: data.semilla ?? data.id,
    desplazamiento: { x: (data.desplazamiento?.x ?? 0) + dx, z: (data.desplazamiento?.z ?? 0) + dz },
    piezas: list(data.piezas, moveXZ),
    obstaculos: list(data.obstaculos, moveXZ),
    decoracion: list(data.decoracion, moveDecoration),
    camara: list(data.camara, moveXZ),
  };
}
