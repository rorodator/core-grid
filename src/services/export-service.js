import * as XLSX from 'xlsx';

const DEFAULT_FILENAME = 'core-grid-export';

const triggerDownload = (blob, filename) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
};

/**
 * Builds a JSON dataset from visible rows and columns.
 * @param {Array<object>} rows
 * @param {Array<object>} columns
 * @param {{ visibleColumnsOnly?: boolean }} options
 * @returns {Array<object>}
 */
const isExportActive = (column) => {
  // New API: column.export.active (default true)
  if (column && column.export && typeof column.export.active !== 'undefined') {
    return column.export.active !== false;
  }
  // Back-compat: column.exportable === false disables export
  if (column && column.exportable === false) return false;
  return true;
};

// Built-in default renderers (opt-in per column via column.export.type)
const defaultExportRenderers = {
  text: ({ value }) => (value == null ? '' : String(value)),
  number: ({ value, column }) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    const decimals = column.export?.decimals ?? column.export?.options?.decimals;
    return typeof decimals === 'number' ? n.toFixed(decimals) : String(n);
  },
  integer: ({ value }) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return String(Math.round(n));
  },
  currency: ({ value, column }) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    const symbol = column.export?.currency ?? column.export?.options?.currency ?? '€';
    const decimals = column.export?.decimals ?? column.export?.options?.decimals ?? 2;
    return `${symbol}${n.toFixed(decimals)}`;
  },
  percent: ({ value, column }) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    const scale = column.export?.scale ?? column.export?.options?.scale; // 'fraction'|'percent'
    const decimals = column.export?.decimals ?? column.export?.options?.decimals ?? 2;
    const num = scale === 'fraction' ? n * 100 : n;
    return `${num.toFixed(decimals)}%`;
  },
  boolean: ({ value, column }) => {
    const yes = column.export?.options?.yes ?? 'true';
    const no = column.export?.options?.no ?? 'false';
    return value ? yes : no;
  },
  date: ({ value }) => {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    // YYYY-MM-DD
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  },
  datetime: ({ value }) => {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }
};

const buildDataset = (rows, columns, { visibleColumnsOnly }) => {
  const usableColumns = (visibleColumnsOnly
    ? columns.filter((col) => col.hidden !== true)
    : columns
  ).filter((col) => isExportActive(col));
  return rows.map((row) => {
    const output = {};
    usableColumns.forEach((column) => {
      const header = column.headerName || column.field;
      let value = row[column.field];
      // Column-level export override (new API)
      if (typeof column.export?.renderer === 'function') {
        try {
          const out = column.export.renderer({ value, row, column });
          value = out;
        } catch {
          // ignore renderer errors and fallback to previous layers
        }
      } else if (typeof column.exportValue === 'function') {
        // Back-compat: legacy hook
        try {
          const out = column.exportValue({ value, row, column });
          value = out;
        } catch {
          // ignore exportValue errors and fallback to raw
        }
      } else if (typeof column.export?.type === 'string' && defaultExportRenderers[column.export.type]) {
        try {
          const out = defaultExportRenderers[column.export.type]({ value, row, column });
          value = out;
        } catch {
          // ignore default renderer errors and fallback to raw
        }
      }
      // Normalize to string-friendly (keep numbers/booleans)
      if (value == null) {
        output[header] = '';
      } else if (typeof value === 'object') {
        output[header] = String(value);
      } else {
        output[header] = value;
      }
    });
    return output;
  });
};

/**
 * Exports as CSV (semicolon separator) and triggers download.
 * @param {{ rows?: Array<object>, columns?: Array<object>, fileName?: string, visibleColumnsOnly?: boolean }} payload
 */
export const exportToCSV = ({
  rows = [],
  columns = [],
  fileName = DEFAULT_FILENAME,
  visibleColumnsOnly = true
}) => {
  const dataset = buildDataset(rows, columns, { visibleColumnsOnly });
  const headers = columns
    .filter((column) => (visibleColumnsOnly ? column.hidden !== true : true))
    .filter((column) => isExportActive(column))
    .map((column) => column.headerName || column.field);
  const csvLines = [
    headers.join(';'),
    ...dataset.map((row) => headers.map((header) => JSON.stringify(row[header] ?? '')).join(';'))
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${fileName}.csv`);
};

/**
 * Exports as XLSX (via SheetJS) and triggers download.
 * @param {{ rows?: Array<object>, columns?: Array<object>, fileName?: string, visibleColumnsOnly?: boolean }} payload
 */
export const exportToXLS = ({
  rows = [],
  columns = [],
  fileName = DEFAULT_FILENAME,
  visibleColumnsOnly = true
}) => {
  const dataset = buildDataset(rows, columns, { visibleColumnsOnly });
  const worksheet = XLSX.utils.json_to_sheet(dataset);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Grid');
  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  triggerDownload(blob, `${fileName}.xlsx`);
};

/**
 * Export router: CSV or XLSX.
 * @param {{ type?: 'csv'|'xls'|'xlsx', rows?: Array<object>, columns?: Array<object>, fileName?: string }} options
 */
export const exportData = ({ type = 'csv', ...options }) => {
  if (type === 'xls' || type === 'xlsx') {
    exportToXLS(options);
    return;
  }
  exportToCSV(options);
};

