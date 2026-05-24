import { cloneValue } from '../utils/object.js';
import { hasFilterValue } from '../utils/filter-utils.js';

/**
 * Compares two primitive values with a direction.
 * - Nulls are pushed to the end for ascending order (and to the start for descending)
 * - Numbers are compared numerically; everything else is string-compared
 * @param {any} a
 * @param {any} b
 * @param {'asc'|'desc'} [dir='asc']
 * @returns {number}
 */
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

/**
 * DataController
 * Controls the data "view" of the grid (filters, sorting, grouping, managed pagination).
 * - Owns two datasets: originalRows (source) and viewRows (post-filter/sort)
 * - Rebuilds view on demand and keeps pagination metadata coherent
 * - Builds a group tree when `grouping.enabled === true`
 */
export class DataController {
  /**
   * @param {{ configManager: any, logger?: import('../core/logger.js').GridLogger, operatorRegistry: import('../services/filter-registry.js').FilterOperatorRegistry }} deps
   */
  constructor({ configManager, logger, operatorRegistry }) {
    this.configManager = configManager;
    this.logger = logger;
    this.operatorRegistry = operatorRegistry;
    this.originalRows = [];
    this.viewRows = [];
    this.filterModel = {};
    this.sortModel = [];
    this.groupTree = null;
  }

