/**
 * Computes a numeric aggregate for a column over the provided rows.
 * @param {Array<object>} rows
 * @param {string} field
 * @param {'sum'|'avg'|'min'|'max'} type
 * @returns {number|null}
 */
export function computeColumnSummary(rows, field, type) {
  const values = rows
    .map((row) => row?.[field])
    .filter((value) => typeof value === 'number' && Number.isFinite(value));
  if (!values.length) return null;
  switch (type) {
    case 'sum':
      return values.reduce((acc, value) => acc + value, 0);
    case 'avg':
      return values.reduce((acc, value) => acc + value, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    default:
      return null;
  }
}

/**
 * Resolves the summary value for a column (built-in aggregate, custom fn, or renderer).
 * @param {object} column
 * @param {Array<object>} rows
 * @param {object} [options]
 * @param {Function} [options.summaryRenderer]
 * @returns {string|number|null}
 */
export function resolveSummaryValue(column, rows, { summaryRenderer } = {}) {
  const summaryType = column?.summary;
  let value = null;
  if (typeof summaryType === 'function') {
    value = summaryType({ rows, field: column.field, column });
  } else if (typeof summaryType === 'string') {
    value = computeColumnSummary(rows, column.field, summaryType);
  }
  if (typeof summaryRenderer === 'function') {
    return summaryRenderer({ rows, field: column.field, column, value });
  }
  if (typeof column?.summaryRenderer === 'function') {
    return column.summaryRenderer({ rows, field: column.field, column, value });
  }
  return value;
}
