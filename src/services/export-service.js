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

const buildDataset = (rows, columns, { visibleColumnsOnly }) => {
  const usableColumns = visibleColumnsOnly
    ? columns.filter((col) => col.hidden !== true)
    : columns;
  return rows.map((row) => {
    const output = {};
    usableColumns.forEach((column) => {
      output[column.headerName || column.field] = row[column.field];
    });
    return output;
  });
};

export const exportToCSV = ({
  rows = [],
  columns = [],
  fileName = DEFAULT_FILENAME,
  visibleColumnsOnly = true
}) => {
  const dataset = buildDataset(rows, columns, { visibleColumnsOnly });
  const headers = columns
    .filter((column) => (visibleColumnsOnly ? column.hidden !== true : true))
    .map((column) => column.headerName || column.field);
  const csvLines = [
    headers.join(';'),
    ...dataset.map((row) => headers.map((header) => JSON.stringify(row[header] ?? '')).join(';'))
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${fileName}.csv`);
};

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

export const exportData = ({ type = 'csv', ...options }) => {
  if (type === 'xls' || type === 'xlsx') {
    exportToXLS(options);
    return;
  }
  exportToCSV(options);
};

