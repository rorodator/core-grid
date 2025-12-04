const hasStructuredClone = typeof structuredClone === 'function';

/** Indicates whether `value` is a "plain" object (Object.prototype). */
export const isPlainObject = (value) => (
  value !== null &&
  typeof value === 'object' &&
  Object.getPrototypeOf(value) === Object.prototype
);

/**
 * Recursively clones a value (uses structuredClone when available).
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
 * Deep merge (immutability) of plain JS objects.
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

