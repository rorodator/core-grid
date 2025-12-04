/**
 * Gère la sélection des lignes.
 * - Mode 'single' ou 'multi'
 * - Sélection par lot via `setRowsSelected`
 */
export class SelectionController {
  constructor({ configManager, dispatch }) {
    this.configManager = configManager;
    this.dispatch = dispatch;
    this.selectedKeys = new Set();
  }

  /**
   * Sélectionne/Désélectionne une ligne.
   * @param {object} row - Ligne à sélectionner
   * @param {{ additive?: boolean }} [options] - En multi, si true, toggle la ligne; sinon remplace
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

  /** Indique si la ligne est sélectionnée. */
  isSelected(row) {
    const key = this.#getRowKey(row);
    return this.selectedKeys.has(key);
  }

  /** Vide la sélection. */
  clear() {
    this.selectedKeys.clear();
    this.#emitChange();
  }

  /**
   * Sélectionne toutes les lignes fournies (multi).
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
   * Force l'état de sélection d'une ligne.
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
   * Sélectionne/Désélectionne un lot de lignes (multi).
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

