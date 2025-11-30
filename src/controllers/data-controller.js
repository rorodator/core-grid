import { cloneValue } from '../utils/object.js';
import { hasFilterValue } from '../utils/filter-utils.js';

const compareValues = (a, b, dir = 'asc') => {
  if (a === b) return 0;
  if (a === null || a === undefined) return dir === 'asc' ? 1 : -1;
  if (b === null || b === undefined) return dir === 'asc' ? -1 : 1;
  if (typeof a === 'number' && typeof b === 'number') {
    return dir === 'asc' ? a - b : b - a;
  }
  return dir === 'asc'
    ? String(a).localeCompare(String(b))
    : String(b).localeCompare(String(a));
};

export class DataController {
  constructor({ configManager, logger, operatorRegistry }) {
    this.configManager = configManager;
    this.logger = logger;
    this.operatorRegistry = operatorRegistry;
    this.originalRows = [];
    this.viewRows = [];
    this.filterModel = {};
    this.sortModel = [];
  }

  setRows(rows = [], { controlled = false } = {}) {
    this.originalRows = Array.isArray(rows) ? rows.slice() : [];
    const config = this.configManager.get();
    if (!controlled && config.paginationMode === 'managed') {
      this.configManager.update({
        pagination: {
          ...config.pagination,
          totalRows: this.originalRows.length
        }
      });
    }
    this.#rebuildView();
    return this.viewRows;
  }

  getRows() {
    return this.viewRows;
  }

  getRow(index) {
    return this.viewRows[index];
  }

  updateCell(rowIndex, field, value) {
    const row = this.viewRows[rowIndex];
    if (!row) {
      this.logger.warn('Tentative de mise à jour d’une ligne inexistante', { rowIndex });
      return;
    }
    row[field] = value;
    const originalRow = this.originalRows[row.__originalIndex ?? rowIndex];
    if (originalRow) {
      originalRow[field] = value;
    }
  }

  setFilterModel(model = {}) {
    this.filterModel = model;
    if (this.configManager.get().filterMode === 'managed') {
      this.#rebuildView();
    }
  }

  getFilterModel() {
    return this.filterModel;
  }

  setSortModel(model = []) {
    this.sortModel = model;
    if (this.configManager.get().sortMode === 'managed') {
      this.#rebuildView();
    }
  }

  getPage(page, pageSize) {
    if (this.configManager.get().paginationMode !== 'managed') {
      return this.viewRows;
    }
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return this.viewRows.slice(start, end);
  }

  getAllRows() {
    return this.originalRows;
  }

  #rebuildView() {
    const config = this.configManager.get();
    let rows = this.originalRows.map((row, index) => ({ ...row, __originalIndex: index }));
    if (config.filterMode === 'managed') {
      rows = this.#applyFilters(rows);
    }
    if (config.sortMode === 'managed') {
      rows = this.#applySort(rows);
    }
    this.viewRows = rows;
    this.#syncPaginationMeta(rows.length);
    return rows;
  }

  #syncPaginationMeta(totalRows) {
    const config = this.configManager.get();
    if (config.paginationMode !== 'managed') return;
    if (config.pagination?.enabled === false) return;
    const pagination = config.pagination || {};
    const pageSize = pagination.pageSize || 50;
    const maxPage = Math.max(1, Math.ceil((totalRows || 0) / pageSize));
    const nextPage = Math.min(Math.max(1, pagination.page || 1), maxPage);
    if (pagination.totalRows === totalRows && nextPage === pagination.page) {
      return;
    }
    this.configManager.update({
      pagination: {
        ...pagination,
        totalRows,
        page: nextPage
      }
    });
  }

  #applyFilters(rows) {
    const entries = Object.entries(this.filterModel || {}).filter(([, filter]) => (
      filter && hasFilterValue(filter.value)
    ));
    if (!entries.length) {
      return rows;
    }
    return rows.filter((row) => entries.every(([field, filter]) => {
      const value = row[field];
      return this.operatorRegistry.evaluate(filter.operator || 'contains', {
        value,
        filterValue: filter.value,
        row,
        field,
        filter
      });
    }));
  }

  #applySort(rows) {
    if (!Array.isArray(this.sortModel) || !this.sortModel.length) {
      return rows;
    }
    const model = cloneValue(this.sortModel);
    return rows.slice().sort((a, b) => {
      for (const sort of model) {
        const dir = sort.direction || 'asc';
        const result = compareValues(a[sort.field], b[sort.field], dir);
        if (result !== 0) {
          return result;
        }
      }
      return 0;
    });
  }
}