  /**
   * Replaces the source rows and triggers a rebuild of the view.
   * In managed pagination mode, updates pagination.totalRows to remain coherent.
   * @param {Array<object>} rows
   * @param {{ controlled?: boolean }} [options]
   * @returns {Array<object>} view rows
   */
  setRows(rows = [], { controlled = false } = {}) {
    this.originalRows = Array.isArray(rows) ? rows.slice() : [];
    const config = this.configManager.get();
    if (!controlled && config.paginationMode === 'managed') {
      // In "managed" mode, automatically update total to keep pagination coherent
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

  /** Returns the current view rows (after filters/sort; not paginated). */
  getRows() {
    return this.viewRows;
  }

  /**
   * Returns a view row by index (after filters/sort; not paginated).
   * @param {number} index
   * @returns {object|undefined}
   */
  getRow(index) {
    return this.viewRows[index];
  }

  /**
   * Updates a single cell value both in the view and the original arrays.
   * When grouping is enabled, callers should rebuild view afterwards.
   * @param {number} rowIndex - Index in the current view
   * @param {string} field - Column field
   * @param {any} value - New value
   */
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

  /**
   * Replaces the filter model; in managed mode, rebuilds the view.
   * @param {object} model
   */
  setFilterModel(model = {}) {
    this.filterModel = model;
    if (this.configManager.get().filterMode === 'managed') {
      this.#rebuildView();
    }
  }

  /** Returns the current filter model. */
  getFilterModel() {
    return this.filterModel;
  }

  /**
   * Replaces the sort model; in managed mode, rebuilds the view.
   * @param {Array<{ field: string, direction?: 'asc'|'desc' }>} model
   */
  setSortModel(model = []) {
    this.sortModel = model;
    if (this.configManager.get().sortMode === 'managed') {
      this.#rebuildView();
    }
  }

  /** Returns the current sort model. */
  getSortModel() {
    return this.sortModel;
  }

  /**
   * Returns a slice of the view rows corresponding to a page (managed mode).
   * If pagination mode is not managed, returns the whole view.
   * @param {number} page - 1-based page index
   * @param {number} pageSize
   * @returns {Array<object>}
   */
  getPage(page, pageSize) {
    if (this.configManager.get().paginationMode !== 'managed') {
      return this.viewRows;
    }
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return this.viewRows.slice(start, end);
  }

  /** Returns the original (unfiltered) rows. */
  getAllRows() {
    return this.originalRows;
  }

  /**
   * Appends rows to the current dataset.
   * @param {Array<object>} rows
   * @param {{ controlled?: boolean }} [options]
   * @returns {Array<object>} view rows
   */
  appendRows(rows = [], { controlled = false } = {}) {
    const nextRows = Array.isArray(rows) ? rows : [];
    if (!nextRows.length) return this.viewRows;
    this.originalRows = this.originalRows.concat(nextRows);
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

  /** Returns the current group tree (or null when grouping disabled). */
  getGroupTree() {
    return this.groupTree;
  }

  /**
   * Recomputes the view (filters/sort), updates `viewRows` and (if enabled) `groupTree`.
   * @returns {Array<object>} Rows in view (after filters/sort)
   * @private
   */
  #rebuildView() {
    const config = this.configManager.get();
    let rows = this.originalRows.map((row, index) => ({ ...row, __originalIndex: index }));
    if (config.filterMode === 'managed') {
      // Applies column filters using the declared operator
      rows = this.#applyFilters(rows);
    }
    if (config.sortMode === 'managed') {
      // Multi-column sort respecting the sort model order
      rows = this.#applySort(rows);
    }
    this.viewRows = rows;
    if (this.#isGroupingEnabled()) {
      // Builds the group tree from the current view
      this.groupTree = this.#buildGroupTree(rows);
    } else {
      this.groupTree = null;
    }
    // Keep pagination (page/total) coherent with the recomputed view
    this.#syncPaginationMeta(rows.length);
    return rows;
  }

  /**
   * Syncs pagination.totalRows and clamps the current page if needed.
   * @param {number} totalRows
   * @private
   */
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

  /**
   * Applies all active column filters to the provided rows.
   * @param {Array<object>} rows
   * @returns {Array<object>}
   * @private
   */
  #applyFilters(rows) {
    const entries = Object.entries(this.filterModel || {}).filter(([, filter]) => (
      filter && hasFilterValue(filter.value)
    ));
    if (!entries.length) {
      return rows;
    }
    // Each row must pass all declared filters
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

  /**
   * Applies a stable multi-criteria sort according to `sortModel`.
   * @param {Array<object>} rows
   * @returns {Array<object>}
   * @private
   */
  #applySort(rows) {
    if (!Array.isArray(this.sortModel) || !this.sortModel.length) {
      return rows;
    }
    const model = cloneValue(this.sortModel);
    // Stable multi-criteria sort: compare field by field until a non-zero difference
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

  /** @private */
  #isGroupingEnabled() {
    const grouping = this.configManager.get().grouping || {};
    return grouping.enabled && Array.isArray(grouping.columns) && grouping.columns.length > 0;
  }

  /**
   * Builds the grouping tree for visible `rows`.
   * - Respects `grouping.columns` (only groupable fields)
   * - Applies group filter (`filterText`, `filterBy`, `filterNormalize`)
   * - Adds a "grand total" if requested
   * @param {Array<object>} rows
   * @returns {Array<object>|null}
   * @private
   */
  #buildGroupTree(rows) {
    const config = this.configManager.get();
    const grouping = config.grouping || {};
    const groupColumns = (grouping.columns || [])
      .map((field) => config.columns.find((column) => column.field === field))
      .filter((column) => column && column.groupable !== false);
    if (!groupColumns.length) {
      return null;
    }
    const aggregations = grouping.aggregations || {};
    let tree = this.#groupByColumn(rows, groupColumns, 0, '', aggregations);
    if (grouping.filterable !== false) {
    const filterText = (grouping.filterText || '').trim().toLowerCase();
    if (filterText) {
      tree = this.#filterGroupNodes(tree, filterText);
      }
    }
    if (!Array.isArray(tree) || !tree.length) {
      return tree;
    }
    if (grouping.showGrandTotal) {
      const grandTotalNode = this.#createGrandTotalNode(rows, grouping, aggregations, groupColumns);
      tree = [grandTotalNode, ...tree];
    }
    return tree;
  }

