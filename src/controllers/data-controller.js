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

/**
 * Contrôle la vue de données (filtres, tri, grouping, pagination "managed").
 * Construit un arbre de groupes quand `grouping.enabled === true`.
 */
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
      // En mode "managed", mettre à jour automatiquement le total pour garder la pagination cohérente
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

  /**
   * Recalcule la vue (filtres/tri), met à jour `viewRows` et (si actif) `groupTree`.
   * @returns {Array<object>} Lignes vues (après filtres/tri)
   * @private
   */
  #rebuildView() {
    const config = this.configManager.get();
    let rows = this.originalRows.map((row, index) => ({ ...row, __originalIndex: index }));
    if (config.filterMode === 'managed') {
      // Applique les filtres colonne par colonne via l’opérateur déclaré
      rows = this.#applyFilters(rows);
    }
    if (config.sortMode === 'managed') {
      // Tri multi-colonnes en respectant l’ordre du modèle de tri
      rows = this.#applySort(rows);
    }
    this.viewRows = rows;
    if (this.#isGroupingEnabled()) {
      // Construit l’arbre de groupes à partir de la vue courante
      this.groupTree = this.#buildGroupTree(rows);
    } else {
      this.groupTree = null;
    }
    // Met en cohérence la pagination (page courante/total) avec la vue recalculée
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
    // Chaque ligne doit passer tous les filtres déclarés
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
    // Trie stable multi-critères : on compare champ par champ jusqu’à différence non nulle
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

  /**
   * Construit l'arbre de grouping pour les `rows` visibles.
   * - Respecte `grouping.columns` (champs groupables uniquement)
   * - Applique le filtre de groupes (`filterText`, `filterBy`, `filterNormalize`)
   * - Ajoute un "grand total" si demandé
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
   * Regroupe récursivement `rows` selon la liste `columns`.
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
   * Trie les nœuds de groupe au niveau `level` selon `grouping.groupSort`.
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

  #normalizeGroupSortEntry(entry) {
    if (!entry || typeof entry !== 'object') return { by: 'label', direction: 'asc' };
    const by = entry.by === 'value' || entry.by === 'count' || entry.by === 'aggregate' ? entry.by : 'label';
    const direction = entry.direction === 'desc' ? 'desc' : 'asc';
    const field = by === 'aggregate' ? entry.field : undefined;
    return { by, direction, field };
  }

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
   * Calcule les agrégations pour `rows` selon la définition `aggregations`.
   * Supporte 'sum'|'avg'|'min'|'max' ou fonction custom.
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
   * Filtre récursivement les nœuds de groupes.
   * - Un groupe est conservé s'il matche lui-même OU s'il possède des descendants qui matchent
   * - Les feuilles ne matchent pas directement (pruning sur les branches)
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
        // Les feuilles ne contribuent pas directement au filtre de groupes.
        // En mode filtré, on ne garde pas les feuilles (elles ne "matchent" pas à elles seules).
        if (!node.__group) {
          return filtering ? null : node;
        }
        const matchesSelf = this.#matchesGroupNode(node, lowered, { normalizeMode, fields });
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

  /**
   * Teste si un nœud de groupe matche `text` selon les options fournies.
   * @private
   */
  #matchesGroupNode(node, text, { normalizeMode = 'none', fields = ['label', 'value'] } = {}) {
    if (!text) return true;
    const includesField = (name) => fields.includes(name);
    const norm = (s) => this.#normalizeFilterText(String(s ?? ''), normalizeMode);
    if (includesField('label') && norm(node.label).includes(text)) return true;
    if (includesField('value') && norm(node.value).includes(text)) return true;
    if (includesField('aggregates') && node.aggregates) {
      // Parcourt des agrégats: match si n'importe quelle valeur stringifiée contient le texte
      return Object.values(node.aggregates).some((v) => norm(v).includes(text));
    }
    return false;
  }

  /**
   * Normalise le texte pour le match (lowercase + suppression des diacritiques si demandé).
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

