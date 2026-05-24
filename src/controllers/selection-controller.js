/**
 * Manages row selection.
 * - Modes: 'single' or 'multi'
 * - Batch selection via `setRowsSelected`
 */
export class SelectionController {
  constructor({ configManager, dispatch }) {
    this.configManager = configManager;
    this.dispatch = dispatch;
    this.selectedKeys = new Set();
  }

  /**
   * Selects/Deselects a row.
   * @param {object} row - Row to select
   * @param {{ additive?: boolean }} [options] - In multi mode, if true toggles; otherwise replaces
   */
  selectRow(row, { additive = false } = {}) {
    if (!row) return;
    const key = this.#getRowKey(row);
    if (key === undefined || key === null) return;
    const { mode } = this.configManager.get().selection || {};
    if (mode === 'single') {
      this.selectedKeys = new Set([key]);
      this.#emitChange();
      return;
    }
    if (mode === 'multi') {
      if (!additive) {
        this.selectedKeys = new Set([key]);
      } else if (this.selectedKeys.has(key)) {
        this.selectedKeys.delete(key);
      } else {
        this.selectedKeys.add(key);
      }
      this.#emitChange();
    }
  }

  /** Indicates whether the row is selected. */
  isSelected(row) {
    const key = this.#getRowKey(row);
    return this.selectedKeys.has(key);
  }

  /** Clears the selection. */
  clear() {
    this.selectedKeys.clear();
    this.#emitChange();
  }

  /**
   * Selects all provided rows (multi).
   * @param {Array<object>} rows
   */
  selectAll(rows = []) {
    const selection = this.configManager.get().selection || {};
    if (selection.mode !== 'multi') return;
    const nextKeys = rows
      .map((row) => this.#getRowKey(row))
      .filter((key) => key !== undefined && key !== null);
    this.selectedKeys = new Set(nextKeys);
    this.#emitChange();
  }

  /**
   * Forces the selection state of a row.
   * @param {object} row
   * @param {boolean} selected
   */
  setRowSelected(row, selected) {
    if (!row) return;
    const key = this.#getRowKey(row);
    if (key === undefined || key === null) return;
    const selection = this.configManager.get().selection || {};
    const mode = selection.mode;
    let changed = false;
    if (selected) {
      if (mode === 'single') {
        if (this.selectedKeys.size !== 1 || !this.selectedKeys.has(key)) {
          this.selectedKeys = new Set([key]);
          changed = true;
        }
      } else {
        if (!this.selectedKeys.has(key)) {
          this.selectedKeys.add(key);
          changed = true;
        }
      }
    } else if (this.selectedKeys.has(key)) {
      this.selectedKeys.delete(key);
      changed = true;
    }
    if (changed) {
      this.#emitChange();
    }
  }

  /**
   * Selects/Deselects a batch of rows (multi).
   * @param {Array<object>} rows
   * @param {boolean} selected
   */
  setRowsSelected(rows = [], selected) {
    const selection = this.configManager.get().selection || {};
    if (selection.mode !== 'multi') return;
    if (!Array.isArray(rows) || !rows.length) return;
    let changed = false;
    rows.forEach((row) => {
      const key = this.#getRowKey(row);
      if (key === undefined || key === null) return;
      if (selected) {
        if (!this.selectedKeys.has(key)) {
          this.selectedKeys.add(key);
          changed = true;
        }
      } else if (this.selectedKeys.has(key)) {
        this.selectedKeys.delete(key);
        changed = true;
      }
    });
    if (changed) {
      this.#emitChange();
    }
  }

  /**
   * Selects or deselects a contiguous range of rows (multi).
   * @param {Array<object>} rows - Ordered selectable rows
   * @param {number} fromIndex
   * @param {number} toIndex
   * @param {boolean} [selected=true]
   */
  selectRange(rows = [], fromIndex, toIndex, selected = true) {
    const selection = this.configManager.get().selection || {};
    if (selection.mode !== 'multi') return;
    if (!Array.isArray(rows) || !rows.length) return;
    const start = Math.max(0, Math.min(fromIndex, toIndex));
    const end = Math.min(rows.length - 1, Math.max(fromIndex, toIndex));
    let changed = false;
    for (let index = start; index <= end; index += 1) {
      const key = this.#getRowKey(rows[index]);
      if (key === undefined || key === null) continue;
      if (selected) {
        if (!this.selectedKeys.has(key)) {
          this.selectedKeys.add(key);
          changed = true;
        }
      } else if (this.selectedKeys.has(key)) {
        this.selectedKeys.delete(key);
        changed = true;
      }
    }
    if (changed) {
      this.#emitChange();
    }
  }

  getSelection() {
    return Array.from(this.selectedKeys);
  }

  getSelectedKeys() {
    return this.getSelection();
  }

  getKey(row) {
    return this.#getRowKey(row);
  }

  #emitChange() {
    this.dispatch('selection-changed', this.getSelection());
  }

  #getRowKey(row) {
    if (row === null || row === undefined) return undefined;
    const selection = this.configManager.get().selection || {};
    if (typeof selection.keyGetter === 'function') {
      return selection.keyGetter(row);
    }
    if (selection.primaryKey && row[selection.primaryKey] !== undefined) {
      return row[selection.primaryKey];
    }
    return row.id ?? row.__originalIndex ?? JSON.stringify(row);
  }
}