  /**
   * Recursively groups `rows` according to the `columns` list.
   * @private
   */
  #groupByColumn(rows, columns, level, parentKey, aggregations) {
    if (!columns[level]) {
      return rows.map((row) => ({ __leaf: true, row, level }));
    }
    const column = columns[level];
    const groups = new Map();
    rows.forEach((row) => {
      const value = row[column.field] ?? '(vide)';
      if (!groups.has(value)) {
        groups.set(value, []);
      }
      groups.get(value).push(row);
    });
    const nodes = [];
    groups.forEach((groupRows, value) => {
      const nodeKey = parentKey ? `${parentKey}::${column.field}:${value}` : `${column.field}:${value}`;
      const children = level < columns.length - 1
        ? this.#groupByColumn(groupRows, columns, level + 1, nodeKey, aggregations)
        : groupRows.map((row) => ({ __leaf: true, row, level: level + 1 }));
      nodes.push({
        __group: true,
        key: nodeKey,
        field: column.field,
        label: column.headerName || column.field,
        value,
        level,
        count: groupRows.length,
        aggregates: this.#computeAggregates(groupRows, aggregations),
        children
      });
    });
    return this.#sortGroupNodes(nodes, level, columns);
  }

  /**
   * Sorts group nodes at `level` according to `grouping.groupSort`.
   * - by: 'label'|'value'|'count'|'aggregate'
   * - direction: 'asc'|'desc'
   * @private
   */
  #sortGroupNodes(nodes, level, columns) {
    if (!Array.isArray(nodes) || !nodes.length) return nodes;
    const config = this.configManager.get();
    const grouping = config.grouping || {};
    const sortConfig = this.#getGroupSortConfig(grouping.groupSort, level);
    if (!sortConfig) return nodes;
    const { by = 'label', direction = 'asc', field } = sortConfig;
    const dir = direction === 'desc' ? -1 : 1;
    const safeString = (v) => (v == null ? '' : String(v));
    const safeNumber = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));
    const comparator = (a, b) => {
      if (!a?.__group || !b?.__group) return 0;
      if (by === 'count') {
        const av = a.count ?? 0;
        const bv = b.count ?? 0;
        return (av - bv) * dir;
      }
      if (by === 'value') {
        const av = safeString(a.value);
        const bv = safeString(b.value);
        return av.localeCompare(bv) * dir;
      }
      if (by === 'aggregate') {
        const av = safeNumber(a.aggregates?.[field]);
        const bv = safeNumber(b.aggregates?.[field]);
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * dir;
      }
      // default 'label'
      const av = safeString(a.label);
      const bv = safeString(b.label);
      return av.localeCompare(bv) * dir;
    };
    nodes.sort(comparator);
    return nodes;
  }

  /** @private */
  #getGroupSortConfig(groupSort, level) {
    if (!groupSort) return { by: 'label', direction: 'asc' };
    // Array per level
    if (Array.isArray(groupSort)) {
      const entry = groupSort[level] ?? groupSort[groupSort.length - 1];
      return this.#normalizeGroupSortEntry(entry);
    }
    // String shorthand e.g. 'value', 'value:desc', 'aggregate:volume:asc'
    if (typeof groupSort === 'string') {
      return this.#parseGroupSortString(groupSort);
    }
    // Object for all levels
    if (typeof groupSort === 'object') {
      return this.#normalizeGroupSortEntry(groupSort);
    }
    return { by: 'label', direction: 'asc' };
  }

  /** @private */
  #normalizeGroupSortEntry(entry) {
    if (!entry || typeof entry !== 'object') return { by: 'label', direction: 'asc' };
    const by = entry.by === 'value' || entry.by === 'count' || entry.by === 'aggregate' ? entry.by : 'label';
    const direction = entry.direction === 'desc' ? 'desc' : 'asc';
    const field = by === 'aggregate' ? entry.field : undefined;
    return { by, direction, field };
  }

  /** @private */
  #parseGroupSortString(s) {
    const parts = String(s).split(':').map((x) => x.trim()).filter(Boolean);
    // value[:asc|desc]
    if (parts[0] === 'value' || parts[0] === 'label' || parts[0] === 'count') {
      return {
        by: parts[0],
        direction: parts[1] === 'desc' ? 'desc' : 'asc'
      };
    }
    // aggregate:<field>[:asc|desc]
    if (parts[0] === 'aggregate') {
      return {
        by: 'aggregate',
        field: parts[1],
        direction: parts[2] === 'desc' ? 'desc' : 'asc'
      };
    }
    return { by: 'label', direction: 'asc' };
  }

  /**
   * Computes aggregations for `rows` according to `aggregations` definition.
   * Supports 'sum'|'avg'|'min'|'max' or a custom function.
   * @private
   */
  #computeAggregates(rows, aggregations) {
    const result = {};
    if (!aggregations || !Object.keys(aggregations).length) {
      return result;
    }
    Object.entries(aggregations).forEach(([field, type]) => {
      if (typeof type === 'function') {
        try {
          result[field] = type(rows.map((row) => ({ ...row })), { field });
        } catch (error) {
          this.logger?.warn?.('Erreur dans l’agrégation personnalisée', { field, error });
          result[field] = null;
        }
        return;
      }
      const numericValues = rows
        .map((row) => Number(row[field]))
        .filter((value) => !Number.isNaN(value));
      if (!numericValues.length) {
        result[field] = null;
        return;
      }
      switch (type) {
        case 'avg':
        case 'average':
          result[field] = numericValues.reduce((acc, value) => acc + value, 0) / numericValues.length;
          break;
        case 'min':
          result[field] = Math.min(...numericValues);
          break;
        case 'max':
          result[field] = Math.max(...numericValues);
          break;
        case 'sum':
        default:
          result[field] = numericValues.reduce((acc, value) => acc + value, 0);
      }
    });
    return result;
  }

  /**
   * Recursively filters group nodes.
   * - A group is kept if it matches itself OR if it has matching descendants
   * - Leaves do not match directly (pruning on branches)
   * @private
   */
  #filterGroupNodes(nodes, filterText) {
    if (!Array.isArray(nodes)) {
      return [];
    }
    const config = this.configManager.get();
    const grouping = config.grouping || {};
    const normalizeMode = grouping.filterNormalize === 'diacritics' ? 'diacritics' : 'none';
    const fields = Array.isArray(grouping.filterBy) && grouping.filterBy.length ? grouping.filterBy : ['label', 'value'];
    const lowered = this.#normalizeFilterText(filterText || '', normalizeMode);
    const filtering = Boolean(lowered);
    return nodes
      .map((node) => {
        // Leaves do not directly contribute to the group filter.
        // In filtered mode, we do not keep leaves (they do not "match" on their own).
        if (!node.__group) {
          return filtering ? null : node;
        }
        const matchesSelf = this.#matchesGroupNode(node, lowered, { normalizeMode, fields });
        if (matchesSelf) {
          // If the group matches, keep the entire branch as is.
          return {
            ...node,
            children: (node.children || []).slice()
          };
        }
        // Otherwise, recursively filter its children and keep only if some remain.
        const filteredChildren = this.#filterGroupNodes(node.children || [], lowered).filter(Boolean);
        return filteredChildren.length
          ? { ...node, children: filteredChildren }
          : null;
      })
      .filter(Boolean);
  }

  /**
   * Tests whether a group node matches `text` according to provided options.
   * @private
   */
  #matchesGroupNode(node, text, { normalizeMode = 'none', fields = ['label', 'value'] } = {}) {
    if (!text) return true;
    const includesField = (name) => fields.includes(name);
    const norm = (s) => this.#normalizeFilterText(String(s ?? ''), normalizeMode);
    if (includesField('label') && norm(node.label).includes(text)) return true;
    if (includesField('value') && norm(node.value).includes(text)) return true;
    if (includesField('aggregates') && node.aggregates) {
      // Iterate aggregates: match if any stringified value contains the text
      return Object.values(node.aggregates).some((v) => norm(v).includes(text));
    }
    return false;
  }

  /**
   * Normalizes text for matching (lowercase + remove diacritics if requested).
   * @private
   */
  #normalizeFilterText(s, mode = 'none') {
    const lowered = String(s ?? '').toLowerCase();
    if (mode !== 'diacritics') return lowered;
    try {
      return lowered.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch {
      return lowered;
    }
  }

  /** @private */
  #createGrandTotalNode(rows, grouping, aggregations, columns) {
    const firstColumn = columns[0];
    return {
      __group: true,
      key: '__core_total__',
      field: firstColumn?.field || '__core_total__',
      label: grouping.totalLabel || 'Total',
      value: grouping.totalLabel || 'Total',
      level: 0,
      count: rows.length,
      totalRow: true,
      aggregates: this.#computeAggregates(rows, aggregations),
      children: []
    };
  }
}

