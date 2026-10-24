// Materiales: rozamiento y rebote de cada superficie.
//
// Cuando dos colisionadores chocan, Rapier combina sus valores con una regla
// (CoefficientCombineRule). Si cada uno tiene una regla distinta, gana la de valor más alto:
// Average (0) < Min (1) < Multiply (2) < Max (3).
//
// Queremos que mande siempre la superficie, así que la bola lleva:
// - rebote 0 con regla Max      → max(0, rebote de la superficie) = rebote de la superficie
// - rozamiento 1 con Multiply   → 1 × rozamiento de la superficie = rozamiento de la superficie
// y las superficies usan Average. ¡Ojo! Ninguna superficie debe usar Max para el rozamiento:
// ganaría a Multiply y daría max(1, f) = 1.

// Tags del recorrido que tienen física ('base', 'decoracion', 'remate' y 'marcador' son solo
// visuales). 'agua' y 'zona-fuera' aún no los usa ninguna pieza: están preparados para el prompt 13.
export const PHYSICAL_TAGS = ['suelo', 'pared', 'copa', 'terreno', 'agua', 'zona-fuera'];

export function surfaceMaterial(tag, params) {
  switch (tag) {
    case 'suelo':
      return { friction: params.FLOOR_FRICTION, restitution: params.FLOOR_RESTITUTION };
    case 'pared':
      return { friction: params.WALL_FRICTION, restitution: params.WALL_RESTITUTION };
    case 'copa':
      return { friction: params.FLOOR_FRICTION, restitution: params.CUP_RESTITUTION };
    // Zonas de fuera de límites: se comportan como el césped; las reglas sacan la bola al tocarlas
    case 'terreno':
    case 'agua':
    case 'zona-fuera':
      return { friction: params.FLOOR_FRICTION, restitution: params.FLOOR_RESTITUTION };
    default:
      throw new Error(`La superficie "${tag}" no tiene material`);
  }
}

export function applySurfaceMaterial(RAPIER, collider, tag, params) {
  const { friction, restitution } = surfaceMaterial(tag, params);
  collider.setFriction(friction);
  collider.setRestitution(restitution);
  collider.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Average);
  collider.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Average);
}

export function applyBallMaterial(RAPIER, colliderDesc) {
  return colliderDesc
    .setFriction(1)
    .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply)
    .setRestitution(0)
    .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
}
