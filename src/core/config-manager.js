import defaultConfig, { defaultLabelsByLocale } from '../config/default-config.js';
import { themePresets } from '../styles/presets.js';
import { cloneValue, deepMerge, isPlainObject } from '../utils/object.js';

export class ConfigManager {
  /**
   * Manages the grid configuration and notifies subscribers.
   * @param {object} [initialConfig] - Initial configuration
   */
  constructor(initialConfig = {}) {
    this.listeners = new Set();
    this.customLabels = {};
    this.replace(initialConfig);
  }

  /**
   * Replaces the existing configuration with `nextConfig`.
   * Applies required normalizations (pinning, grouping, pagination).
   * @param {object} nextConfig
   * @returns {object} current config
   */
  replace(nextConfig = {}) {
    const normalized = this.#normalizeColumnPinningPayload(nextConfig);
    this.customLabels = cloneValue(normalized.labels || {});
    this.config = deepMerge(defaultConfig, normalized);
    if (normalized.locale && defaultLabelsByLocale[normalized.locale]) {
      this.config.locale = normalized.locale;
    }
    this.#recomputeLabels();
    this.#applyPaginationFlag(normalized.pagination);
    this.#applyColumnPinningFlag(normalized.columnPinning);
    this.#applyGroupingConfig(normalized.grouping);
    this.#enforceColumnPinningConstraints();
    this.#syncDerived();
    this.#notify();
    return this.config;
  }

  /**
   * Incrementally updates configuration.
   * @param {object} partial - Partial config to merge
   * @returns {object} current config
   */
  update(partial = {}) {
    if (!isPlainObject(partial)) {
      return this.config;
    }
    const normalized = this.#normalizeColumnPinningPayload(partial);
    // If a themePreset is provided, reset theme overrides to ensure a clean switch
    if (Object.prototype.hasOwnProperty.call(normalized, 'themePreset')) {
      this.config.theme = {};
    }
    this.config = deepMerge(this.config, normalized);
    if (normalized.locale && defaultLabelsByLocale[normalized.locale]) {
      this.config.locale = normalized.locale;
    }
    if (normalized.labels) {
      this.customLabels = deepMerge(this.customLabels, normalized.labels);
    }
    this.#recomputeLabels();
    this.#applyPaginationFlag(normalized.pagination);
    this.#applyColumnPinningFlag(normalized.columnPinning);
    this.#applyGroupingConfig(normalized.grouping);
    this.#enforceColumnPinningConstraints();
    this.#syncDerived();
    this.#notify(normalized);
    return this.config;
  }

  /**
   * Updates only labels (i18n).
   * @param {object} labels - Keys/values to merge
   * @returns {object} current labels
   */
  updateLabels(labels = {}) {
    this.customLabels = deepMerge(this.customLabels, labels);
    this.#recomputeLabels();
    this.#notify({ labels: this.config.labels });
    return this.config.labels;
  }

  /**
   * Sets locale (`fr`|`en`) and recomputes labels.
   * @param {string} locale
   * @returns {object} current labels
   */
  setLocale(locale) {
    if (!defaultLabelsByLocale[locale]) {
      return this.config.labels;
    }
    this.config.locale = locale;
    this.#recomputeLabels();
    this.#notify({ locale, labels: this.config.labels });
    return this.config.labels;
  }
  /**
   * Updates theme (CSS tokens) without touching other config parts.
   * @param {object} theme
   * @returns {object} current theme
   */
  updateTheme(theme = {}) {
    this.config.theme = { ...this.config.theme, ...theme };
    this.#notify({ theme: this.config.theme });
    return this.config.theme;
  }

  /** Returns current configuration object (by reference). */
  get() {
    return this.config;
  }

  /** Returns current column definitions. */
  getColumns() {
    return this.config.columns || [];
  }

  /** Returns pagination configuration. */
  getPagination() {
    return this.config.pagination;
  }

