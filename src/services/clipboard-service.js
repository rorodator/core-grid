/**
 * Serializes selected rows to TSV for clipboard export.
 * @param {Array<object>} rows
 * @param {Array<object>} columns
 * @returns {string}
 */
export function rowsToTsv(rows, columns) {
  const dataColumns = columns.filter((column) => column.field && !column.feature);
  const header = dataColumns.map((column) => column.headerName || column.field).join('\t');
  const body = rows.map((row) =>
    dataColumns.map((column) => stringifyClipboardValue(row[column.field])).join('\t')
  ).join('\n');
  return body ? `${header}\n${body}` : header;
}

/**
 * Parses clipboard TSV into a matrix of values.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseClipboardTsv(text = '') {
  return String(text)
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split('\t'));
}

/**
 * @param {any} value
 * @returns {string}
 */
export function stringifyClipboardValue(value) {
  if (value == null) return '';
  return String(value).replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
}
