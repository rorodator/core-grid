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
    this.groupTree = null;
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

  getGroupTree() {
    return this.groupTree;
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
    if (this.#isGroupingEnabled()) {
      this.groupTree = this.#buildGroupTree(rows);
    } else {
      this.groupTree = null;
    }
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

  #isGroupingEnabled() {
    const grouping = this.configManager.get().grouping || {};
    return grouping.enabled && Array.isArray(grouping.columns) && grouping.columns.length > 0;
  }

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
    return nodes;
  }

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

  #filterGroupNodes(nodes, filterText) {
    if (!Array.isArray(nodes)) {
      return [];
    }
    const lowered = (filterText || '').toLowerCase();
    const filtering = Boolean(lowered);
    return nodes
      .map((node) => {
        // Les feuilles ne contribuent pas directement au filtre de groupes.
        // En mode filtré, on ne garde pas les feuilles (elles ne "matchent" pas à elles seules).
        if (!node.__group) {
          return filtering ? null : node;
        }
        const matchesSelf = this.#matchesGroupNode(node, lowered);
        if (matchesSelf) {
          // Si le groupe matche, on conserve toute la branche telle quelle.
          return {
            ...node,
            children: (node.children || []).slice()
          };
        }
        // Sinon on filtre récursivement ses enfants et on conserve seulement s'il reste des enfants.
        const filteredChildren = this.#filterGroupNodes(node.children || [], lowered).filter(Boolean);
        return filteredChildren.length
          ? { ...node, children: filteredChildren }
          : null;
      })
      .filter(Boolean);
  }

  #matchesGroupNode(node, text) {
    if (!text) return true;
    const label = `${node.label ?? ''}`.toLowerCase();
    const value = `${node.value ?? ''}`.toLowerCase();
    return label.includes(text) || value.includes(text);
  }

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

