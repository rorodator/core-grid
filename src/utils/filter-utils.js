/**
 * Indicates whether a filter value is considered "set".
 * - Arrays: non-empty
 * - Objects: at least one non-empty/non-null property
 * - Primitives: not undefined/null/empty string
 * @param {any} value
 * @returns {boolean}
 */
export const hasFilterValue = (value) => {
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (value && typeof value === 'object') {
    return Object.values(value).some(
      (entry) => entry !== undefined && entry !== null && entry !== '' && !(Array.isArray(entry) && entry.length === 0)
    );
  }

  return value !== undefined && value !== null && value !== '';
};