  /**
   * Subscribes to configuration changes.
   * @param {(config: object, payload?: object) => void} listener
   * @returns {() => void} unsubscribe function
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  #notify(payload = {}) {
    this.listeners.forEach((listener) => listener(this.config, payload));
  }

  /**
   * Synchronizes derived properties (computed pagination, grouping normalization).
   * @private
   */
  #syncDerived() {
    const { data = [], pagination } = this.config;
    // Apply theme preset tokens first (base), then user theme overrides (keep overrides priority)
    const preset = this.config.themePreset;
    const presetTokens = preset && themePresets[preset] ? themePresets[preset] : {};
    this.config.theme = { ...(presetTokens || {}), ...(this.config.theme || {}) };
    // Condensed preset may reduce row height if not explicitly customized
    if (preset === 'condensed' && (typeof this.config.rowHeight !== 'number' || this.config.rowHeight === 36)) {
      this.config.rowHeight = 28;
    }
    if (pagination.enabled !== false && (!pagination.totalRows || pagination.totalRows < 0)) {
      this.config.pagination.totalRows = data.length;
    }
    if (pagination.enabled !== false) {
      this.config.pagination.page = Math.max(1, this.config.pagination.page || 1);
      this.config.pagination.pageSize = this.config.pagination.pageSize || 50;
    } else {
      this.config.pagination.page = 1;
      // Do not overwrite the existing pageSize when pagination is disabled
      // (e.g., temporarily disabled by grouping) so it can be restored later.
      this.config.pagination.pageSize = this.config.pagination.pageSize || 50;
      this.config.pagination.totalRows = data.length;
    }
    this.config.selection = this.config.selection || { mode: 'single' };
    // Edit config
    this.config.edit = this.config.edit || {};
    this.config.edit.enabled = this.config.edit.enabled !== false;
    this.config.edit.mode = this.config.edit.mode === 'controlled' ? 'controlled' : 'managed';
    // Normalize master/detail configuration (Step 1)
    const detail = this.config.detail || {};
    detail.enabled = detail.enabled === true;
    detail.openOnRowClick = detail.openOnRowClick === true;
    detail.showCaret = detail.showCaret === true;
    // Allow 'auto' or fixed height; default to main rowHeight
    if (detail.rowHeight === 'auto') {
      detail.rowHeight = 'auto';
    } else {
      detail.rowHeight = this.config.rowHeight;
    }
    detail.singleOpen = detail.singleOpen === true;
    detail.persistent = detail.persistent === true;
    detail.animated = detail.animated !== false;
    detail.caretColumn = detail.caretColumn === true;
    detail.caretAffectsSelection = detail.caretAffectsSelection === true;
    // Interop grouping
    const onGroups = detail.onGroups;
    detail.onGroups = onGroups === 'none' || onGroups === 'group-only' ? onGroups : 'leaf-only';
    // Max open
    detail.maxOpen = typeof detail.maxOpen === 'number' && detail.maxOpen > 0 ? Math.floor(detail.maxOpen) : 0;
    // Export/print
    const de = detail.export;
    detail.export = de === 'text' || de === 'html' ? de : 'none';
    if (typeof detail.exportExtractor !== 'function') {
      detail.exportExtractor = null;
    }
    // Density
    const dens = detail.density;
    detail.density = dens === 'compact' || dens === 'relaxed' ? dens : 'normal';
    if (!Array.isArray(detail.openKeys)) {
      detail.openKeys = [];
    } else {
      detail.openKeys = detail.openKeys.filter((k) => k !== undefined && k !== null);
    }
    if (typeof detail.renderer !== 'function') {
      detail.renderer = null;
    }
    this.config.detail = detail;
    const grouping = this.config.grouping || { enabled: false };
    grouping.columns = Array.isArray(grouping.columns) ? grouping.columns.filter(Boolean) : [];
    grouping.mode = grouping.mode === 'controlled' ? 'controlled' : 'managed';
    grouping.collapseDefault = grouping.collapseDefault === 'collapsed' ? 'collapsed' : 'expanded';
    grouping.aggregations = grouping.aggregations || {};
    grouping.groupable = grouping.groupable !== false;
    grouping.filterable = grouping.filterable !== false;
    grouping.animated = grouping.animated !== false;
    grouping.filterNormalize = grouping.filterNormalize === 'diacritics' ? 'diacritics' : 'none';
    grouping.filterBy = Array.isArray(grouping.filterBy) && grouping.filterBy.length
      ? grouping.filterBy.filter((k) => k === 'label' || k === 'value' || k === 'aggregates')
      : ['label', 'value'];
    this.config.grouping = grouping;
    if (grouping.enabled) {
      this.config.columnPinning.enabled = false;
      this.config.columnPinning.allowedPositions = 'none';
    }
  }

  /** Returns a deep copy of the configuration. */
  cloneConfig() {
    return cloneValue(this.config);
  }

  #recomputeLabels() {
    const locale = this.config.locale || 'fr';
    const base = defaultLabelsByLocale[locale] || defaultLabelsByLocale.fr;
    this.config.labels = deepMerge(base, this.customLabels || {});
  }

  #applyPaginationFlag(paginationInput) {
    if (typeof paginationInput === 'boolean') {
      this.config.pagination = {
        ...this.config.pagination,
        enabled: paginationInput
      };
    } else if (isPlainObject(paginationInput) && typeof paginationInput.enabled !== 'undefined') {
      this.config.pagination.enabled = paginationInput.enabled !== false;
    }
  }

  #applyColumnPinningFlag(columnPinningInput) {
    if (typeof columnPinningInput === 'boolean') {
      this.config.columnPinning = {
        ...this.config.columnPinning,
        enabled: columnPinningInput,
        allowedPositions: columnPinningInput ? this.config.columnPinning.allowedPositions : 'none'
      };
      return;
    }
    if (isPlainObject(columnPinningInput)) {
      if (typeof columnPinningInput.enabled !== 'undefined') {
        this.config.columnPinning.enabled = columnPinningInput.enabled !== false;
      }
      if (columnPinningInput.allowedPositions) {
        this.config.columnPinning.allowedPositions = this.#normalizeAllowedPositions(columnPinningInput.allowedPositions);
      }
      if (columnPinningInput.defaultPosition) {
        const normalizedDefault = columnPinningInput.defaultPosition === 'right' ? 'right' : 'left';
        this.config.columnPinning.defaultPosition = normalizedDefault;
      }
      if (!this.config.columnPinning.enabled) {
        this.config.columnPinning.allowedPositions = 'none';
      } else if (this.config.columnPinning.allowedPositions === 'none') {
        this.config.columnPinning.enabled = false;
      }
    }
  }

  /**
   * Normalizes and applies a partial update for `grouping` configuration.
   * Manages interactions with pinning/pagination, and locks drag/pinning on grouped columns.
   * @param {object|boolean} groupingInput
   * @private
   */
  #applyGroupingConfig(groupingInput) {
    if (!isPlainObject(groupingInput)) {
      if (typeof groupingInput === 'boolean') {
        this.config.grouping.enabled = groupingInput;
        if (groupingInput) {
          this.config.columnPinning.enabled = false;
          this.config.columnPinning.allowedPositions = 'none';
          this.config.pagination.enabled = false;
        }
      }
      return;
    }
    const grouping = this.config.grouping || {};
    if (typeof groupingInput.enabled !== 'undefined') {
      grouping.enabled = groupingInput.enabled === true;
    }
    if (Array.isArray(groupingInput.columns)) {
      grouping.columns = groupingInput.columns.filter(Boolean);
    }
    if (typeof groupingInput.mode === 'string') {
      grouping.mode = groupingInput.mode === 'controlled' ? 'controlled' : 'managed';
    }
    if (typeof groupingInput.collapseDefault === 'string') {
      grouping.collapseDefault = groupingInput.collapseDefault === 'collapsed' ? 'collapsed' : 'expanded';
    }
    if (isPlainObject(groupingInput.aggregations)) {
      grouping.aggregations = { ...grouping.aggregations, ...groupingInput.aggregations };
    }
    if (typeof groupingInput.groupable !== 'undefined') {
      grouping.groupable = groupingInput.groupable !== false;
    }
    if (typeof groupingInput.filterable !== 'undefined') {
      grouping.filterable = groupingInput.filterable !== false;
    }
    if (typeof groupingInput.animated !== 'undefined') {
      grouping.animated = groupingInput.animated !== false;
    }
    if (typeof groupingInput.showGrandTotal !== 'undefined') {
      grouping.showGrandTotal = groupingInput.showGrandTotal === true;
    }
    if (typeof groupingInput.totalLabel === 'string') {
      grouping.totalLabel = groupingInput.totalLabel;
    }
    if (typeof groupingInput.persistent !== 'undefined') {
      grouping.persistent = groupingInput.persistent === true;
    }
    if (Array.isArray(groupingInput.expandedKeys)) {
      grouping.expandedKeys = groupingInput.expandedKeys.filter(Boolean);
    }
    if (typeof groupingInput.filterText === 'string') {
      grouping.filterText = groupingInput.filterText;
    }
    if (typeof groupingInput.filterNormalize === 'string') {
      grouping.filterNormalize = groupingInput.filterNormalize === 'diacritics' ? 'diacritics' : 'none';
    }
    if (Array.isArray(groupingInput.filterBy)) {
      grouping.filterBy = groupingInput.filterBy.filter((k) => k === 'label' || k === 'value' || k === 'aggregates');
      if (!grouping.filterBy.length) {
        grouping.filterBy = ['label', 'value'];
      }
    }
    this.config.grouping = grouping;
    if (grouping.enabled) {
      this.config.columnPinning.enabled = false;
      this.config.columnPinning.allowedPositions = 'none';
      this.config.pagination.enabled = false;
      const columns = this.config.columns || [];
      grouping.columns.forEach((field) => {
        const column = columns.find((col) => col.field === field);
        if (column) {
          column.enableColumnDrag = false;
          column.enablePinning = false;
        }
      });
    } else {
      const columns = this.config.columns || [];
      columns.forEach((column) => {
        if (column.groupable === false) return;
        column.enableColumnDrag = true;
        column.enablePinning = true;
      });
    }
  }

  #normalizeColumnPinningPayload(payload = {}) {
    if (!isPlainObject(payload)) {
      return payload;
    }
    const nextPayload = { ...payload };
    if (typeof nextPayload.columnPinning === 'boolean') {
      nextPayload.columnPinning = {
        enabled: nextPayload.columnPinning,
        allowedPositions: nextPayload.columnPinning ? 'both' : 'none'
      };
      return nextPayload;
    }
    if (typeof nextPayload.columnPinning === 'string') {
      nextPayload.columnPinning = this.#fromStringColumnPinning(nextPayload.columnPinning);
      return nextPayload;
    }
    if (isPlainObject(nextPayload.columnPinning)) {
      const normalized = { ...nextPayload.columnPinning };
      if (typeof normalized.allowedPositions !== 'undefined') {
        normalized.allowedPositions = this.#normalizeAllowedPositions(normalized.allowedPositions);
      }
      if (typeof normalized.enabled === 'undefined' && normalized.allowedPositions) {
        normalized.enabled = normalized.allowedPositions !== 'none';
      }
      nextPayload.columnPinning = normalized;
    }
    return nextPayload;
  }

  #fromStringColumnPinning(value) {
    const allowedPositions = this.#normalizeAllowedPositions(value);
    return {
      enabled: allowedPositions !== 'none',
      allowedPositions,
      defaultPosition: allowedPositions === 'right' ? 'right' : 'left'
    };
  }

  #normalizeAllowedPositions(value) {
    if (typeof value === 'string') {
      if (value === 'left' || value === 'right' || value === 'none' || value === 'both') {
        return value;
      }
    }
    if (Array.isArray(value)) {
      const set = new Set(value.map((item) => String(item).toLowerCase()));
      const left = set.has('left');
      const right = set.has('right');
      if (left && right) return 'both';
      if (left) return 'left';
      if (right) return 'right';
      return 'none';
    }
    return 'both';
  }

  #getAllowedPinDirectionsFromConfig() {
    const pinning = this.config.columnPinning || {};
    if (pinning.enabled === false || pinning.allowedPositions === 'none') {
      return { left: false, right: false };
    }
    if (pinning.allowedPositions === 'left') {
      return { left: true, right: false };
    }
    if (pinning.allowedPositions === 'right') {
      return { left: false, right: true };
    }
    return { left: true, right: true };
  }

  #enforceColumnPinningConstraints() {
    const columns = this.config.columns || [];
    if (!columns.length) return;
    const { left, right } = this.#getAllowedPinDirectionsFromConfig();
    if (!left && right && this.config.columnPinning.defaultPosition === 'left') {
      this.config.columnPinning.defaultPosition = 'right';
    }
    if (!right && left && this.config.columnPinning.defaultPosition === 'right') {
      this.config.columnPinning.defaultPosition = 'left';
    }
    let mutated = false;
    const nextColumns = columns.map((column) => {
      if (!column?.pinned) {
        return column;
      }
      if (column.pinned === 'left' && left) {
        return column;
      }
      if (column.pinned === 'right' && right) {
        return column;
      }
      if (left || right) {
        mutated = true;
        const clone = { ...column };
        delete clone.pinned;
        return clone;
      }
      mutated = true;
      const clone = { ...column };
      delete clone.pinned;
      return clone;
    });
    if (mutated) {
      this.config.columns = nextColumns;
    }
  }
}

