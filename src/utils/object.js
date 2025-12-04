const hasStructuredClone = typeof structuredClone === 'function';

/** Indique si `value` est un objet “pur” (Object.prototype). */
export const isPlainObject = (value) => (
  value !== null &&
  typeof value === 'object' &&
  Object.getPrototypeOf(value) === Object.prototype
);

/**
 * Clone récursivement une valeur (utilise structuredClone si dispo).
 * @param {any} value
 * @returns {any}
 */
export const cloneValue = (value) => {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (hasStructuredClone) {
    return structuredClone(value);
  }
  return Array.isArray(value)
    ? value.map((item) => cloneValue(item))
    : Object.fromEntries(Object.entries(value).map(([key, val]) => [key, cloneValue(val)]));
};

/**
 * Fusion profonde (immutabilité) d’objets JS simples.
 * @param {object} base
 * @param {object} override
 * @returns {object}
 */
export const deepMerge = (base = {}, override = {}) => {
  const result = { ...base };
  Object.keys(override || {}).forEach((key) => {
    const baseValue = base[key];
    const overrideValue = override[key];
    if (isPlainObject(baseValue) && isPlainObject(overrideValue)) {
      result[key] = deepMerge(baseValue, overrideValue);
      return;
    }
    if (Array.isArray(overrideValue)) {
      result[key] = overrideValue.slice();
      return;
    }
    result[key] = overrideValue;
  });
  return result;
};

