// Materiales: rozamiento, rebote y rodadura de cada superficie (tabla SURFACES de constants.js).
//
// REBOTE: Rapier rebota en cualquier contacto nuevo, vaya a la velocidad que vaya; no tiene el
// "umbral de rebote" de PhysX (el motor de Unreal). Por eso en Rapier todo lleva rebote 0 y el
// rebote lo aplica ball.js al estilo PhysX: solo si el choque supera BOUNCE_THRESHOLD.
//
// ROZAMIENTO: cuando dos colisionadores chocan, Rapier combina sus valores con una regla
// (CoefficientCombineRule). Si cada uno tiene una regla distinta, gana la de valor más alto:
// Average (0) < Min (1) < Multiply (2) < Max (3).
// - El suelo es UNA sola malla aunque tenga varios materiales (así no hay costuras), así que no
//   puede tener un rozamiento propio: lleva 1 y la bola lleva el rozamiento del material que
//   pisa (ball.js lo cambia en cada paso), con la regla Min → min(material, 1) = material.
// - Paredes y copa llevan el rozamiento de su material → min(suelo que pisa la bola, pared).

// Tags del recorrido que tienen física ('base', 'decoracion', 'remate' y 'marcador' son solo
// visuales). 'agua' es la pieza de agua; 'zona-fuera' aún no la usa ninguna pieza.
export const PHYSICAL_TAGS = ['suelo', 'pared', 'copa', 'terreno', 'agua', 'zona-fuera', 'brasas', 'tubo', 'soporte-roca', 'soporte-madera', 'soporte-muralla'];

// Material de una parte del recorrido. Para el suelo no hay uno fijo (depende de la casilla:
// course.materialAt), así que devuelve null.
export function partMaterial(tag, material) {
  switch (tag) {
    case 'suelo':
      return null;
    case 'pared':
      return material;
    case 'copa':
      return 'copa';
    case 'agua':
      return 'agua';
    case 'tubo':
      return 'tubo';
    // Soportes: la bola solo los toca si se ha salido del recorrido (las reglas la sacan)
    case 'soporte-roca':
    case 'soporte-muralla':
      return 'piedra';
    case 'soporte-madera':
      return 'madera';
    // Fuera de límites: se comportan como el césped; las reglas sacan la bola al tocarlas
    case 'terreno':
    case 'zona-fuera':
    case 'brasas':
      return 'cesped';
    default:
      throw new Error(`La superficie "${tag}" no tiene material`);
  }
}

// material: nombre del material de la parte, o null para el suelo
// wall (prompt 20b): es una pared del recorrido → WALL_FRICTION, si no es −1, manda sobre el material
export function applySurfaceMaterial(RAPIER, collider, material, params, wall = false) {
  const wallFriction = wall && params.WALL_FRICTION >= 0 ? params.WALL_FRICTION : null;
  collider.setFriction(wallFriction ?? (material ? params.SURFACES[material].friction : 1));
  collider.setRestitution(0);
  collider.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Average);
  collider.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Average);
}

export function applyBallMaterial(RAPIER, colliderDesc, friction) {
  return colliderDesc
    .setFriction(friction)
    .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
    .setRestitution(0)
    .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Average);
}
