import defaultConfig, { defaultLabelsByLocale } from '../config/default-config.js';
import { cloneValue, deepMerge, isPlainObject } from '../utils/object.js';

export class ConfigManager {
  constructor(initialConfig = {}) {
    this.listeners = new Set();
    this.customLabels = {};
    this.replace(initialConfig);
  }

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
    this.#enforceColumnPinningConstraints();
    this.#syncDerived();
    this.#notify();
    return this.config;
  }

  update(partial = {}) {
    if (!isPlainObject(partial)) {
      return this.config;
    }
    const normalized = this.#normalizeColumnPinningPayload(partial);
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
    this.#enforceColumnPinningConstraints();
    this.#syncDerived();
    this.#notify(normalized);
    return this.config;
  }

  updateLabels(labels = {}) {
    this.customLabels = deepMerge(this.customLabels, labels);
    this.#recomputeLabels();
    this.#notify({ labels: this.config.labels });
    return this.config.labels;
  }

  setLocale(locale) {
    if (!defaultLabelsByLocale[locale]) {
      return this.config.labels;
    }
    this.config.locale = locale;
    this.#recomputeLabels();
    this.#notify({ locale, labels: this.config.labels });
    return this.config.labels;
  }
  updateTheme(theme = {}) {
    this.config.theme = { ...this.config.theme, ...theme };
    this.#notify({ theme: this.config.theme });
    return this.config.theme;
  }

  get() {
    return this.config;
  }

  getColumns() {
    return this.config.columns || [];
  }

  getPagination() {
    return this.config.pagination;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  #notify(payload = {}) {
    this.listeners.forEach((listener) => listener(this.config, payload));
  }

  #syncDerived() {
    const { data = [], pagination } = this.config;
    if (pagination.enabled !== false && (!pagination.totalRows || pagination.totalRows < 0)) {
      this.config.pagination.totalRows = data.length;
    }
    if (pagination.enabled !== false) {
      this.config.pagination.page = Math.max(1, this.config.pagination.page || 1);
      this.config.pagination.pageSize = this.config.pagination.pageSize || 50;
    } else {
      this.config.pagination.page = 1;
      this.config.pagination.pageSize = data.length;
      this.config.pagination.totalRows = data.length;
    }
    this.config.selection = this.config.selection || { mode: 'single' };
  }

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

