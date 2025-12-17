/**
 * Adds or removes a value from a Set depending on `enabled`.
 * @param {Set<any>} set
 * @param {any} value
 * @param {boolean} enabled
 */
export const toggleValueInSet = (set, value, enabled) => {
  if (enabled) {
    set.add(value);
  } else {
    set.delete(value);
  }
};

/** Indicates whether a value is present in a Set. */
export const isValueSelected = (set, value) => set.has(value);

