export const ROW_NUMBER_FIELD = '__core_grid_row_number__';

/**
 * Injects configured feature columns (row numbers, etc.) into the column model.
 * @param {Array<object>} columns
 * @param {object} featureColumns
 * @returns {Array<object>}
 */
export function injectFeatureColumns(columns = [], featureColumns = {}) {
  let next = Array.isArray(columns) ? columns.slice() : [];
  if (featureColumns.rowNumbers?.enabled) {
    const rowNumbers = featureColumns.rowNumbers;
    next = next.filter((column) => column.field !== ROW_NUMBER_FIELD);
    next.unshift({
      field: ROW_NUMBER_FIELD,
      feature: 'rowNumber',
      headerName: rowNumbers.headerName ?? '#',
      width: rowNumbers.width ?? 48,
      pinned: rowNumbers.pinned ?? 'left',
      sortable: false,
      filterable: false,
      enablePinning: false,
      enableColumnDrag: false
    });
  }
  return next;
}

/**
 * @param {object} column
 * @returns {boolean}
 */
export function isFeatureColumn(column) {
  return Boolean(column?.feature);
}
