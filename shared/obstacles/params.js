// Validación de los parámetros de un obstáculo.
//
// Cada tipo describe sus parámetros con un "esquema":
//   { nombre: { default, min?, max?, integer?, options?, sides?, vector? } }
// - número: se comprueba que sea un número y que esté entre min y max (si no, se avisa y se
//   usa el límite o el valor por defecto);
// - string: un texto (por ejemplo el nombre de un portal);
// - options: el valor tiene que ser uno de la lista;
// - sides: lista de lados ('N', 'E', 'S', 'O');
// - vector: objeto con números (por ejemplo { x, z, nivel }); los que falten valen lo del default.

const SIDES = ['N', 'E', 'S', 'O'];

// raw: datos del obstáculo en el hoyo; label: texto para los avisos ("molino (x=2, z=-3)")
export function resolveParams(schema, raw, warn, label) {
  const params = {};
  for (const [name, spec] of Object.entries(schema)) {
    const value = raw[name];
    params[name] = value === undefined ? structuredClone(spec.default) : checkValue(name, spec, value, warn, label);
  }
  return params;
}

function checkValue(name, spec, value, warn, label) {
  const fallback = structuredClone(spec.default);
  const complain = (problem, used) => {
    warn(`${label}: '${name}' ${problem}; se usa ${JSON.stringify(used)}`);
    return used;
  };

  if (spec.string) {
    return typeof value === 'string' ? value : complain('tiene que ser un texto', fallback);
  }
  if (spec.options) {
    return spec.options.includes(value) ? value : complain(`vale ${JSON.stringify(value)}, que no es ninguno de ${spec.options.join(' / ')}`, fallback);
  }
  if (spec.sides) {
    if (!Array.isArray(value)) return complain('tiene que ser una lista de lados', fallback);
    const valid = value.filter((side) => SIDES.includes(side));
    if (valid.length !== value.length) complain(`tiene lados no válidos (usa ${SIDES.join(', ')})`, valid);
    return valid;
  }
  if (spec.vector) {
    if (typeof value !== 'object' || value === null) return complain('tiene que ser un objeto', fallback);
    const result = { ...fallback };
    for (const key of Object.keys(fallback)) {
      if (value[key] === undefined) continue;
      if (Number.isFinite(value[key])) result[key] = value[key];
      else complain(`.${key} no es un número`, fallback[key]);
    }
    return result;
  }

  // Número
  if (typeof value !== 'number' || !Number.isFinite(value)) return complain('no es un número', fallback);
  let number = spec.integer ? Math.round(value) : value;
  if (spec.min !== undefined && number < spec.min) number = complain(`${value} es menor que el mínimo (${spec.min})`, spec.min);
  else if (spec.max !== undefined && number > spec.max) number = complain(`${value} es mayor que el máximo (${spec.max})`, spec.max);
  return number;
}
