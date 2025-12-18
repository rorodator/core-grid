import { ConfigManager } from './core/config-manager.js';
import { GridLogger } from './core/logger.js';
import { DataController } from './controllers/data-controller.js';
import { PaginationController } from './controllers/pagination-controller.js';
import { SelectionController } from './controllers/selection-controller.js';
import { computeVirtualRange, getOffsetStyle } from './services/virtual-scroll.js';
import { exportData } from './services/export-service.js';
import { FilterRendererRegistry, FilterOperatorRegistry, registerDefaultFilterRenderers } from './services/filter-registry.js';
import { baseStyles } from './styles/base.js';
import { EditorRegistry, registerDefaultEditors } from './services/editor-registry.js';
import { cloneValue } from './utils/object.js';
import { hasFilterValue } from './utils/filter-utils.js';

const SELECTION_FIELD = '__core_grid_selection__';
const SELECTION_COLUMN_WIDTH = 44;

const template = document.createElement('template');
template.innerHTML = `
  <style>${baseStyles}</style>
  <div class="grid-root">
    <div class="grid-toolbar">
      <div class="toolbar-left">
        <button data-action="export-csv">CSV</button>
        <button data-action="export-xls">XLS</button>
      </div>
      <div class="toolbar-right">
        <span class="rows-info"></span>
      </div>
    </div>
    <div class="grid-group-panel" hidden>
      <input type="search" class="group-panel-filter" aria-label="Filtrer les groupes" />
      <div class="group-panel-dropzone" aria-live="polite"></div>
    </div>
    <div class="grid-header">
      <div class="grid-header-left"></div>
      <div class="grid-header-scroll">
        <div class="grid-header-center"></div>
      </div>
      <div class="grid-header-right"></div>
    </div>
    <div class="grid-body">
      <div class="grid-scroll">
        <div class="grid-rows">
          <div class="grid-virtual"></div>
        </div>
      </div>
      <div class="grid-empty" hidden>No data</div>
    </div>
    <div class="grid-popovers"></div>
    <div class="grid-pagination"></div>
    <div class="diagnostics" hidden></div>
  </div>
`;

/**
 * CoreGridElement
 * Web Component <core-grid> providing a high-performance data grid with:
 * - Virtualized rows, column pinning, auto-resize, infinite scroll
 * - Grouping (managed/controlled), filters (renderers + operators), sorting
 * - Selection (single/multi with rectangle overlay and fill handles)
 * - Editing (managed/controlled), clipboard, export (CSV/XLSX)
 * - Theming via CSS tokens and presets, diagnostics, toolbar
 *
 * Public API (selected):
 * - setConfig(config): void
 * - updateConfig(partial): void
 * - setData(rows, { controlled? }): void
 * - setColumns(columns): void
 * - setLabels(labels): void
 * - setLanguage(locale): void
 * - enablePagination(): void
 * - disablePagination(): void
 * - pinColumn(field, position): void
 * - unpinColumn(field): void
 * - setTheme(tokens): void
 * - setThemePreset('light'|'dark'|'condensed'): void
 * - registerEditor(type, renderer): void
 * - repaint(): void
 * - selectAllRows(): void
 * - clearSelection(): void
 * - getSelectedKeys(): string[]
 * - saveFilterPreset(name): void
 * - loadFilterPreset(name): void
 * - clearAllFilters(): void
 *
 * Custom events (emitted on the component):
 * - column-pin-change { field: string, pinned: 'left'|'right'|null }
 * - column-resize { columns: ColumnDef[] }
 * - columns-model-change { columns: ColumnDef[] }
 * - grouping-change { columns: string[], enabled: boolean }
 * - group-filter-options-change { filterNormalize: string, filterBy: string[] }
 * - selection-changed string[] (selected keys)
 * - page-request { page, pageSize } (controlled)
 * - page-size-request { pageSize } (controlled)
 * - grid-log any (diagnostics hook)
 */
export class CoreGridElement extends HTMLElement {
  static get observedAttributes() {
    return ['data', 'columns'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(template.content.cloneNode(true));
    // Make host focusable to keep Tab events within the component when virtualized rows leave the DOM
    if (this.tabIndex == null) { try { this.tabIndex = -1; } catch {} }

    this.configManager = new ConfigManager();
    this.filterRegistry = new FilterRendererRegistry();
    registerDefaultFilterRenderers(this.filterRegistry);
    this.operatorRegistry = new FilterOperatorRegistry();
    this.filterPresets = new Map();

    this.logger = new GridLogger({ level: 'info', emit: (payload) => this.#emit('grid-log', payload) });
    this.dataController = new DataController({
      configManager: this.configManager,
      logger: this.logger,
      operatorRegistry: this.operatorRegistry
    });
    this.paginationController = new PaginationController({
      configManager: this.configManager,
      dataController: this.dataController,
      logger: this.logger,
      dispatch: (event, detail) => this.#emit(event, detail)
    });
    this.selectionController = new SelectionController({
      configManager: this.configManager,
      dispatch: (event, detail) => this.#emit(event, detail)
    });
    this.editorRegistry = new EditorRegistry();
    registerDefaultEditors(this.editorRegistry);

    this.state = {
      virtualRange: { startIndex: 0, endIndex: 0 },
      editing: null,
      // simple rectangle selection state (overlay-based)
      selectionRect: null, // { r1,c1,r2,c2 }
      rangePending: false,
      rangeSelecting: false,
      rangeStartX: 0,
      rangeStartY: 0,
      rangeAnchor: null, // { r,c }
      rangeOverlayEl: null,
      rangeHandleTL: null,
      rangeHandleBR: null,
      // fill handle drag state
      fillSelecting: false,
      fillCorner: null, // 'tl' | 'br'
      fillSourceRect: null, // normalized { r1,c1,r2,c2 }
      fillTargetRect: null, // live extended rect while dragging
      // Linear history timeline with cursor (replaces dual stacks)
      history: [],
      historyPtr: 0,
      columnOrder: [],
      activeFilterField: null,
      activeFilterElement: null,
      activeFilterAnchor: null,
      activePinField: null,
      activePinElement: null,
      activePinAnchor: null,
      pinnedOffsets: { left: {}, right: {} },
      pinBoundaries: { right: null },
      previousPagination: null,
      lastPaginationInference: null,
      lastPaginationPayload: null,
      activeExportMenu: null,
      verticalScrollbarWidth: 0,
      groupExpansion: new Map(),
      groupSignature: null,
      detailOpen: new Set(),
      detailHeights: new Map(),
      detailObservers: new Map(),
      detailRaf: null
    };
    this.state.detailOpenOrder = [];
    this.state.activeColumnsManager = null;
    this.columnDragLocked = false;
    this.handleWindowResize = () => {
      this.#applyPinnedOffsets();
      this.#paintRows();
      this.#syncVerticalScrollbarGap();
      this.#updateDeadZoneOverlay();
    };

    this.#cacheElements();
    this.#bindToolbar();
    this.#bindGroupPanel();
    this.#bindScroll();
    this.#bindOutsideClick();
    this.#applyTheme(this.configManager.get().theme);
    this.#bindStatePersistence();
    // Focus logical state { rowIndex, field }
    this.state.focus = null;
    this.addEventListener('selection-changed', () => {
      const focusState = this.#rememberFocus();
      // When grouping is enabled, avoid re-rendering the header to prevent micro width shifts.
      // Only repaint rows (checkboxes, tri-state).
      if (this.#shouldRenderSelectionColumn() && !this.#isGroupingEnabled()) {
        this.#renderHeader();
        this.#applyPinnedOffsets();
        this.#syncVerticalScrollbarGap();
      }
      this.#paintRows();
      this.#renderDiagnostics();
      this.#restoreFocus(focusState);
    });
  }

  connectedCallback() {
    this.#render();
    this.#emit('grid-ready', { version: '1.0.0' });
    window.addEventListener('resize', this.handleWindowResize);
    this.#syncVerticalScrollbarGap();
    // Rectangle selection: pointerdown->pending, pointermove->selecting, pointerup->stop
    this.shadowRoot.addEventListener('pointerdown', (e) => {
      // Ignore non-left, editors, and non-cells
      if (e.button !== 0) return;
      if (!(e.target instanceof Element)) return;
      if (e.target.closest?.('.grid-cell.editing')) return;
      // Pour l'ancre, s'aligner exactement sur la cellule cliquée (comme le focus)
      const cell = e.target.closest?.('.grid-cell');
      const pos = this.#logicalCellFromCellElement(cell);
      if (!pos) return;
      // Do not block focus/click; just arm pending state
      this.state.rangePending = true;
      this.state.rangeStartX = e.clientX;
      this.state.rangeStartY = e.clientY;
      this.state.rangeAnchor = pos; // { r,c }
    }, true);
    this._rectMove = this._rectMove || ((e) => {
      // Escapes if not armed
      if (this.state.rangePending && !this.state.rangeSelecting) {
        const dx = Math.abs(e.clientX - this.state.rangeStartX);
        const dy = Math.abs(e.clientY - this.state.rangeStartY);
        if (dx + dy > 4) {
          this.state.rangeSelecting = true;
          this.state.selectionRect = { r1: this.state.rangeAnchor.r, c1: this.state.rangeAnchor.c, r2: this.state.rangeAnchor.r, c2: this.state.rangeAnchor.c };
          // add dragging class to prevent native selection
          try { this.$?.root?.classList?.add('dragging'); } catch {}
          // Clear any row selection when starting a rectangle selection
          try { this.selectionController.clear?.(); } catch {}
        }
      }
      if (!this.state.rangeSelecting) return;
      const pos = this.#logicalPosFromPointer(e);
      if (pos) {
        this.state.selectionRect.r2 = pos.r;
        this.state.selectionRect.c2 = pos.c;
        this.#updateSelectionOverlay();
      }
    });
    window.addEventListener('pointermove', this._rectMove, true);
    this._rectUp = this._rectUp || (() => {
      if (!this.state.rangeSelecting) { this.state.rangePending = false; this.state.rangeAnchor = null; return; }
      this.state.rangeSelecting = false;
      this.state.rangePending = false;
      this.state.rangeAnchor = null;
      // Keep overlay until next Tab/Arrow/click; remove dragging class
      try { this.$?.root?.classList?.remove('dragging'); } catch {}
    });
    window.addEventListener('pointerup', this._rectUp, true);
    // Shift+click: extend rectangle selection from anchor to clicked cell (no data write)
    this.shadowRoot.addEventListener('click', (e) => {
      if (!e.shiftKey) return;
      if (this.state.editing) return;
      const cell = e.target?.closest?.('.grid-cell');
      if (!cell || !this.$?.virtual?.contains?.(cell)) return;
      const pos = this.#logicalCellFromCellElement(cell);
      if (!pos) return;
      e.preventDefault(); e.stopPropagation();
      const rows = this.dataController.getRows?.() || [];
      const cols = this.#getOrderedColumns() || [];
      if (!rows.length || !cols.length) return;
      // Ensure anchor exists
      let anchor = this.state.rangeAnchor;
      if (!anchor) {
        // Prefer current focused logical cell
        let logical = null;
        try {
          const ae = this.shadowRoot.activeElement;
          const focusedCell = ae?.closest?.('.grid-cell');
          logical = this.#logicalCellFromCellElement(focusedCell);
        } catch {}
        const selectionCol = this.#shouldRenderSelectionColumn();
        const caretCol = this.#shouldRenderDetailCaretColumn();
        const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
        if (!logical && this.state.logicalFocus && Number.isFinite(this.state.logicalFocus.rowIndex) && Number.isFinite(this.state.logicalFocus.colIndex)) {
          logical = { r: this.state.logicalFocus.rowIndex, c: this.state.logicalFocus.colIndex - base };
        }
        const r = Math.max(0, Math.min(rows.length - 1, logical?.r ?? pos.r));
        const c = Math.max(0, Math.min(cols.length - 1, logical?.c ?? pos.c));
        anchor = { r, c };
        this.state.rangeAnchor = anchor;
        this.state.selectionRect = { r1: r, c1: c, r2: r, c2: c };
      }
      // Build rectangle and update overlay; keep focus on anchor (Excel-like)
      this.state.selectionRect = this.#normalizeRect({ r1: anchor.r, c1: anchor.c, r2: pos.r, c2: pos.c });
      this.#updateSelectionOverlay();
      // Refocus anchor to preserve active cell behavior
      try { this.#focusLogicalCell(anchor.r, anchor.c, { preventScroll: true }); } catch {}
    }, true);
    // Fill handle drag: global move/up listeners
    this._fillMove = this._fillMove || ((e) => this.#onFillMove(e));
    this._fillUp = this._fillUp || ((e) => this.#onFillUp(e));
    window.addEventListener('pointermove', this._fillMove, true);
    window.addEventListener('pointerup', this._fillUp, true);
    // Clear rectangle selection on Tab/Arrows/Escape
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (!this.state.selectionRect) return;
      // Clear on Tab always; on Arrows only if Shift n'est pas enfoncé (Shift+Arrows gère l'extension)
      if (e.key === 'Tab' || ((e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey)) {
        this.#clearSelectionOverlay();
      }
      if (e.key === 'Escape') {
        // Cancel a running fill drag (no change)
        if (this.state.fillSelecting) {
          e.preventDefault(); e.stopPropagation();
          this.state.fillSelecting = false;
          this.state.fillCorner = null;
          this.state.fillTargetRect = null;
          try { this.$?.root?.classList?.remove('dragging'); } catch {}
          // Restore overlay to original selection
          this.#updateSelectionOverlay();
          return;
        }
        // Clear selection and blur current focused cell (only when grid has focus)
        this.#clearSelectionOverlay();
        try {
          const ae = this.shadowRoot.activeElement;
          if (ae && this.$?.root?.contains?.(ae) && typeof ae.blur === 'function') {
            ae.blur();
          }
        } catch {}
      }
    }, true);
    // Keyboard rectangle selection: Shift + Arrow keys to extend from anchor
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (!e.shiftKey) return;
      if (this.state.editing) return; // editors handle their own keys
      const isArrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown';
      if (!isArrow) return;
      e.preventDefault(); e.stopPropagation();
      // Determine anchor { r, c }
      const rows = this.dataController.getRows?.() || [];
      const cols = this.#getOrderedColumns() || [];
      if (!rows.length || !cols.length) return;
      const selectionCol = this.#shouldRenderSelectionColumn();
      const caretCol = this.#shouldRenderDetailCaretColumn();
      const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
      let anchor = this.state.rangeAnchor;
      // If no selection yet, start from focused cell
      if (!this.state.selectionRect) {
        let logical = null;
        try {
          const ae = this.shadowRoot.activeElement;
          const cellEl = ae?.closest?.('.grid-cell');
          logical = this.#logicalCellFromCellElement(cellEl);
          if (!logical && this.state.logicalFocus && Number.isFinite(this.state.logicalFocus.rowIndex) && Number.isFinite(this.state.logicalFocus.colIndex)) {
            logical = { r: this.state.logicalFocus.rowIndex, c: this.state.logicalFocus.colIndex - base };
          }
        } catch {}
        const r = Math.max(0, Math.min(rows.length - 1, logical?.r ?? 0));
        const c = Math.max(0, Math.min(cols.length - 1, logical?.c ?? 0));
        this.state.selectionRect = { r1: r, c1: c, r2: r, c2: c };
        anchor = { r, c };
        this.state.rangeAnchor = anchor;
      }
      // With an existing selection, ensure we have an anchor; default to top-left
      if (!anchor && this.state.selectionRect) {
        const nr = this.#normalizeRect(this.state.selectionRect);
        anchor = { r: nr.r1, c: nr.c1 };
        this.state.rangeAnchor = { ...anchor };
      }
      if (!anchor) return;
      const nr = this.#normalizeRect(this.state.selectionRect);
      // Determine current end corner opposite to anchor
      let end = { r: nr.r2, c: nr.c2 };
      const anchorIsTopLeft = (anchor.r === nr.r1 && anchor.c === nr.c1);
      const anchorIsBottomRight = (anchor.r === nr.r2 && anchor.c === nr.c2);
      if (anchorIsBottomRight) {
        end = { r: nr.r1, c: nr.c1 };
      } else if (!anchorIsTopLeft) {
        // If anchor is not exactly a corner (rare), treat top-left as anchor fallback
        this.state.rangeAnchor = { r: nr.r1, c: nr.c1 };
      }
      // Move end by one cell in the arrow direction
      if (e.key === 'ArrowRight') end.c += 1;
      if (e.key === 'ArrowLeft') end.c -= 1;
      if (e.key === 'ArrowDown') end.r += 1;
      if (e.key === 'ArrowUp') end.r -= 1;
      // Clamp to bounds
      end.r = Math.max(0, Math.min(rows.length - 1, end.r));
      end.c = Math.max(0, Math.min(cols.length - 1, end.c));
      // Update rectangle and overlay
      this.state.selectionRect = this.#normalizeRect({ r1: this.state.rangeAnchor.r, c1: this.state.rangeAnchor.c, r2: end.r, c2: end.c });
      this.#updateSelectionOverlay();
    }, true);
    // Escape on single cell (not editing, no rectangle): blur the focused cell
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.state.editing) return; // handled by editors
      if (this.state.selectionRect) return; // handled above
      try {
        const ae = this.shadowRoot.activeElement;
        if (ae && this.$?.root?.contains?.(ae) && typeof ae.blur === 'function') {
          ae.blur();
        }
      } catch {}
    }, true);
    // Undo/Redo hotkeys (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y)
    const hotkeyHandler = (e) => {
      const editCfg = this.configManager.get().edit || {};
      const undoCfg = editCfg.undo || {};
      const hotkeys = undoCfg.hotkeys !== false;
      const managed = editCfg.mode !== 'controlled';
      if (!managed || !undoCfg.enabled || !hotkeys) return;
      // Ignore if typing inside an active editor (let the input handle its own undo)
      const ae = this.shadowRoot.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable || ae.closest?.('.grid-cell.editing'))) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      // Undo: Cmd/Ctrl + Z (no Shift)
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault(); e.stopPropagation();
        this.undo?.();
        return;
      }
      // Redo:
      // - macOS: Cmd+Shift+Z only (avoid Cmd+Y which est réservé au navigateur)
      // - Windows/Linux: Ctrl+Y or Ctrl+Shift+Z
      const isMac = navigator.platform?.toLowerCase?.().includes('mac') || navigator.userAgent?.toLowerCase?.().includes('mac');
      if ( (k === 'z' && e.shiftKey) || (!isMac && k === 'y') ) {
        e.preventDefault(); e.stopPropagation();
        this.redo?.();
        return;
      }
    };
    this._undoRedoHotkeys = this._undoRedoHotkeys || hotkeyHandler;
    // Attach at both shadowRoot and window to be resilient to focus retargeting
    this.shadowRoot.addEventListener('keydown', this._undoRedoHotkeys, true);
    window.addEventListener('keydown', this._undoRedoHotkeys, true);
    // Copy/Cut from rectangle selection (TSV)
    this.shadowRoot.addEventListener('copy', (e) => {
      if (!this.state.selectionRect) return;
      if (this.shadowRoot?.activeElement?.closest?.('.grid-cell.editing')) return;
      const text = this.#buildTSVFromSelectionRect();
      if (!text) return;
      try {
        e.clipboardData?.setData('text/plain', text);
        e.preventDefault();
      } catch {}
    }, true);
    this.shadowRoot.addEventListener('cut', (e) => {
      if (!this.state.selectionRect) return;
      if (this.shadowRoot?.activeElement?.closest?.('.grid-cell.editing')) return;
      const text = this.#buildTSVFromSelectionRect();
      if (!text) return;
      try {
        e.clipboardData?.setData('text/plain', text);
        e.preventDefault();
      } catch {}
      // Batch clear selection cells (managed edit), respect editability
      const rows = this.dataController.getRows?.() || [];
      const dataCols = this.#getOrderedColumns() || [];
      const { r1, c1, r2, c2 } = this.state.selectionRect;
      const rmin = Math.max(0, Math.min(r1, r2));
      const rmax = Math.min(rows.length - 1, Math.max(r1, r2));
      const cmin = Math.max(0, Math.min(c1, c2));
      const cmax = Math.min(dataCols.length - 1, Math.max(c1, c2));
      const items = [];
      for (let r = rmin; r <= rmax; r += 1) {
        const row = rows[r];
        for (let c = cmin; c <= cmax; c += 1) {
          const column = dataCols[c];
          if (!this.#isCellEditable(column)) continue;
          const field = column.field;
          const oldValue = row?.[field];
          const key = this.selectionController.getKey?.(row);
          const originalIndex = row?.__originalIndex ?? r;
          items.push({ key, field, oldValue, newValue: '', originalIndex });
        }
      }
      // Apply all changes with historyApplying to avoid per-cell stacking
      this.state.historyApplying = true;
      try {
        for (const it of items) {
          // find current row index
          let rowIndex = -1;
          const curRows = this.dataController.getRows?.() || [];
          for (let i = 0; i < curRows.length; i += 1) {
            if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
          }
          if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
            rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
          }
          if (rowIndex === -1) continue;
          this.dataController.updateCell(rowIndex, it.field, it.newValue);
          this.#emit('cell-edited', { rowIndex, field: it.field, value: it.newValue });
        }
      } finally {
        this.state.historyApplying = false;
      }
      // Push batch entry into timeline and truncate future
      if (!Array.isArray(this.state.history)) this.state.history = [];
      this.state.history = this.state.history.slice(0, this.state.historyPtr);
      this.state.history.push({ type: 'batch', items });
      this.state.historyPtr += 1;
      this.repaint();
    }, true);
    // Delete clears selection (batch) or single focused cell (no editor active)
    this.shadowRoot.addEventListener('keydown', (e) => {
      // macOS keyboards envoient souvent 'Backspace' pour la touche suppression
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const ae = this.shadowRoot.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable || ae.closest?.('.grid-cell.editing'))) {
        return;
      }
      const rows = this.dataController.getRows?.() || [];
      const dataCols = this.#getOrderedColumns?.() || [];
      if (!rows.length || !dataCols.length) return;
      e.preventDefault(); e.stopPropagation();
      // Batch clear when a rectangle selection is active
      if (this.state.selectionRect) {
        const { r1, c1, r2, c2 } = this.state.selectionRect;
        const rmin = Math.max(0, Math.min(r1, r2));
        const rmax = Math.min(rows.length - 1, Math.max(r1, r2));
        const cmin = Math.max(0, Math.min(c1, c2));
        const cmax = Math.min(dataCols.length - 1, Math.max(c1, c2));
        const items = [];
        for (let r = rmin; r <= rmax; r += 1) {
          const row = rows[r];
          for (let c = cmin; c <= cmax; c += 1) {
            const column = dataCols[c];
            if (!this.#isCellEditable?.(column)) continue;
            const field = column.field;
            const oldValue = row?.[field];
            if (oldValue == null || oldValue === '') continue;
            const key = this.selectionController.getKey?.(row);
            const originalIndex = row?.__originalIndex ?? r;
            items.push({ key, field, oldValue, newValue: '', originalIndex });
          }
        }
        if (!items.length) return;
        this.state.historyApplying = true;
        try {
          for (const it of items) {
            let rowIndex = -1;
            const curRows = this.dataController.getRows?.() || [];
            for (let i = 0; i < curRows.length; i += 1) {
              if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
            }
            if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
              rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
            }
            if (rowIndex === -1) continue;
            this.dataController.updateCell(rowIndex, it.field, it.newValue);
            this.#emit('cell-edited', { rowIndex, field: it.field, value: it.newValue });
          }
        } finally {
          this.state.historyApplying = false;
        }
        if (!Array.isArray(this.state.history)) this.state.history = [];
        this.state.history = this.state.history.slice(0, this.state.historyPtr);
        this.state.history.push({ type: 'batch', items });
        this.state.historyPtr += 1;
        this.repaint();
        return;
      }
      // Otherwise, clear single focused cell using the managed commit path
      try {
        let cellEl = ae?.closest?.('.grid-cell');
        let rowIndex = -1;
        let field = null;
        if (cellEl) {
          const rowEl = cellEl?.closest?.('.grid-row');
          const rAttr = rowEl?.getAttribute('aria-rowindex');
          rowIndex = rAttr ? (Number(rAttr) - 1) : -1;
          field = cellEl?.dataset?.field || null;
        }
        // Fallback: derive from logicalFocus when the DOM cell is not directly focused
        if ((!cellEl || !field || rowIndex < 0) && this.state.logicalFocus && Number.isFinite(this.state.logicalFocus.rowIndex) && Number.isFinite(this.state.logicalFocus.colIndex)) {
          rowIndex = this.state.logicalFocus.rowIndex;
          const selectionCol = this.#shouldRenderSelectionColumn();
          const caretCol = this.#shouldRenderDetailCaretColumn();
          const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
          const dataColIndex = this.state.logicalFocus.colIndex - base;
          const cols = this.#getOrderedColumns?.() || [];
          const column = cols[dataColIndex];
          field = column?.field || null;
        }
        if (!field || rowIndex < 0) return;
        const column = (this.configManager.getColumns?.() || []).find(c => c.field === field);
        if (!this.#isCellEditable?.(column)) return;
        const beforeRow = this.dataController.getRow?.(rowIndex);
        const beforeValue = beforeRow ? beforeRow[field] : undefined;
        if (beforeValue == null || beforeValue === '') return;
        this.#commitEdit(rowIndex, field, '');
      } catch {}
    }, true);
    // Mark user-driven scroll to relax auto scroll-into-view during manual scrolling
    this.state.userScrollUntil = 0;
    this.state.lastNavUntil = 0;
    const markUserScroll = () => { this.state.userScrollUntil = Date.now() + 400; };
    const sc = this.$?.scroll;
    ['wheel', 'touchstart', 'pointerdown', 'mousedown'].forEach((ev) => {
      sc?.addEventListener?.(ev, markUserScroll, { passive: true });
    });
    // Ensure any focused cell/row is visible (also for programmatic focus from outside)
    this.shadowRoot.addEventListener('focusin', (event) => {
      // Keep logical focus up to date for single-cell operations (Delete/Backspace)
      try { this.#rememberFocus(); } catch {}
      const target = event.target;
      if (!target) return;
      const cell = target.closest?.('.grid-cell');
      if (cell) {
        if (!this.#isUserScrolling()) this.#scrollCellIntoView(cell);
        return;
      }
      const row = target.closest?.('.grid-row');
      if (row) {
        if (!this.#isUserScrolling()) this.#scrollRowIntoView(row);
      }
    });
    // Global key capture: enable arrow navigation from selection checkboxes as well
    this.boundGlobalKeydown = this.boundGlobalKeydown || ((e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const sel = target.closest?.('.selection-cell');
      if (!sel) return;
      const rowEl = sel.closest?.('.grid-row');
      if (!rowEl || !sel) return;
      const handleHorizontal = (delta) => {
        const current = Number(sel.dataset.colindex || '1');
        const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
        const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
        let targetIndex = current + delta;
        let targetRow = rowEl;
        if (targetIndex < 1) {
          targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
          targetIndex = lastIndex;
        } else if (targetIndex > lastIndex) {
          targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
          targetIndex = 1;
        }
        const containerRow = targetRow || rowEl;
        let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
        if (next && next.classList.contains('detail-column')) {
          let idx = targetIndex + delta;
          const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
          const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
          if (idx < 1 || idx > last2) {
            const altRow = delta > 0
              ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
              : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
            next = altRow?.querySelector?.(`[data-colindex="${delta > 0 ? 1 : last2}"]`) || null;
          } else {
            next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
          }
        }
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          next.focus();
          this.#scrollCellIntoView(next);
          return true;
        }
        return false;
      };
      const handleVertical = (down) => {
        const current = Number(sel.dataset.colindex || '1');
        const sibling = down ? rowEl.nextElementSibling : rowEl.previousElementSibling;
        if (sibling && sibling.classList.contains('grid-row')) {
          let next = sibling.querySelector?.(`[data-colindex="${current}"]`);
          if (next && next.classList.contains('detail-column')) {
            const cells2 = Array.from(sibling.querySelectorAll('[data-colindex]'));
            const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            next = sibling.querySelector?.('[data-colindex="2"]') || sibling.querySelector?.(`[data-colindex="${Math.min(last2, 2)}"]`);
          }
          if (next) {
            e.preventDefault();
            e.stopPropagation();
            next.focus();
            this.#scrollCellIntoView(next);
            return true;
          }
        }
        return false;
      };
      if (e.key === 'ArrowLeft') { handleHorizontal(-1); return; }
      if (e.key === 'ArrowRight') { handleHorizontal(1); return; }
      if (e.key === 'ArrowUp') { handleVertical(false); return; }
      if (e.key === 'ArrowDown') { handleVertical(true); return; }
    });
    this.shadowRoot.addEventListener('keydown', this.boundGlobalKeydown, true);
  // Clipboard: basic multi-cell paste (TSV/CSV) starting at focused cell
  this.shadowRoot.addEventListener('paste', (event) => {
    const cfg = this.configManager.get();
    if (cfg.clipboard?.enabled === false) return;
    // Let active editors handle their own paste
    const active = this.shadowRoot.activeElement;
    if (active && active.closest?.('.grid-cell.editing')) return;
    // Require a focused cell to anchor paste
    const cell = active?.closest?.('.grid-cell');
    if (!cell) return;
    const rowEl = cell.closest?.('.grid-row');
    if (!rowEl) return;
    const rowIndexAttr = rowEl.getAttribute('aria-rowindex');
    const colIndexAttr = cell.getAttribute('data-colindex');
    const anchorRow = rowIndexAttr ? Number(rowIndexAttr) - 1 : NaN;
    const anchorCol = colIndexAttr ? Number(colIndexAttr) : NaN;
    if (!Number.isFinite(anchorRow) || !Number.isFinite(anchorCol)) return;
    const text = event.clipboardData?.getData?.('text/plain');
    if (!text) return;
    event.preventDefault();
    // Normalize content:
    // - unify line breaks
    // - accept escaped \t (from samples) by converting to real tabs if no actual tabs present
    let normalized = text.replace(/\r/g, '\n');
    if (!normalized.includes('\t') && /\\t/.test(normalized)) {
      normalized = normalized.replace(/\\t/g, '\t');
    }
    // Parse into matrix (prefer TSV)
    const lines = normalized.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    const detectDelim = (s) => (s.includes('\t') ? '\t' : (s.includes(';') ? ';' : (s.includes(',') ? ',' : '\t')));
    const delim = lines.length ? detectDelim(lines[0]) : '\t';
    const matrix = lines.map((l) => l.split(delim));
    const rows = this.dataController.getRows?.() || [];
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const caretCol = this.#shouldRenderDetailCaretColumn();
    const dataCols = this.#getOrderedColumns() || [];
    const baseIndex = 1 + (selectionEnabled ? 1 : 0) + (caretCol ? 1 : 0);
    // Apply values cell-by-cell via managed commit
    for (let i = 0; i < matrix.length; i += 1) {
      const r = anchorRow + i;
      if (r < 0 || r >= rows.length) break;
      const values = matrix[i];
      for (let j = 0; j < values.length; j += 1) {
        const colIndex = anchorCol + j;
        if (colIndex < baseIndex) continue; // skip into selection/caret columns
        const dataColPos = colIndex - baseIndex;
        if (dataColPos < 0 || dataColPos >= dataCols.length) break;
        const column = dataCols[dataColPos];
        if (!this.#isCellEditable(column)) continue;
        const field = column.field;
        const newValue = values[j];
        this.#commitEdit(r, field, newValue);
      }
    }
  }, true);
    // Undo/Redo stacks (managed mode)
    this.state.undoStack = [];
    this.state.redoStack = [];
    this.state.historyApplying = false;
  }
  /**
   * State persistence: wire events and timers.
   * @private
   */
  #bindStatePersistence() {
    this.statePersistTimer = null;
    const schedule = (changed) => this.#scheduleStateSave(changed);
    // Columns / structure
    this.addEventListener('columns-model-change', () => schedule(new Set(['columns'])));
    this.addEventListener('column-visibility-change', () => schedule(new Set(['columns'])));
    this.addEventListener('column-order-change', () => schedule(new Set(['columns'])));
    this.addEventListener('column-pin-change', () => schedule(new Set(['columns'])));
    // Filters
    this.addEventListener('filter-apply', () => schedule(new Set(['filters'])));
    this.addEventListener('filter-clear', () => schedule(new Set(['filters'])));
    this.addEventListener('filter-preset-loaded', () => schedule(new Set(['filters'])));
    // Sorting
    this.addEventListener('sort-change', () => schedule(new Set(['sorting'])));
    this.addEventListener('sort-request', () => schedule(new Set(['sorting']))); // allow controlled to persist intent if desired
    // Grouping / Detail
    this.addEventListener('group-expandedkeys-change', () => schedule(new Set(['grouping'])));
    this.addEventListener('detail-openkeys-change', () => schedule(new Set(['detail'])));
    // Selection
    this.addEventListener('selection-changed', () => schedule(new Set(['selection'])));
    // Pagination (approximate: listen to repaint from controller toggle)
    // Consumers may also call saveState() explicitly after pagination changes.
  }

  /**
   * Returns a filtered snapshot according to include/exclude in config.state.
   * @private
   */
  #computeSnapshot() {
    const snapshot = this.getState();
    const cfg = this.configManager.get().state || {};
    const include = Array.isArray(cfg.include) ? new Set(cfg.include) : null;
    const exclude = Array.isArray(cfg.exclude) ? new Set(cfg.exclude) : null;
    const sections = [
      'columns',
      'columnOrder',
      'sorting',
      'filters',
      'grouping',
      'detail',
      'pagination',
      'selection'
    ];
    const out = {};
    sections.forEach((key) => {
      const sectionName = key === 'columnOrder' ? 'columns' : key;
      if (exclude && exclude.has(sectionName)) return;
      if (include && !include.has(sectionName)) return;
      out[key] = snapshot[key];
    });
    return out;
  }

  /**
   * Schedules (debounced) a state save if persistence is enabled.
   * Emits a 'state-change' event immediately with the filtered snapshot.
   * @param {Set<string>} changed
   * @private
   */
  #scheduleStateSave(changed = new Set()) {
    const stCfg = this.configManager.get().state || {};
    const persist = stCfg.persist === true;
    const debounceMs = typeof stCfg.debounceMs === 'number' ? Math.max(0, stCfg.debounceMs) : 250;
    const snapshot = this.#computeSnapshot();
    this.#emit('state-change', { snapshot, changed });
    if (!persist) return;
    if (this.statePersistTimer) {
      clearTimeout(this.statePersistTimer);
      this.statePersistTimer = null;
    }
    this.statePersistTimer = setTimeout(() => {
      this.statePersistTimer = null;
      this.saveState().catch?.(() => {});
    }, debounceMs);
  }

  /**
   * Forces a state save according to the configured storage.
   * Emits 'state-save' before writing.
   */
  async saveState({ key } = {}) {
    const stCfg = this.configManager.get().state || {};
    const snapshot = this.#computeSnapshot();
    const storageKey = key || stCfg.key || 'core-grid:state';
    this.#emit('state-save', { snapshot, key: storageKey });
    if (stCfg.storage === 'custom' && typeof stCfg.save === 'function') {
      await Promise.resolve(stCfg.save(snapshot, { key: storageKey }));
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {}
  }

  /**
   * Loads state from configured storage and applies it.
   * Emits 'state-load' after applying.
   */
  async loadState({ key } = {}) {
    const stCfg = this.configManager.get().state || {};
    const storageKey = key || stCfg.key || 'core-grid:state';
    let snapshot = null;
    if (stCfg.storage === 'custom' && typeof stCfg.load === 'function') {
      try {
        snapshot = await Promise.resolve(stCfg.load({ key: storageKey }));
      } catch {
        snapshot = null;
      }
    } else {
      try {
        const raw = localStorage.getItem(storageKey);
        snapshot = raw ? JSON.parse(raw) : null;
      } catch {
        snapshot = null;
      }
    }
    if (snapshot && typeof snapshot === 'object') {
      this.setState(snapshot);
      this.#emit('state-load', { snapshot, key: storageKey });
    }
  }

  /**
   * Updates state policy at runtime.
   */
  setStatePolicy({ include, exclude, debounceMs, key, storage, persist, save, load } = {}) {
    const next = { ...this.configManager.get().state };
    if (Array.isArray(include)) next.include = include;
    if (Array.isArray(exclude)) next.exclude = exclude;
    if (typeof debounceMs === 'number') next.debounceMs = Math.max(0, debounceMs);
    if (typeof key === 'string') next.key = key;
    if (storage === 'local' || storage === 'custom') next.storage = storage;
    if (typeof persist === 'boolean') next.persist = persist;
    if (typeof save === 'function') next.save = save;
    if (typeof load === 'function') next.load = load;
    this.configManager.update({ state: next });
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.handleWindowResize);
    if (this._undoRedoHotkeys) {
      try { this.shadowRoot.removeEventListener('keydown', this._undoRedoHotkeys, true); } catch {}
      try { window.removeEventListener('keydown', this._undoRedoHotkeys, true); } catch {}
    }
  }

  /**
   * Remembers the currently focused logical cell (rowIndex/colIndex) inside the grid.
   * Returns null if nothing relevant is focused.
   * @private
   */
  #rememberFocus() {
    const root = this.shadowRoot;
    if (!root) return null;
    const active = root.activeElement || root.querySelector('.grid-root :focus');
    if (!active) return null;
    const cell = active.closest?.('.grid-cell');
    const rowEl = (cell ? cell.closest('.grid-row') : active.closest?.('.grid-row'));
    if (!rowEl) return null;
    const rowIndexAttr = rowEl.getAttribute('aria-rowindex');
    const rowIndex = rowIndexAttr ? Number(rowIndexAttr) - 1 : NaN;
    if (!Number.isFinite(rowIndex)) return null;
    if (cell) {
      const colIndex = Number(cell.dataset.colindex || '1');
      if (Number.isFinite(colIndex)) {
        const state = { type: 'cell', rowIndex, colIndex };
        this.state.logicalFocus = state;
        return state;
      }
    }
    const prevCol = this.state.logicalFocus && Number.isFinite(this.state.logicalFocus.colIndex) ? this.state.logicalFocus.colIndex : undefined;
    const state = { type: 'row', rowIndex, colIndex: prevCol };
    this.state.logicalFocus = state;
    return state;
  }

  /**
   * Returns the current .grid-cell under the pointer (clientX/clientY), robust against event target drift.
   * Falls back to composedPath when elementFromPoint is unavailable.
   * @private
   */
  #cellFromPointerEvent(e) {
    try {
      const el = this.shadowRoot?.elementFromPoint?.(e.clientX, e.clientY);
      const cell = el && (el.closest ? el.closest('.grid-cell') : null);
      if (cell && this.$?.virtual?.contains?.(cell)) return cell;
    } catch {}
    const path = e.composedPath ? e.composedPath() : [];
    const cellFromPath = path.find((n) => n instanceof Element && n.classList?.contains?.('grid-cell'));
    if (cellFromPath && this.$?.virtual?.contains?.(cellFromPath)) return cellFromPath;
    if (e.target instanceof Element) {
      const alt = e.target.closest?.('.grid-cell');
      if (alt && this.$?.virtual?.contains?.(alt)) return alt;
    }
    return null;
  }

  /**
   * Compute logical position { r, c } from pointer coordinates.
   * Row is computed arithmétique sur la scroller (élimine les décalages Y),
   * Colonne via elementFromPoint (data-colindex), fallback = ancre colonne.
   * @private
   */
  #logicalPosFromPointer(e) {
    const sc = this.$?.scroll;
    const rowsRoot = this.$?.virtual || this.shadowRoot.querySelector('.grid-rows');
    const start = this.state.virtualRange?.startIndex ?? 0;
    const rows = this.dataController.getRows?.() || [];
    const total = rows.length;
    if (!sc || !rowsRoot || total <= 0) return null;
    try {
      // 1) Hit-test exact pour obtenir la row via elementFromPoint
      const el = this.shadowRoot?.elementFromPoint?.(e.clientX, e.clientY);
      const rowEl = el && (el.closest ? el.closest('.grid-row') : null);
      const cellEl = el && (el.closest ? el.closest('.grid-cell') : null);
      const selectionCol = this.#shouldRenderSelectionColumn();
      const caretCol = this.#shouldRenderDetailCaretColumn();
      const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
      let r = NaN;
      let c = NaN;
      if (rowEl) {
        const idxAttr = rowEl.getAttribute('aria-rowindex');
        const idx = idxAttr ? Number(idxAttr) - 1 : NaN;
        if (Number.isFinite(idx)) r = Math.max(0, Math.min(total - 1, idx));
      }
      if (cellEl) {
        const colIdx = Number(cellEl.getAttribute('data-colindex') || '0');
        c = colIdx - base;
      }
      // 2) Fallback robustes si l’un des deux manque
      if (!Number.isFinite(c) || c < 0) c = this.state.rangeAnchor?.c ?? 0;
      if (!Number.isFinite(r)) {
        // calcule r à partir de la première ligne rendue + hauteur mesurée pour éviter tout biais
        const firstRendered = rowsRoot.querySelector?.(`.grid-row[aria-rowindex="${start + 1}"]`);
        const firstTop = firstRendered ? firstRendered.getBoundingClientRect().top : sc.getBoundingClientRect().top;
        const rowH = firstRendered ? firstRendered.getBoundingClientRect().height : (this.configManager.get().rowHeight || 36);
        const vIdx = Math.floor((e.clientY - firstTop) / Math.max(1, rowH));
        r = Math.max(0, Math.min(total - 1, start + vIdx));
      }
      return { r, c };
    } catch {
      return null;
    }
  }

  /**
   * Convert a cell element to logical indices { r, c } (data column index excluding selection/caret columns).
   * Returns null if not a data cell.
   * @private
   */
  #logicalCellFromCellElement(cell) {
    if (!(cell instanceof Element)) return null;
    const rowEl = cell.closest?.('.grid-row');
    const rAttr = rowEl?.getAttribute('aria-rowindex');
    const r = rAttr ? Number(rAttr) - 1 : NaN;
    const selectionCol = this.#shouldRenderSelectionColumn();
    const caretCol = this.#shouldRenderDetailCaretColumn();
    const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
    const c = Number(cell.getAttribute('data-colindex') || '0') - base;
    if (!Number.isFinite(r) || !Number.isFinite(c) || c < 0) return null;
    return { r, c };
  }

  /**
   * Draw/update rectangle selection overlay from this.state.selectionRect.
   * Uses first/last visible cells’ bounding rects; if out of view, silently no-op.
   * @private
   */
  #updateSelectionOverlay() {
    // When in fill mode, render the live extended rectangle; otherwise use current selection
    const rect = this.state.fillSelecting && this.state.fillTargetRect
      ? this.state.fillTargetRect
      : this.state.selectionRect;
    const popovers = this.$?.popovers || this.shadowRoot.querySelector('.grid-popovers');
    if (!rect || !popovers) { this.#hideSelectionOverlay(); return; }
    const rowsRoot = this.$?.virtual || this.shadowRoot.querySelector('.grid-rows');
    const sc = this.$?.scroll;
    const rootEl = this.$?.root || this.shadowRoot.querySelector('.grid-root');
    if (!rowsRoot || !sc || !rootEl) return;
    const selectionCol = this.#shouldRenderSelectionColumn();
    const caretCol = this.#shouldRenderDetailCaretColumn();
    const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
    const rmin = Math.min(rect.r1, rect.r2);
    const rmax = Math.max(rect.r1, rect.r2);
    const cmin = Math.min(rect.c1, rect.c2);
    const cmax = Math.max(rect.c1, rect.c2);
    // Anchor rows: pick first and last VISIBLE rows within [rmin..rmax]
    let aRow = null;
    for (let r = rmin; r <= rmax; r += 1) {
      const el = rowsRoot.querySelector?.(`.grid-row[aria-rowindex="${r + 1}"]`);
      if (el) { aRow = el; break; }
    }
    let bRow = null;
    for (let r = rmax; r >= rmin; r -= 1) {
      const el = rowsRoot.querySelector?.(`.grid-row[aria-rowindex="${r + 1}"]`);
      if (el) { bRow = el; break; }
    }
    if (!aRow || !bRow) { this.#hideSelectionOverlay(); return; }
    const aRowIndex = Number(aRow.getAttribute('aria-rowindex')) - 1;
    const bRowIndex = Number(bRow.getAttribute('aria-rowindex')) - 1;
    // Anchor cells: pick first visible cell in row for left, last visible for right
    let a = null;
    for (let c = cmin; c <= cmax; c += 1) {
      const el = aRow.querySelector?.(`[data-colindex="${base + c}"]`);
      if (el) { a = el; break; }
    }
    let b = null;
    for (let c = cmax; c >= cmin; c -= 1) {
      const el = bRow.querySelector?.(`[data-colindex="${base + c}"]`);
      if (el) { b = el; break; }
    }
    if (!(a && b)) { this.#hideSelectionOverlay(); return; }
    const rootRect = rootEl.getBoundingClientRect();
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    // Position overlay relative to grid root
    let left = Math.min(ra.left, rb.left) - rootRect.left;
    let top = Math.min(ra.top, rb.top) - rootRect.top;
    let right = Math.max(ra.right, rb.right) - rootRect.left;
    let bottom = Math.max(ra.bottom, rb.bottom) - rootRect.top;
    // Clamp vertically within the scroll viewport so it never covers the header
    const scrollRect = sc.getBoundingClientRect();
    const clipTop = scrollRect.top - rootRect.top;
    const clipBottom = scrollRect.bottom - rootRect.top;
    // Determine logical extension beyond viewport by indices (robust to pixel rounding)
    const extendsUp = aRowIndex > rmin;
    const extendsDown = bRowIndex < rmax;
    top = Math.max(top, clipTop);
    bottom = Math.min(bottom, clipBottom);
    // If completely out of view after clamping, hide
    if (bottom <= top || right <= left) { this.#hideSelectionOverlay(); return; }
    let ov = this.state.rangeOverlayEl;
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'range-overlay';
      popovers.appendChild(ov);
      this.state.rangeOverlayEl = ov;
    }
    ov.style.left = `${left}px`;
    ov.style.top = `${top}px`;
    ov.style.width = `${Math.max(0, right - left)}px`;
    ov.style.height = `${Math.max(0, bottom - top)}px`;
    // Ensure handles can render slightly outside the box (for -4px/+4px offsets)
    ov.style.overflow = 'visible';
    // Hide top/bottom borders when the selection extends beyond the viewport
    ov.style.borderTopWidth = extendsUp ? '0px' : '';
    ov.style.borderBottomWidth = extendsDown ? '0px' : '';
    // Separate handles managed at popovers root (absolute to root)
    const pop = this.$?.popovers || this.shadowRoot.querySelector('.grid-popovers');
    if (pop) {
      if (!this.state.rangeHandleTL) {
        const h = document.createElement('div');
        h.className = 'range-handle';
        h.dataset.corner = 'tl';
        h.setAttribute('draggable', 'false');
        h.addEventListener('pointerdown', (e) => this.#beginFillDrag(e, 'tl'), { capture: true });
        pop.appendChild(h);
        this.state.rangeHandleTL = h;
      }
      if (!this.state.rangeHandleBR) {
        const h = document.createElement('div');
        h.className = 'range-handle';
        h.dataset.corner = 'br';
        h.setAttribute('draggable', 'false');
        h.addEventListener('pointerdown', (e) => this.#beginFillDrag(e, 'br'), { capture: true });
        pop.appendChild(h);
        this.state.rangeHandleBR = h;
      }
      const htl = this.state.rangeHandleTL;
      const hbr = this.state.rangeHandleBR;
      const applyBase = (el) => {
        el.style.position = 'absolute';
        el.style.width = '8px';
        el.style.height = '8px';
        el.style.background = 'var(--core-grid-accent)';
        el.style.boxShadow = '0 0 0 2px #fff';
        el.style.borderRadius = '2px';
        el.style.pointerEvents = 'auto';
        el.style.zIndex = '999';
        el.style.display = 'block';
      };
      applyBase(htl); applyBase(hbr);
      // Absolute corner positions (affordance offset)
      const tlLeft = left - 4;
      const tlTop  = top  - 4;
      const brLeft = right - 4;
      const brTop  = bottom - 4;
      htl.style.left = `${tlLeft}px`;
      htl.style.top  = `${tlTop}px`;
      hbr.style.left = `${brLeft}px`;
      hbr.style.top  = `${brTop}px`;
      // Visibility per spec (mise à jour):
      // - TL cachée si la ligne top sort par le haut (extendsUp)
      // - BR cachée si la ligne bottom sort par le bas (extendsDown)
      // - Contrôle horizontal conservé (zones pinnées)
      let clipLeft = scrollRect.left - rootRect.left;
      let clipRight = scrollRect.right - rootRect.left;
      try {
        const cs = getComputedStyle(this.$?.root);
        const pinL = parseFloat((cs.getPropertyValue('--core-grid-pinned-left-width') || '0').replace('px','')) || 0;
        const pinR = parseFloat((cs.getPropertyValue('--core-grid-pinned-right-width') || '0').replace('px','')) || 0;
        clipLeft += pinL;
        clipRight -= pinR;
      } catch {}
      const eps = 0.5;
      const tlHorizOk = left >= (clipLeft - eps) && left <= (clipRight + eps);
      const brHorizOk = right >= (clipLeft - eps) && right <= (clipRight + eps);
      // TL visible tant que son bord haut n’est pas collé au viewport haut
      // BR visible tant que son bord bas n’est pas collé au viewport bas
      const tlVisible = (top > (clipTop + eps)) && tlHorizOk;
      const brVisible = (bottom < (clipBottom - eps)) && brHorizOk;
      htl.style.display = tlVisible ? 'block' : 'none';
      hbr.style.display = brVisible ? 'block' : 'none';
    }
  }

  /**
   * Clear overlay and logical rectangle selection.
   * @private
   */
  #clearSelectionOverlay() {
    this.state.selectionRect = null;
    this.state.rangePending = false;
    this.state.rangeSelecting = false;
    this.state.rangeAnchor = null;
    // Cancel any fill drag
    this.state.fillSelecting = false;
    this.state.fillCorner = null;
    this.state.fillSourceRect = null;
    this.state.fillTargetRect = null;
    try { this.$?.root?.classList?.remove('dragging'); } catch {}
    if (this.state.rangeOverlayEl) { this.state.rangeOverlayEl.remove(); this.state.rangeOverlayEl = null; }
    if (this.state.rangeHandleTL) { this.state.rangeHandleTL.remove(); this.state.rangeHandleTL = null; }
    if (this.state.rangeHandleBR) { this.state.rangeHandleBR.remove(); this.state.rangeHandleBR = null; }
  }

  /**
   * Removes the visual overlay only (keeps logical selection),
   * used when selection goes out of the virtualized viewport.
   * @private
   */
  #hideSelectionOverlay() {
    if (this.state.rangeOverlayEl) {
      this.state.rangeOverlayEl.remove();
      this.state.rangeOverlayEl = null;
    }
    if (this.state.rangeHandleTL) { this.state.rangeHandleTL.remove(); this.state.rangeHandleTL = null; }
    if (this.state.rangeHandleBR) { this.state.rangeHandleBR.remove(); this.state.rangeHandleBR = null; }
  }

  /**
   * Builds TSV text from the current selectionRect. Returns '' if invalid.
   * @private
   */
  #buildTSVFromSelectionRect() {
    const rect = this.state.selectionRect;
    if (!rect) return '';
    const rows = this.dataController.getRows?.() || [];
    const dataCols = this.#getOrderedColumns() || [];
    if (!rows.length || !dataCols.length) return '';
    const rmin = Math.max(0, Math.min(rect.r1, rect.r2));
    const rmax = Math.min(rows.length - 1, Math.max(rect.r1, rect.r2));
    const cmin = Math.max(0, Math.min(rect.c1, rect.c2));
    const cmax = Math.min(dataCols.length - 1, Math.max(rect.c1, rect.c2));
    if (rmin > rmax || cmin > cmax) return '';
    const lines = [];
    for (let r = rmin; r <= rmax; r += 1) {
      const line = [];
      for (let c = cmin; c <= cmax; c += 1) {
        const col = dataCols[c];
        const value = rows[r]?.[col.field];
        const s = value == null ? '' : String(value).replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
        line.push(s);
      }
      lines.push(line.join('\t'));
    }
    return lines.join('\n');
  }
  /**
   * Begin fill handle drag from a corner.
   * @param {PointerEvent} e
   * @param {'tl'|'br'} corner
   * @private
   */
  #beginFillDrag(e, corner) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    if (!this.state.selectionRect) return;
    // Normalize source rectangle
    const src = this.#normalizeRect(this.state.selectionRect);
    this.state.fillSelecting = true;
    this.state.fillCorner = corner === 'tl' ? 'tl' : 'br';
    this.state.fillSourceRect = { ...src };
    this.state.fillTargetRect = { ...src };
    try { this.$?.root?.classList?.add('dragging'); } catch {}
    this.#updateSelectionOverlay();
  }
  /**
   * Handle pointermove while fillSelecting: updates live target rectangle using pointer location.
   * @param {PointerEvent} e
   * @private
   */
  #onFillMove(e) {
    if (!this.state.fillSelecting || !this.state.fillSourceRect) return;
    const pos = this.#logicalPosFromPointer(e);
    if (!pos) return;
    const rows = this.dataController.getRows?.() || [];
    const cols = this.#getOrderedColumns() || [];
    const maxR = Math.max(0, rows.length - 1);
    const maxC = Math.max(0, cols.length - 1);
    const src = this.state.fillSourceRect;
    const r = Math.max(0, Math.min(maxR, pos.r));
    const c = Math.max(0, Math.min(maxC, pos.c));
    // Extend rectangle from anchor corner
    let next;
    if (this.state.fillCorner === 'tl') {
      next = this.#normalizeRect({ r1: r, c1: c, r2: src.r2, c2: src.c2 });
    } else {
      next = this.#normalizeRect({ r1: src.r1, c1: src.c1, r2: r, c2: c });
    }
    this.state.fillTargetRect = next;
    this.#updateSelectionOverlay();
  }
  /**
   * Handle pointerup after a fill drag: only extends the selection rectangle (no data write).
   * @param {PointerEvent} _e
   * @private
   */
  #onFillUp(_e) {
    if (!this.state.fillSelecting || !this.state.fillSourceRect || !this.state.fillTargetRect) return;
    const src = this.#normalizeRect(this.state.fillSourceRect);
    const trg = this.#normalizeRect(this.state.fillTargetRect);
    this.state.fillSelecting = false;
    this.state.fillCorner = null;
    try { this.$?.root?.classList?.remove('dragging'); } catch {}
    // Si aucune extension, ne rien changer
    if (src.r1 === trg.r1 && src.c1 === trg.c1 && src.r2 === trg.r2 && src.c2 === trg.c2) {
      this.state.fillSourceRect = null;
      this.state.fillTargetRect = null;
      this.#updateSelectionOverlay();
      return;
    }
    // Ne pas écrire de données: on se limite à étendre la zone sélectionnée
    this.state.selectionRect = { ...trg };
    this.state.fillSourceRect = null;
    this.state.fillTargetRect = null;
    this.#updateSelectionOverlay();
    // Optionally move focus according to selectionRange.activeFocus
    try {
      const mode = this.configManager.get()?.selectionRange?.activeFocus || 'anchor';
      if (mode && mode !== 'anchor') {
        const target = mode === 'topLeft' ? { r: trg.r1, c: trg.c1 } : { r: trg.r2, c: trg.c2 };
        this.#focusLogicalCell(target.r, target.c, { preventScroll: true });
      }
    } catch {}
  }
  /**
   * Programmatically focus a logical data cell by row/column indices.
   * Returns true if a focusable cell was found and focused.
   * @param {number} rowIndex
   * @param {number} colIndex data column index (excluding selection/caret columns)
   * @param {{ preventScroll?: boolean }} [opts]
   * @private
   */
  #focusLogicalCell(rowIndex, colIndex, opts = {}) {
    try {
      const selectionCol = this.#shouldRenderSelectionColumn();
      const caretCol = this.#shouldRenderDetailCaretColumn();
      const base = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
      const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${rowIndex + 1}"]`);
      const cellNode = rowNode?.querySelector?.(`[data-colindex="${base + colIndex}"]`);
      if (!cellNode) return false;
      const preventScroll = opts && opts.preventScroll === true;
      try { cellNode.focus?.({ preventScroll }); } catch { cellNode.focus?.(); }
      return true;
    } catch {
      return false;
    }
  }
  /**
   * Normalize a rectangle so that r1<=r2 and c1<=c2.
   * @param {{ r1:number, c1:number, r2:number, c2:number }} rect
   * @returns {{ r1:number, c1:number, r2:number, c2:number }}
   * @private
   */
  #normalizeRect(rect) {
    const r1 = Math.min(rect.r1, rect.r2);
    const r2 = Math.max(rect.r1, rect.r2);
    const c1 = Math.min(rect.c1, rect.c2);
    const c2 = Math.max(rect.c1, rect.c2);
    return { r1, c1, r2, c2 };
  }
  /**
   * Restores focus to the remembered logical cell/row if still present.
   * @param {{ type: 'cell'|'row', rowIndex: number, colIndex?: number } | null} focusState
   * @private
   */
  #restoreFocus(focusState) {
    const logical = focusState || this.state.logicalFocus;
    if (!logical) return;
    const rows = this.$?.virtual?.querySelectorAll?.('.grid-row');
    if (!rows || !rows.length) return;
    const targetRow = Array.from(rows).find(
      (r) => Number(r.getAttribute('aria-rowindex')) === logical.rowIndex + 1
    );
    if (!targetRow) { return; }
    if (logical.type === 'cell' && Number.isFinite(logical.colIndex)) {
      const cell = targetRow.querySelector?.(`[data-colindex="${logical.colIndex}"]`);
      if (cell) {
        if (this.#isUserScrolling()) {
          try { cell.focus?.({ preventScroll: true }); } catch { cell.focus?.(); }
        } else {
          cell.focus?.();
        }
        this.state.logicalFocus = { ...logical };
        return;
      }
    }
    if (this.#isUserScrolling()) {
      try { targetRow.focus?.({ preventScroll: true }); } catch { targetRow.focus?.(); }
    } else {
      targetRow.focus?.();
    }
    if (!this.#isUserScrolling()) this.#scrollRowIntoView(targetRow);
    this.state.logicalFocus = { type: 'row', rowIndex: logical.rowIndex, colIndex: Number.isFinite(logical.colIndex) ? logical.colIndex : this.state.logicalFocus?.colIndex };
  }

  #isUserScrolling() {
    const now = Date.now();
    const user = (this.state.userScrollUntil || 0) > now;
    const nav = (this.state.lastNavUntil || 0) > now;
    return user && !nav;
  }
  /**
   * Updates the right-side dead-zone overlay widths for header and body based on current container size.
   * @private
   */
  #updateDeadZoneOverlay() {
    const total = Number(this.state.lastTotalContentWidth) || 0;
    const headerW = this.$?.headerScroll?.clientWidth || 0;
    const bodyW = this.$?.scroll?.clientWidth || 0;
    // Lire la largeur pinnée à gauche (définie dans #applyPinnedOffsets)
    let pinnedLeft = 0;
    try {
      const cs = getComputedStyle(this.$?.root);
      pinnedLeft = parseFloat((cs.getPropertyValue('--core-grid-pinned-left-width') || '0').replace('px','')) || 0;
    } catch {}
    // Largeur de contenu réellement rendue DANS la zone scroll (header/body): total - pinnedLeft
    const insideScroll = Math.max(0, total - pinnedLeft);
    const headerDead = Math.max(0, headerW - insideScroll);
    const bodyDead = Math.max(0, bodyW - insideScroll);
    if (this.$?.headerScroll) {
      this.$.headerScroll.style.setProperty('--core-grid-dead-right', `${headerDead}px`);
    }
    if (this.$?.body) {
      this.$.body.style.setProperty('--core-grid-dead-right', `${bodyDead}px`);
    }
  }

  #markKeyboardNav() {
    this.state.lastNavUntil = Date.now() + 200;
  }

  // (AG-like) No out-of-DOM Tab jump: rely on logical focus + keyboard handlers when cell exists

  /**
   * Ensures the given cell is visible inside the scroll viewport.
   * - Handles vertical scrolling
   * - Handles horizontal scrolling except for pinned cells
   * @param {HTMLElement} cell
   * @private
   */
  #scrollCellIntoView(cell) {
    if (!cell || !this.$?.scroll) return;
    const scroll = this.$.scroll;
    const cellRect = cell.getBoundingClientRect();
    const viewRect = scroll.getBoundingClientRect();
    // Compute effective horizontal viewport excluding pinned overlays
    let effLeft = viewRect.left;
    let effRight = viewRect.right;
    try {
      const root = this.$?.root;
      if (root) {
        const cs = getComputedStyle(root);
        const pinnedLeft = parseFloat((cs.getPropertyValue('--core-grid-pinned-left-width') || '0').replace('px', '')) || 0;
        const pinnedRight = parseFloat((cs.getPropertyValue('--core-grid-pinned-right-width') || '0').replace('px', '')) || 0;
        effLeft += pinnedLeft;
        effRight -= pinnedRight;
      }
    } catch {}
    // Vertical
    if (cellRect.top < viewRect.top) {
      scroll.scrollTop += (cellRect.top - viewRect.top);
    } else if (cellRect.bottom > viewRect.bottom) {
      scroll.scrollTop += (cellRect.bottom - viewRect.bottom);
    }
    // Horizontal (skip for pinned)
    const pinned = cell.classList.contains('pinned-left') || cell.classList.contains('pinned-right');
    if (!pinned) {
      if (cellRect.left < effLeft) {
        scroll.scrollLeft += (cellRect.left - effLeft);
      } else if (cellRect.right > effRight) {
        scroll.scrollLeft += (cellRect.right - effRight);
      }
    }
  }

  /**
   * Ensures the given row is vertically visible inside the scroll viewport.
   * @param {HTMLElement} rowEl
   * @private
   */
  #scrollRowIntoView(rowEl) {
    if (!rowEl || !this.$?.scroll) return;
    const scroll = this.$.scroll;
    const r = rowEl.getBoundingClientRect();
    const v = scroll.getBoundingClientRect();
    if (r.top < v.top) {
      scroll.scrollTop += (r.top - v.top);
    } else if (r.bottom > v.bottom) {
      scroll.scrollTop += (r.bottom - v.bottom);
    }
  }

  attributeChangedCallback(name, _, newValue) {
    if (!newValue) {
      return;
    }
    if (name === 'data') {
      this.setData(this.#safeJsonParse(newValue));
    }
    if (name === 'columns') {
      this.setColumns(this.#safeJsonParse(newValue));
    }
  }

  /**
  * Completely replaces the grid configuration.
  * Applies the theme, (re)loads data if provided, and triggers a full render.
  * @param {object} config - Full configuration (columns, data, pagination, grouping, etc.)
   */
  setConfig(config = {}) {
    this.#resetPinState();
    this.configManager.replace(config);
    this.#applyTheme(this.configManager.get().theme);
    // Initialize detail open state from config if provided
    const initOpen = (this.configManager.get().detail?.openKeys) || [];
    this.state.detailOpen = new Set(initOpen);
    if (Array.isArray(config.data)) {
      this.dataController.setRows(config.data, { controlled: config.dataMode === 'controlled' });
    }
    this.#render();
  }

  /**
  * Incrementally updates the grid configuration.
  * Synchronizes dependencies (data, pagination, grouping) if needed and re-renders the UI.
  * Emits `grouping-change` and `group-filter-options-change` events when applicable.
  * @param {object} partial - Configuration fragment to merge
   */
  updateConfig(partial = {}) {
    const prevGroupingSignature = this.#getGroupingSignature();
    const prevGroupingOptions = (this.configManager.get().grouping || {});
    const prevNormalize = prevGroupingOptions.filterNormalize;
    const prevFilterBy = Array.isArray(prevGroupingOptions.filterBy) ? prevGroupingOptions.filterBy.slice() : undefined;
    this.configManager.update(partial);
    const nextGroupingSignature = this.#getGroupingSignature();
    const groupingChanged = prevGroupingSignature !== nextGroupingSignature;
    const config = this.configManager.get();
    const hasGroupingUpdate = Object.prototype.hasOwnProperty.call(partial, 'grouping');
    const needsDataSync = groupingChanged || hasGroupingUpdate || Array.isArray(partial.data);
    if (needsDataSync) {
      const sourceRows = Array.isArray(config.data) && config.data.length
        ? config.data
        : this.dataController.getAllRows();
      if (Array.isArray(sourceRows)) {
        this.dataController.setRows(sourceRows, { controlled: config.dataMode === 'controlled' });
      }
    }
    if (groupingChanged) {
      this.state.groupExpansion = new Map();
      this.#emit('grouping-change', { columns: this.#getGroupingOrder(), enabled: this.#isGroupingEnabled() });
    }
    // Emit event when group filter options are modified
    const nextGroupingOptions = (this.configManager.get().grouping || {});
    const nextNormalize = nextGroupingOptions.filterNormalize;
    const nextFilterBy = Array.isArray(nextGroupingOptions.filterBy) ? nextGroupingOptions.filterBy : undefined;
    const filterByChanged = JSON.stringify(prevFilterBy || []) !== JSON.stringify(nextFilterBy || []);
    if (prevNormalize !== nextNormalize || filterByChanged) {
      this.#emit('group-filter-options-change', {
        filterNormalize: nextNormalize,
        filterBy: nextFilterBy
      });
    }
    if (partial.theme) {
      this.#applyTheme(partial.theme);
    }
    // Apply detail openKeys from config if provided
    if (partial.detail && Array.isArray(partial.detail.openKeys)) {
      this.state.detailOpen = new Set(partial.detail.openKeys.filter((k) => k !== undefined && k !== null));
    }
    this.#render();
  }

  /**
  * Replaces the data displayed by the grid.
  * @param {Array<object>} rows - Data rows
  * @param {{ controlled?: boolean }} options - Controlled mode (server-side)
   */
  setData(rows = [], options = {}) {
    const config = this.configManager.get();
    const controlled = options.controlled ?? config.dataMode === 'controlled';
    this.configManager.update({ data: rows });
    this.dataController.setRows(rows, { controlled });
    this.#render();
  }

  setColumns(columns = []) {
    this.#resetPinState();
    this.state.columnOrder = [];
    this.updateConfig({ columns });
  }

  /**
   * Merges i18n label overrides and re-renders texts/tooltips.
   * @param {object} labels - Partial labels object (per README)
   */
  setLabels(labels = {}) {
    this.configManager.updateLabels(labels);
    this.#render();
  }

  /**
   * Appends rows to the current dataset (managed/controlled) and optionally clears the infinite loading flag.
   * @param {Array<object>} rows
   * @param {{ done?: boolean }} options
   */
  appendRows(rows = [], options = {}) {
    const all = this.dataController.getAllRows?.() || [];
    const next = all.concat(Array.isArray(rows) ? rows : []);
    const controlled = this.configManager.get().dataMode === 'controlled';
    this.setData(next, { controlled });
    if (options.done !== false) {
      this.state.infiniteLoading = false;
    }
  }
  /**
   * Sets UI language (affects labels and some formatters).
   * @param {'fr'|'en'|string} locale
   */
  setLanguage(locale) {
    this.configManager.setLocale(locale);
    this.#render();
  }

  /**
   * Enables pagination (managed) and infers the page from current scroll position.
   * Emits a re-render and resets the scroll position to align with the inferred page.
   */
  enablePagination() {
    const pagination = this.configManager.get().pagination || {};
    const previous = this.state.previousPagination;
    const pageSize = previous?.pageSize || pagination.pageSize || 50;
    const totalRows = this.dataController.getRows().length;
    const maxPage = Math.max(1, Math.ceil((totalRows || 0) / pageSize));
    let currentIndex = this.state.virtualRange?.startIndex || 0;
    if (pagination.enabled === false) {
      const viewport = this.$?.scroll || this.$?.body;
      if (viewport) {
        const rowHeight = this.configManager.get().rowHeight || 36;
        currentIndex = Math.floor(viewport.scrollTop / rowHeight);
      }
    }
    this.state.lastPaginationInference = {
      currentIndex,
      pageSize,
      totalRows
    };
    const inferredPage = Math.min(Math.max(1, Math.floor(currentIndex / pageSize) + 1), maxPage);
    this.state.lastPaginationPayload = {
      ...pagination,
      enabled: true,
      page: inferredPage,
      pageSize,
      totalRows
    };
    this.updateConfig({
      pagination: {
        ...pagination,
        enabled: true,
        page: inferredPage,
        pageSize,
        totalRows
      }
    });
    this.state.previousPagination = null;
    requestAnimationFrame(() => this.#resetScrollPosition());
  }

  /**
   * Disables pagination (shows all rows) and stores previous page/pageSize for later restore.
   */
  disablePagination() {
    const pagination = this.configManager.get().pagination || {};
    if (pagination.enabled !== false) {
      this.state.previousPagination = {
        page: pagination.page || 1,
        pageSize: pagination.pageSize || 50
      };
    }
    this.updateConfig({
      pagination: { ...pagination, enabled: false }
    });
  }

  /**
  * Pins a column on the requested side.
   * @param {string} field
   * @param {'left'|'right'} position
   */
  pinColumn(field, position) {
    const column = this.configManager.getColumns().find((col) => col.field === field);
    if (!column) return;
    if (!this.#isColumnPinningAllowed(column)) return;
    const resolvedPosition = this.#resolvePinPosition(position, column);
    if (!resolvedPosition) return;
    if (column.pinned === resolvedPosition) return;
    this.#emit('column-pin-change', { field, pinned: resolvedPosition });
    this.#updateSingleColumn(field, { pinned: resolvedPosition });
  }

/** Unpins the column `field`. */
  unpinColumn(field) {
    const column = this.configManager.getColumns().find((col) => col.field === field);
    if (!column) return;
    if (!this.#isColumnPinningAllowed(column)) return;
    if (!column.pinned) return;
    this.#emit('column-pin-change', { field, pinned: null });
    this.#updateSingleColumn(field, { pinned: undefined });
  }

  /**
  * Updates the CSS tokens of the current theme (see README).
   * @param {object} tokens
   */
  setTheme(tokens = {}) {
    this.configManager.updateTheme(tokens);
    this.#applyTheme(tokens);
    this.#render();
  }

  /**
   * Applies a built-in theme preset: 'light' | 'dark' | 'condensed'.
   * This resets custom theme overrides before applying the preset.
   * @param {'light'|'dark'|'condensed'} preset
   */
  setThemePreset(preset) {
    // Reset existing overrides to avoid mixing tokens across presets
    this.configManager.update({ theme: {}, themePreset: preset });
    // Apply resolved theme tokens to DOM
    this.#applyTheme(this.configManager.get().theme || {});
    this.#render();
  }
  /**
   * Registers a custom cell editor.
   * @param {string} type - Editor type name
   * @param {(ctx: object) => HTMLElement} renderer - Editor renderer factory
   */
  registerEditor(type, renderer) {
    this.editorRegistry.register(type, renderer);
  }

  /**
   * Forces a repaint of visible rows without changing the dataset or columns.
   * Useful after container size changes or theme token updates applied externally.
   */
  repaint() {
    this.#updateVirtualRange();
    this.#paintRows();
    this.#renderDiagnostics();
  }

  enableDebug(enable = true) {
    this.updateConfig({ debug: enable });
  }


  /**
   * Selects all visible rows (managed mode).
   */
  selectAllRows() {
    const rows = this.dataController.getRows();
    this.selectionController.selectAll(rows);
  }

  /**
   * Clears the selection.
   */
  clearSelection() {
    this.selectionController.clear();
  }

/** Returns the currently selected keys. */
  getSelectedKeys() {
    return this.selectionController.getSelectedKeys();
  }

  /**
   * Enables inline editing globally.
   */
  enableEditing() {
    const edit = this.configManager.get().edit || {};
    this.updateConfig({ edit: { ...edit, enabled: true } });
  }

  /**
   * Disables inline editing globally.
   */
  disableEditing() {
    const edit = this.configManager.get().edit || {};
    this.updateConfig({ edit: { ...edit, enabled: false } });
  }

  /**
   * Sets whether a specific column is editable.
   * @param {string} field - Column field
   * @param {boolean} editable - Editability flag
   */
  setColumnEditable(field, editable) {
    if (!field) return;
    const cols = (this.configManager.getColumns() || []).map((c) =>
      c.field === field ? { ...c, editable: !!editable } : c
    );
    this.setColumns(cols);
  }

  /**
   * Sets the editor type and optional params for a specific column.
   * @param {string} field - Column field
   * @param {string} editor - Editor type (e.g., 'text', 'select', 'date', ...)
   * @param {object} [editorParams] - Editor parameters
   */
  setColumnEditor(field, editor, editorParams) {
    if (!field || !editor) return;
    const cols = (this.configManager.getColumns() || []).map((c) =>
      c.field === field ? { ...c, editor, editorParams: editorParams || {} } : c
    );
    this.setColumns(cols);
  }

  /**
   * Programmatically begins editing a cell if editable.
   * @param {number} rowIndex - Absolute row index in the current view
   * @param {string} field - Column field
   * @returns {boolean} true if editing started
   */
  beginEdit(rowIndex, field) {
    if (typeof rowIndex !== 'number' || rowIndex < 0 || !field) return false;
    const col = (this.configManager.getColumns() || []).find((c) => c.field === field);
    if (!col || !this.#isCellEditable(col)) return false;
    const rows = this.#getDisplayRows();
    if (!rows[rowIndex]) return false;
    this.#emit('cell-edit-start', { rowIndex, field, value: rows[rowIndex][field] });
    this.state.editing = { rowIndex, field };
    this.#paintRows();
    return true;
  }

  /**
   * Cancels current editing session (if any).
   * Emits 'cell-edit-cancel'.
   */
  cancelEdit() {
    if (!this.state.editing) return;
    const { rowIndex, field } = this.state.editing;
    const rows = this.#getDisplayRows();
    const value = rows?.[rowIndex]?.[field];
    this.#emit('cell-edit-cancel', { rowIndex, field, value });
    this.state.editing = null;
    this.#paintRows();
  }

  /**
   * Commits current editing session programmatically with an optional value.
   * When value is omitted, the editor's current value is used (if provided by the editor).
   * @param {any} [value]
   */
  commitEdit(value) {
    if (!this.state.editing) return;
    const { rowIndex, field } = this.state.editing;
    this.#commitEdit(rowIndex, field, value);
  }

  /**
  * Sets a key computation function for selection.
   * @param {(row: object) => string|number} getter
   */
  setSelectionKeyGetter(getter) {
    const selection = this.configManager.get().selection || {};
    this.updateConfig({
      selection: {
        ...selection,
        keyGetter: typeof getter === 'function' ? getter : null
      }
    });
  }

  /** Shows the toolbar (export buttons) at the top of the grid. */
  showToolbar() {
    const toolbar = this.configManager.get().toolbar || {};
    this.updateConfig({ toolbar: { ...toolbar, visible: true } });
  }

  /** Hides the export toolbar. */
  hideToolbar() {
    const toolbar = this.configManager.get().toolbar || {};
    this.updateConfig({ toolbar: { ...toolbar, visible: false } });
  }

  /**
   * Opens the detail row for the given key.
   * @param {string|number} key
   * @param {object} [row]
   * @param {number} [rowIndex]
   */
  openRowDetail(key, row, rowIndex) {
    if (key === undefined || key === null) return;
    const detail = this.configManager.get().detail || {};
    if (!detail.enabled) return;
    // Respect onGroups: only allow on leaf rows unless 'group-only'
    if (this.#isGroupingEnabled() && detail.onGroups === 'group-only') {
      // opening a data row is not allowed in group-only mode
      if (row && !row.__group) return;
    }
    // singleOpen: close others
    if (detail.singleOpen && this.state.detailOpen.size) {
      for (const k of Array.from(this.state.detailOpen)) {
        if (k !== key) {
          this.closeRowDetail(k);
        }
      }
    }
    if (!this.state.detailOpen.has(key)) {
      this.state.detailOpen.add(key);
      // LRU: track open order
      const idx = this.state.detailOpenOrder.indexOf(key);
      if (idx !== -1) this.state.detailOpenOrder.splice(idx, 1);
      this.state.detailOpenOrder.push(key);
      // Enforce maxOpen
      const max = this.configManager.get().detail?.maxOpen || 0;
      while (max > 0 && this.state.detailOpenOrder.length > max) {
        const oldest = this.state.detailOpenOrder.shift();
        if (oldest != null && oldest !== key) {
          this.closeRowDetail(oldest);
        }
      }
      // persist open keys if requested (do it BEFORE emitting so listeners see latest)
      this.#syncDetailOpenKeysToConfig();
      this.#emit('detail-open', { key, rowIndex });
      this.#updateVirtualRange();
      this.#paintRows();
      // animate fade-in if enabled
      if (detail.animated !== false) {
        const el = this.$?.virtual?.querySelector?.(`.detail-row`);
        if (el) {
          el.classList.add('detail-fade-in');
          setTimeout(() => el.classList.remove('detail-fade-in'), 220);
        }
      }
    }
  }

  /**
   * Closes the detail row for the given key.
   * @param {string|number} key
   * @param {object} [row]
   * @param {number} [rowIndex]
   */
  closeRowDetail(key, row, rowIndex) {
    if (key === undefined || key === null) return;
    const detail = this.configManager.get().detail || {};
    if (!detail.enabled) return;
    if (this.state.detailOpen.has(key)) {
      // animated close: fade-out then remove
      if (detail.animated !== false) {
        const container = this.$?.virtual;
        const detailEl = container?.querySelector?.(`.detail-row`);
        if (detailEl) {
          detailEl.classList.add('detail-fade-out');
          setTimeout(() => {
            this.state.detailOpen.delete(key);
            const idx = this.state.detailOpenOrder.indexOf(key);
            if (idx !== -1) this.state.detailOpenOrder.splice(idx, 1);
            // Cleanup measured height and observer
            this.state.detailHeights.delete(key);
            if (this.state.detailContent) this.state.detailContent.delete(key);
            if (this.state.detailRaf) {
              cancelAnimationFrame(this.state.detailRaf);
              this.state.detailRaf = null;
            }
            const obs = this.state.detailObservers.get(key);
            if (obs && typeof obs.disconnect === 'function') {
              obs.disconnect();
            }
            this.state.detailObservers.delete(key);
            // persist first so listeners get latest state
            this.#syncDetailOpenKeysToConfig();
            this.#emit('detail-close', { key, rowIndex });
            this.#updateVirtualRange();
            this.#paintRows();
          }, 180);
          return;
        }
      }
      this.state.detailOpen.delete(key);
      const idx = this.state.detailOpenOrder.indexOf(key);
      if (idx !== -1) this.state.detailOpenOrder.splice(idx, 1);
      // Cleanup measured height and observer
      this.state.detailHeights.delete(key);
      if (this.state.detailContent) this.state.detailContent.delete(key);
      if (this.state.detailRaf) {
        cancelAnimationFrame(this.state.detailRaf);
        this.state.detailRaf = null;
      }
      const obs = this.state.detailObservers.get(key);
      if (obs && typeof obs.disconnect === 'function') {
        obs.disconnect();
      }
      this.state.detailObservers.delete(key);
      // persist first so listeners get latest state
      this.#syncDetailOpenKeysToConfig();
      this.#emit('detail-close', { key, rowIndex });
      this.#updateVirtualRange();
      this.#paintRows();
    }
  }

  /**
   * Toggles the detail row for the given key.
   * @param {string|number} key
   * @param {object} [row]
   * @param {number} [rowIndex]
   */
  toggleRowDetail(key, row, rowIndex) {
    if (this.isDetailOpen(key)) {
      this.closeRowDetail(key, row, rowIndex);
    } else {
      this.openRowDetail(key, row, rowIndex);
    }
  }

  /** Returns whether the detail row for `key` is currently open. */
  isDetailOpen(key) {
    return this.state.detailOpen.has(key);
  }

  /** Sets the master/detail renderer function at runtime. */
  setDetailRenderer(renderer) {
    const detail = this.configManager.get().detail || {};
    this.updateConfig({ detail: { ...detail, renderer: typeof renderer === 'function' ? renderer : null } });
  }

  /** Closes all open detail rows. */
  closeAllDetails() {
    if (!this.state.detailOpen.size) return;
    this.state.detailOpen.clear();
    this.state.detailOpenOrder = [];
    this.#updateVirtualRange();
    this.#paintRows();
    this.#syncDetailOpenKeysToConfig();
  }

  /** Invalidates cached height for a given detail key and remeasures if visible. */
  invalidateDetail(key) {
    if (key === undefined || key === null) return;
    this.state.detailHeights.delete(key);
    if (this.state.detailContent) this.state.detailContent.delete(key);
    // if visible, re-render detail area to trigger measurement
    this.#updateVirtualRange();
    this.#paintRows();
  }

  /** Batch open details by keys. */
  openDetails(keys = []) {
    const list = Array.isArray(keys) ? keys : [keys];
    list.forEach((k) => this.openRowDetail(k));
  }
  /** Batch close details by keys. */
  closeDetails(keys = []) {
    const list = Array.isArray(keys) ? keys : [keys];
    list.forEach((k) => this.closeRowDetail(k));
  }
  /** Batch toggle details by keys. */
  toggleDetails(keys = []) {
    const list = Array.isArray(keys) ? keys : [keys];
    list.forEach((k) => this.toggleRowDetail(k));
  }
  /** Returns current open detail keys. */
  getOpenDetailKeys() {
    return Array.from(this.state.detailOpen);
  }

  #syncDetailOpenKeysToConfig() {
    const detail = this.configManager.get().detail || {};
    if (detail.persistent !== true) return;
    const openKeys = Array.from(this.state.detailOpen);
    this.configManager.update({ detail: { ...detail, openKeys } });
    this.#emit('detail-openkeys-change', { openKeys });
  }

  /**
  * Exports data as CSV/XLS.
  * Supported scopes: 'all' | 'page' | 'selection' | 'selection-page' | 'grouped'
   * @param {{ type?: 'csv'|'xls', scope?: string, includeAggregates?: boolean, includeTotals?: boolean }} options
   */
  export(options = {}) {
    if (options?.scope === 'grouped' && this.#isGroupingEnabled()) {
      const { rows, columns } = this.#resolveGroupedExport(options);
    exportData({ rows, columns, ...options });
      return;
    }
    let rows = this.#resolveExportRows(options.scope);
    let columns = this.configManager.getColumns();
    // Detail export integration (non-grouped): append synthetic column if requested
    const detailCfg = this.configManager.get().detail || {};
    const wantDetail = detailCfg.export && detailCfg.export !== 'none';
    if (wantDetail) {
      const detailField = '__core_detail__';
      const detailHeader = 'Detail';
      const withDetail = rows.map((row) => {
        const value = this.#getDetailExportValue(row, detailCfg.export);
        return { ...row, [detailField]: value };
      });
      rows = withDetail;
      columns = [...columns, { field: detailField, headerName: detailHeader }];
    }
    exportData({ rows, columns, ...options });
  }

  /**
   * Returns a normalized column model (ordered, with visibility and pin info).
   * @returns {Array<{field:string, headerName?:string, hidden?:boolean, pinned?:'left'|'right', width?:number, index:number, groupable?:boolean, filterable?:boolean, editable?:boolean}>}
   */
  getColumnsModel() {
    const columns = this.configManager.getColumns() || [];
    const order = this.state.columnOrder?.length ? this.state.columnOrder : columns.map((c) => c.field);
    const byField = new Map(columns.map((c) => [c.field, c]));
    const ordered = order.map((f) => byField.get(f)).filter(Boolean);
    const seen = new Set(ordered.map((c) => c.field));
    columns.forEach((c) => { if (!seen.has(c.field)) ordered.push(c); });
    return ordered.map((c, idx) => ({
      field: c.field,
      headerName: c.headerName,
      hidden: c.hidden === true,
      pinned: c.pinned,
      width: c.width,
      index: idx,
      groupable: c.groupable !== false,
      filterable: c.filterable !== false,
      editable: c.editable !== false
    }));
  }

  /**
   * Applies a complete columns model (order, visibility, pin, widths).
   * Order is given by the array order.
   * @param {Array<{field:string, hidden?:boolean, pinned?:'left'|'right'|undefined, width?:number}>} model
   */
  setColumnsModel(model = []) {
    if (!Array.isArray(model) || !model.length) return;
    const current = this.configManager.getColumns() || [];
    const map = new Map(current.map((c) => [c.field, c]));
    const nextOrder = model.map((m) => m.field).filter((f) => map.has(f));
    const nextColumns = model.map((m) => {
      const base = map.get(m.field);
      if (!base) return null;
      const pinned = !m.pinned || m.pinned === 'none' ? undefined : m.pinned;
      const width = typeof m.width === 'number' ? Math.max(60, Math.floor(m.width)) : base.width;
      return {
        ...base,
        hidden: m.hidden === true,
        pinned,
        width
      };
    }).filter(Boolean);
    // append any untouched columns
    current.forEach((c) => {
      if (!nextOrder.includes(c.field)) {
        nextColumns.push({ ...c });
      }
    });
    this.updateColumns(nextColumns);
    this.state.columnOrder = nextColumns.map((c) => c.field);
    this.#emit('columns-model-change', { columns: this.getColumnsModel() });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  /**
   * Sets the order of columns by fields.
   * @param {string[]} order
   */
  setColumnOrder(order = []) {
    if (!Array.isArray(order) || !order.length) return;
    const columns = this.configManager.getColumns() || [];
    const map = new Map(columns.map((c) => [c.field, c]));
    const reordered = order.map((f) => map.get(f)).filter(Boolean);
    columns.forEach((c) => { if (!order.includes(c.field)) reordered.push(c); });
    this.updateColumns(reordered);
    this.state.columnOrder = reordered.map((c) => c.field);
    this.#emit('column-order-change', { columns: reordered });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  /**
   * Sets visibility for a single column.
   * @param {string} field
   * @param {boolean} visible
   */
  setColumnVisibility(field, visible) {
    if (!field) return;
    const columns = (this.configManager.getColumns() || []).map((c) => (
      c.field === field ? { ...c, hidden: visible === false } : c
    ));
    this.updateColumns(columns);
    this.#emit('column-visibility-change', { field, hidden: visible === false });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  showColumns(fields = []) {
    if (!Array.isArray(fields) || !fields.length) return;
    const set = new Set(fields);
    const columns = (this.configManager.getColumns() || []).map((c) => (
      set.has(c.field) ? { ...c, hidden: false } : c
    ));
    this.updateColumns(columns);
    this.#emit('columns-model-change', { columns: this.getColumnsModel() });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  hideColumns(fields = []) {
    if (!Array.isArray(fields) || !fields.length) return;
    const set = new Set(fields);
    const columns = (this.configManager.getColumns() || []).map((c) => (
      set.has(c.field) ? { ...c, hidden: true } : c
    ));
    this.updateColumns(columns);
    this.#emit('columns-model-change', { columns: this.getColumnsModel() });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  pinColumns(fields = [], pos = 'left') {
    if (!Array.isArray(fields) || !fields.length) return;
    const pinned = pos === 'right' ? 'right' : 'left';
    const set = new Set(fields);
    const columns = (this.configManager.getColumns() || []).map((c) => (
      set.has(c.field) ? { ...c, pinned } : c
    ));
    this.updateColumns(columns);
    fields.forEach((f) => this.#emit('column-pin-change', { field: f, pinned }));
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  unpinColumns(fields = []) {
    if (!Array.isArray(fields) || !fields.length) return;
    const set = new Set(fields);
    const columns = (this.configManager.getColumns() || []).map((c) => {
      if (!set.has(c.field)) return c;
      const copy = { ...c };
      delete copy.pinned;
      return copy;
    });
    this.updateColumns(columns);
    fields.forEach((f) => this.#emit('column-pin-change', { field: f, pinned: undefined }));
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  setColumnWidth(field, width) {
    if (!field || typeof width !== 'number') return;
    const w = Math.max(60, Math.floor(width));
    const columns = (this.configManager.getColumns() || []).map((c) => (
      c.field === field ? { ...c, width: w } : c
    ));
    this.updateColumns(columns);
    this.#emit('column-resize', { columns });
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  openColumnsManager() {
    this.#openColumnsManager(this.$?.toolbar?.querySelector?.('[data-action="columns-manager"]') || this.$?.toolbar);
  }

  closeColumnsManager() {
    this.#closeColumnsManager();
  }

  /**
   * Returns a serializable snapshot of the current UI state (columns, order, widths, visibility,
   * sorting, filters, grouping, detail open keys, selection, pagination).
   * Intended for persistence via localStorage and later restoration with setState().
   * @returns {object}
   */
  getState() {
    const config = this.configManager.get();
    const ordered = this.state.columnOrder && this.state.columnOrder.length
      ? this.state.columnOrder.slice()
      : (config.columns || []).map((c) => c.field);
    const columns = (config.columns || []).map((c) => ({
      field: c.field,
      width: c.width || null,
      pinned: c.pinned || null,
      hidden: c.hidden === true
    }));
    const sorting = this.dataController.sortModel || [];
    const filters = this.dataController.getFilterModel ? this.dataController.getFilterModel() : {};
    const grouping = config.grouping || {};
    const expandedKeys = this.getExpandedKeys?.() || [];
    const detail = config.detail || {};
    const openDetailKeys = this.getOpenDetailKeys?.() || [];
    const pagination = config.pagination || {};
    const selection = this.selectionController?.getSelectedKeys?.() || [];
    return {
      columns,
      columnOrder: ordered,
      sorting,
      filters,
      grouping: {
        enabled: grouping.enabled === true,
        columns: (grouping.columns || []).slice(),
        expandedKeys,
        filterText: grouping.filterText || '',
        filterBy: grouping.filterBy || undefined,
        filterNormalize: grouping.filterNormalize || undefined
      },
      detail: {
        enabled: detail.enabled === true,
        openKeys: openDetailKeys
      },
      pagination: {
        enabled: pagination.enabled !== false,
        page: pagination.page || 1,
        pageSize: pagination.pageSize || 50
      },
      selection
    };
  }

  /**
   * Applies a previously captured state (see getState()).
   * This merges into the current configuration and triggers a render.
   * @param {object} state
   */
  setState(state = {}) {
    if (!state || typeof state !== 'object') return;
    const currentCols = this.configManager.getColumns().map((c) => ({ ...c }));
    // Merge column props by field
    if (Array.isArray(state.columns)) {
      const map = new Map(currentCols.map((c) => [c.field, c]));
      state.columns.forEach((entry) => {
        const col = map.get(entry.field);
        if (!col) return;
        if (typeof entry.width === 'number') col.width = entry.width;
        if (entry.pinned === 'left' || entry.pinned === 'right' || entry.pinned === null) {
          col.pinned = entry.pinned || undefined;
        }
        if (typeof entry.hidden === 'boolean') col.hidden = entry.hidden;
      });
    }
    // Apply column order (reorder columns array)
    let nextColumns = currentCols;
    if (Array.isArray(state.columnOrder) && state.columnOrder.length) {
      const map = new Map(currentCols.map((c) => [c.field, c]));
      nextColumns = state.columnOrder.map((f) => map.get(f)).filter(Boolean);
      // append any missing (new) columns
      currentCols.forEach((c) => { if (!state.columnOrder.includes(c.field)) nextColumns.push(c); });
    }
    const payload = { columns: nextColumns };
    // Sorting / Filters
    if (Array.isArray(state.sorting)) {
      this.dataController.setSortModel(state.sorting);
    }
    if (state.filters && typeof state.filters === 'object') {
      this.dataController.setFilterModel(state.filters);
    }
    // Grouping
    if (state.grouping && typeof state.grouping === 'object') {
      payload.grouping = {
        ...this.configManager.get().grouping,
        enabled: state.grouping.enabled === true,
        columns: Array.isArray(state.grouping.columns) ? state.grouping.columns.filter(Boolean) : undefined,
        filterText: state.grouping.filterText || '',
        filterBy: state.grouping.filterBy || this.configManager.get().grouping.filterBy,
        filterNormalize: state.grouping.filterNormalize || this.configManager.get().grouping.filterNormalize
      };
      if (Array.isArray(state.grouping.expandedKeys)) {
        this.setExpandedKeys?.(state.grouping.expandedKeys);
      }
    }
    // Detail
    if (state.detail && typeof state.detail === 'object') {
      payload.detail = {
        ...this.configManager.get().detail,
        enabled: state.detail.enabled === true
      };
      if (Array.isArray(state.detail.openKeys)) {
        this.openDetails?.(state.detail.openKeys);
      }
    }
    // Pagination
    if (state.pagination && typeof state.pagination === 'object') {
      payload.pagination = {
        ...this.configManager.get().pagination,
        enabled: state.pagination.enabled !== false,
        page: Math.max(1, Number(state.pagination.page) || 1),
        pageSize: Math.max(1, Number(state.pagination.pageSize) || 50)
      };
    }
    // Selection
    if (Array.isArray(state.selection)) {
      const rows = this.dataController.getRows();
      const keySet = new Set(state.selection);
      this.selectionController.clear();
      rows.forEach((row) => {
        const key = this.selectionController.getKey(row);
        if (keySet.has(key)) {
          this.selectionController.setRowSelected(row, true);
        }
      });
    }
    this.updateConfig(payload);
  }

  #resolveExportRows(scope) {
    const allRows = this.dataController.getAllRows?.() || this.configManager.get().data || [];
    const displayedRows = this.#getDisplayRows();
    const selectedKeys = new Set(this.selectionController.getSelectedKeys());
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const keyFor = (row) => this.selectionController.getKey(row);
    if (scope === 'page') {
      return displayedRows;
    }
    if (scope === 'selection') {
      if (!selectionEnabled || !selectedKeys.size) return [];
      return allRows.filter((row) => selectedKeys.has(keyFor(row)));
    }
    if (scope === 'selection-page') {
      if (!selectionEnabled || !selectedKeys.size) return [];
      return displayedRows.filter((row) => selectedKeys.has(keyFor(row)));
    }
    return allRows;
  }

  #getDetailExportValue(row, mode) {
    try {
      const detailCfg = this.configManager.get().detail || {};
      const key = this.selectionController.getKey(row);
      // Prefer explicit extractor if provided
      if (typeof detailCfg.exportExtractor === 'function') {
        // Provide cached html if available
        const html = this.state.detailContent?.get?.(key) || '';
        const out = detailCfg.exportExtractor({ row, key, html, mode });
        return out == null ? '' : String(out);
      }
      // Fallback: use cached rendered HTML if any
      const html = this.state.detailContent?.get?.(key) || '';
      if (!html) return '';
      if (mode === 'html') return html;
      // strip tags for text mode
      return String(html).replace(/<[^>]*>/g, '').replace(/\\s+/g, ' ').trim();
    } catch {
      return '';
    }
  }

  /**
  * Builds rows/columns for grouped export.
  * - Adds a synthetic `Group` column (indentation by level)
  * - Injects configured aggregates into the corresponding columns
   * @param {{ includeAggregates?: boolean, includeTotals?: boolean }} [options]
   * @returns {{ rows: Array<object>, columns: Array<object> }}
   * @private
   */
  #resolveGroupedExport({ includeAggregates = true, includeTotals = true } = {}) {
    const originalColumns = this.configManager.getColumns();
    const grouping = this.configManager.get().grouping || {};
    const aggregations = grouping.aggregations || {};
    const tree = this.dataController.getGroupTree();
    if (!Array.isArray(tree) || !tree.length) {
      return { rows: [], columns: originalColumns };
    }
    // Columns: add a first synthetic "Group" column, keep others, aggregates will fill their matching fields
    const groupColumn = { field: '__group', headerName: 'Group', width: 220 };
    const columns = [groupColumn, ...originalColumns];
    const labelFormatter = typeof grouping.groupLabelFormatter === 'function' ? grouping.groupLabelFormatter : null;
    const rows = [];
    const buildLabel = (node) => {
      const defaultText = `${node.label}: ${node.value} (${node.count})`;
      if (labelFormatter) {
        const out = labelFormatter({ node, aggregates: node.aggregates, level: node.level });
        if (typeof out === 'string') return out;
        // Node instance -> strip textContent for CSV/XLS
        if (out && out.textContent) return out.textContent;
      }
      return defaultText;
    };
    const indent = (level) => '  '.repeat(Math.max(0, level || 0));
    const traverse = (nodes) => {
      nodes.forEach((node) => {
        if (node.__group) {
          if (!node.totalRow || includeTotals) {
            const entry = { __group: `${indent(node.level)}${buildLabel(node)}` };
            if (includeAggregates && node.aggregates) {
              Object.keys(aggregations || {}).forEach((field) => {
                entry[field] = node.aggregates[field];
              });
            }
            rows.push(entry);
          }
          traverse(node.children || []);
          return;
        }
        if (node.__leaf && node.row) {
          const data = {};
          originalColumns.forEach((col) => {
            data[col.field] = node.row[col.field];
          });
          rows.push(data);
        }
      });
    };
    traverse(tree);
    return { rows, columns };
  }

  updateColumns(columns = []) {
    const nextColumns = Array.isArray(columns) && columns.length ? columns : this.configManager.getColumns();
    this.updateConfig({ columns: nextColumns });
  }

  updateRows(partialRows = []) {
    const merged = this.configManager.get().data.map((row, index) => ({
      ...row,
      ...(partialRows[index] || {})
    }));
    this.setData(merged);
  }

  enableGroupingDragDrop() {
    const grouping = this.configManager.get().grouping || {};
    this.updateConfig({ grouping: { ...grouping, groupable: true } });
  }

  disableGroupingDragDrop() {
    const grouping = this.configManager.get().grouping || {};
    this.updateConfig({ grouping: { ...grouping, groupable: false } });
  }

  setGroupingColumns(columns = []) {
    const normalizedColumns = Array.isArray(columns) ? columns.filter(Boolean) : [];
    const grouping = this.configManager.get().grouping || {};
    this.updateConfig({
      grouping: {
        ...grouping,
        enabled: normalizedColumns.length > 0,
        columns: normalizedColumns
      }
    });
  }

  removeGroupingColumn(field) {
    if (!field) return;
    const currentOrder = this.#getGroupingOrder();
    const nextOrder = currentOrder.filter((col) => col !== field);
    this.setGroupingColumns(nextOrder);
  }

  enableGroupFilter() {
    const grouping = this.configManager.get().grouping || {};
    this.updateConfig({ grouping: { ...grouping, filterable: true } });
  }

  disableGroupFilter() {
    const grouping = this.configManager.get().grouping || {};
    this.updateConfig({ grouping: { ...grouping, filterable: false } });
  }

  setGroupingFilter(text = '') {
    const grouping = this.configManager.get().grouping || {};
    const filterText = typeof text === 'string' ? text : String(text ?? '');
    this.updateConfig({
      grouping: {
        ...grouping,
        filterText
      }
    });
    const options = this.configManager.get().grouping || {};
    this.#emit('group-filter-change', {
      text: filterText,
      filterNormalize: options.filterNormalize,
      filterBy: options.filterBy
    });
  }

  registerRenderer(kind, type, renderer) {
    if (kind === 'filter') {
      this.filterRegistry.register(type, renderer);
      return;
    }
    this.logger.warn('registerRenderer : type non supporté', { kind, type });
  }

  registerFilterOperator(name, handler) {
    this.operatorRegistry.register(name, handler);
  }

  setFilterModel(model = {}) {
    this.dataController.setFilterModel(cloneValue(model));
    this.#render();
  }

  getFilterModel() {
    return cloneValue(this.dataController.getFilterModel());
  }

  clearFilter(field) {
    if (!field) {
      this.clearAllFilters();
      return;
    }
    const model = this.getFilterModel();
    if (model[field]) {
      delete model[field];
      this.dataController.setFilterModel(model);
      this.#emit('filter-clear', { field });
      if (this.configManager.get().filterMode === 'controlled') {
        this.#emit('filter-request', { field, filter: null, model });
      }
      this.#render();
    }
  }

  clearAllFilters() {
    this.dataController.setFilterModel({});
    this.#emit('filter-clear', { field: null });
    if (this.configManager.get().filterMode === 'controlled') {
      this.#emit('filter-request', { field: null, filter: null, model: {} });
    }
    this.#render();
  }

  saveFilterPreset(name) {
    if (!name) return;
    this.filterPresets.set(name, this.getFilterModel());
  }

  loadFilterPreset(name) {
    if (!this.filterPresets.has(name)) return;
    const preset = cloneValue(this.filterPresets.get(name));
    this.dataController.setFilterModel(preset);
    this.#emit('filter-preset-loaded', { name, model: preset });
    if (this.configManager.get().filterMode === 'controlled') {
      this.#emit('filter-request', { field: null, filter: null, model: preset });
    }
    this.#render();
  }

  #cacheElements() {
    const header = this.shadowRoot.querySelector('.grid-header');
    const headerScroll = header.querySelector('.grid-header-scroll');
    const headerCenter = headerScroll.querySelector('.grid-header-center');
    const headerLeft = header.querySelector('.grid-header-left');
    const headerRight = header.querySelector('.grid-header-right');
    const body = this.shadowRoot.querySelector('.grid-body');
    const scroll = body.querySelector('.grid-scroll');
    const rowsContainer = scroll.querySelector('.grid-rows');
    const popovers = this.shadowRoot.querySelector('.grid-popovers');
    this.$ = {
      root: this.shadowRoot.querySelector('.grid-root'),
      toolbar: this.shadowRoot.querySelector('.grid-toolbar'),
      rowsInfo: this.shadowRoot.querySelector('.rows-info'),
      groupPanel: this.shadowRoot.querySelector('.grid-group-panel'),
      groupPanelDropzone: this.shadowRoot.querySelector('.group-panel-dropzone'),
      groupPanelFilter: this.shadowRoot.querySelector('.group-panel-filter'),
      header,
      headerScroll,
      headerCenter,
      headerLeft,
      headerRight,
      body,
      scroll,
      rows: rowsContainer,
      virtual: rowsContainer.querySelector('.grid-virtual'),
      popovers,
      empty: this.shadowRoot.querySelector('.grid-empty'),
      pagination: this.shadowRoot.querySelector('.grid-pagination'),
      diagnostics: this.shadowRoot.querySelector('.diagnostics')
    };
    // ARIA role on the rows container for assistive navigation
    if (this.$?.rows) {
      this.$.rows.setAttribute('role', 'treegrid');
    }
  }

  #bindToolbar() {
    this.$.toolbar.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const action = button.dataset.action;
      if (action === 'export-csv') {
        this.#handleExportRequest('csv', button);
      }
      if (action === 'export-xls') {
        this.#handleExportRequest('xls', button);
      }
      if (action === 'columns-manager') {
        this.#toggleColumnsManager(button);
      }
    });
    // Ensure a "Columns" button exists on the left area
    const left = this.$?.toolbar?.querySelector?.('.toolbar-left');
    if (left && !left.querySelector('[data-action="columns-manager"]')) {
      const btn = document.createElement('button');
      const labels = this.configManager.get().labels || {};
      const cm = labels.columnManager || {};
      btn.textContent = cm.title || 'Columns';
      btn.dataset.action = 'columns-manager';
      left.appendChild(btn);
    }
  }

  #bindGroupPanel() {
    if (!this.$?.groupPanelDropzone) return;
    const dropzone = this.$.groupPanelDropzone;
    dropzone.addEventListener('dragover', (event) => {
      // Always prevent default behavior on dragover to allow drop (Safari/Firefox)
      const grouping = this.configManager.get().grouping || {};
      if (grouping.groupable === false) return;
      event.preventDefault();
      dropzone.classList.add('drag-over');
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy';
      }
    });
    dropzone.addEventListener('dragleave', (event) => {
      if (!event.currentTarget?.contains(event.relatedTarget)) {
        dropzone.classList.remove('drag-over');
      }
    });
    dropzone.addEventListener('drop', (event) => {
      const grouping = this.configManager.get().grouping || {};
      event.preventDefault();
      dropzone.classList.remove('drag-over');
      if (grouping.groupable === false) return;
      this.#handleGroupPanelDrop(event);
    });
    if (this.$?.groupPanelFilter) {
      this.$.groupPanelFilter.addEventListener('input', (event) => {
        const grouping = this.configManager.get().grouping || {};
        if (grouping.filterable === false) return;
        this.setGroupingFilter(event.target.value);
      });
    }
  }

  #handleExportRequest(type, anchor) {
    const options = this.#getExportMenuOptions();
    const paginationEnabled = this.configManager.get().pagination?.enabled !== false;
    const forceMenu = paginationEnabled || this.#isGroupingEnabled();
    if (!forceMenu && options.length <= 1) {
      this.export({ type, scope: options[0].scope });
      return;
    }
    this.#toggleExportMenu(type, anchor, options);
  }

  #getExportMenuOptions() {
    const config = this.configManager.get();
    const menuLabels = config.labels?.exportMenu || {};
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const selectedCount = this.selectionController.getSelectedKeys().length;
    const paginationEnabled = config.pagination?.enabled !== false;
    const translate = (key, fallback) => menuLabels[key] || fallback;
    const options = [
      { scope: 'all', label: translate('all', 'All rows'), disabled: false }
    ];
    if (this.#isGroupingEnabled()) {
      options.unshift({ scope: 'grouped', label: translate('grouped', 'Grouped export'), disabled: false });
    }
    if (paginationEnabled) {
      options.push({ scope: 'page', label: translate('page', 'Current page'), disabled: false });
    }
    if (selectionEnabled) {
      options.push({
        scope: 'selection',
        label: translate('selection', 'Selected rows'),
        disabled: selectedCount === 0
      });
      if (paginationEnabled) {
        options.push({
          scope: 'selection-page',
          label: translate('selectionPage', 'Selected rows (page)'),
          disabled: selectedCount === 0
        });
      }
    }
    return options;
  }

  #toggleExportMenu(type, anchor, options) {
    if (this.state.activeExportMenu) {
      this.#closeExportMenu();
    }
    const menu = document.createElement('div');
    menu.className = 'export-menu';
    options.forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      button.disabled = option.disabled;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (option.disabled) return;
        this.#closeExportMenu();
        this.export({ type, scope: option.scope });
      });
      menu.appendChild(button);
    });
    this.$.toolbar.appendChild(menu);
    this.state.activeExportMenu = { element: menu, anchor };
    this.#repositionExportMenu();
  }

  #repositionExportMenu() {
    const menuState = this.state.activeExportMenu;
    if (!menuState?.element || !menuState.anchor) return;
    const toolbarRect = this.$.toolbar.getBoundingClientRect();
    const anchorRect = menuState.anchor.getBoundingClientRect();
    const left = anchorRect.right - toolbarRect.left - menuState.element.offsetWidth;
    const top = anchorRect.bottom - toolbarRect.top + 4;
    menuState.element.style.left = `${left}px`;
    menuState.element.style.top = `${top}px`;
  }

  #closeExportMenu() {
    if (!this.state.activeExportMenu?.element) return;
    this.state.activeExportMenu.element.remove();
    this.state.activeExportMenu = null;
  }

  #bindScroll() {
    this.$.scroll.addEventListener('scroll', () => {
      const focusState = this.#rememberFocus();
      this.#updateVirtualRange();
      this.#paintRows();
      // Keep rectangle selection overlay in sync with scroll and virtualization
      if (this.state.selectionRect) this.#updateSelectionOverlay();
      if (this.$?.headerScroll) {
        this.$.headerScroll.scrollLeft = this.$.scroll.scrollLeft;
      }
      this.#syncVerticalScrollbarGap();
      if (this.state.activeFilterElement && this.state.activeFilterAnchor) {
        this.#repositionFilterPopover(this.state.activeFilterElement, this.state.activeFilterAnchor);
      }
      if (this.state.activePinElement && this.state.activePinAnchor) {
        this.#repositionPinPopover();
      }
      this.#restoreFocus(focusState);
      // Infinite scroll trigger (minimal)
      const inf = (this.configManager.get().infiniteScroll || {});
      const pagination = this.configManager.get().pagination || {};
      if (inf.enabled === true && pagination.enabled === false && this.$?.scroll && !this.state.infiniteLoading) {
        const view = this.$.scroll;
        const remaining = (view.scrollHeight - (view.scrollTop + view.clientHeight));
        if (remaining <= Math.max(0, Number(inf.thresholdPx) || 400)) {
          const all = this.dataController.getAllRows?.() || [];
          const limit = Math.max(1, Number(inf.pageSize) || 200);
          this.state.infiniteLoading = true;
          this.#emit('data-request', { offset: all.length, limit });
        }
      }
    });
  }

  #bindOutsideClick() {
    this.outsideClickHandler = (event) => {
      const path = event.composedPath();
      if (this.state.activeFilterElement) {
        if (path.includes(this.state.activeFilterElement)) return;
        if (path.some((node) => node instanceof HTMLElement && node.classList?.contains('filter-button'))) {
          return;
        }
        this.#closeFilterPopover();
      }
      if (this.state.activePinElement) {
        if (path.includes(this.state.activePinElement)) return;
        if (path.includes(this.state.activePinAnchor)) return;
        if (path.some((node) => node instanceof HTMLElement && node.classList?.contains('pin-button'))) {
          return;
        }
        this.#closePinPopover();
      }
      if (this.state.activeExportMenu?.element) {
        if (path.includes(this.state.activeExportMenu.element)) return;
        if (path.includes(this.state.activeExportMenu.anchor)) return;
        this.#closeExportMenu();
      }
      if (this.state.activeSelectionMenu?.element) {
        if (path.includes(this.state.activeSelectionMenu.element)) return;
        this.#closeSelectionMenu();
      }
      // Memorize clicked cell indices (for reliable refocus after repaint)
      let clickedCellRowIndex = null;
      let clickedCellColIndex = null;
      const clickedCell = (event.target && event.target.closest) ? event.target.closest('.grid-cell') : null;
      if (clickedCell && this.$?.virtual?.contains?.(clickedCell)) {
        const rowEl = clickedCell.closest?.('.grid-row');
        const rowAttr = rowEl?.getAttribute('aria-rowindex');
        const colAttr = clickedCell.getAttribute('data-colindex');
        const r = rowAttr ? Number(rowAttr) - 1 : NaN;
        const c = colAttr ? Number(colAttr) : NaN;
        if (Number.isFinite(r) && Number.isFinite(c)) {
          clickedCellRowIndex = r;
          clickedCellColIndex = c;
        }
      }
      // Outside click while editing: commit via blur and let focus move to clicked target
      if (this.state.editing) {
        const editCell = this.shadowRoot?.querySelector?.('.grid-cell.editing');
        const withinEdit = editCell ? path.includes(editCell) : false;
        const withinCalendar = path.some((node) => node instanceof HTMLElement && node.classList?.contains('cg-date-popover'));
        if (!withinEdit && !withinCalendar) {
          const editorEl = editCell?.querySelector?.('input,select,textarea');
          // Détermine la cellule cliquée dans la grille (si applicable)
          const targetEl = event.target;
          const targetCell = targetEl && targetEl.closest ? targetEl.closest('.grid-cell') : null;
          // Armer le flag pour inhiber tout refocus interne, puis blur immédiat
          this.state.suppressPostEditFocus = true;
          try { editorEl?.blur(); } catch {}
          if (this.state.editing) {
            // Fermer l'édition sans navigation implicite si le blur n'a pas suffi
            this.state.editing = null;
            this.#paintRows();
          }
          // Refocus explicite de la cellule cliquée (après repaint)
          requestAnimationFrame(() => {
            if (Number.isFinite(clickedCellRowIndex) && Number.isFinite(clickedCellColIndex)) {
              const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${clickedCellRowIndex + 1}"]`);
              const cellNode = rowNode?.querySelector?.(`[data-colindex="${clickedCellColIndex}"]`);
              if (cellNode) {
                try { cellNode.tabIndex = 0; cellNode.focus(); } catch {}
                this.#scrollCellIntoView(cellNode);
                return;
              }
            }
            if (targetCell && this.$?.virtual?.contains?.(targetCell)) {
              try { targetCell.tabIndex = 0; targetCell.focus(); } catch {}
              this.#scrollCellIntoView(targetCell);
            }
          });
        }
      }
    };
    this.shadowRoot.addEventListener('mousedown', this.outsideClickHandler);
  }

  #resetPinState() {
    this.#closePinPopover(true);
    this.state.pinBoundaries = { right: null };
  }

  #applyTheme(theme = {}) {
    // Clear previous Core Grid CSS variables to avoid stale tokens when switching presets
    try {
      const props = Array.from(this.style).filter((name) => name.startsWith('--core-grid-'));
      props.forEach((name) => this.style.removeProperty(name));
    } catch {}
    Object.entries(theme || {}).forEach(([token, value]) => {
      this.style.setProperty(token.startsWith('--') ? token : `--${token}`, value);
    });
  }

  #getFilterTrigger(column) {
    return column.filterTrigger || this.configManager.get().filterTrigger || 'blur';
  }

  #shouldRenderSelectionColumn() {
    const selection = this.configManager.get().selection || {};
    return selection.mode === 'multi' && selection.showCheckboxes === true;
  }

  #getSelectionColumnWidth() {
    const selection = this.configManager.get().selection || {};
    return selection.columnWidth || SELECTION_COLUMN_WIDTH;
  }

  #getAllowedPinDirections() {
    const allowed = this.configManager.get().columnPinning?.allowedPositions;
    if (this.configManager.get().columnPinning?.enabled === false || allowed === 'none') {
      return { left: false, right: false };
    }
    if (allowed === 'left') {
      return { left: true, right: false };
    }
    if (allowed === 'right') {
      return { left: false, right: true };
    }
    return { left: true, right: true };
  }

  #isPinDirectionAllowed(direction) {
    if (!direction) return true;
    const allowed = this.#getAllowedPinDirections();
    if (direction === 'left') return allowed.left;
    if (direction === 'right') return allowed.right;
    return true;
  }

  #resolvePinPosition(requested, column) {
    const directions = this.#getAllowedPinDirections();
    const candidates = [
      requested,
      column?.preferredPin,
      this.#getDefaultPinPosition(),
      directions.left ? 'left' : null,
      directions.right ? 'right' : null
    ];
    for (const candidate of candidates) {
      if (!candidate) continue;
      if (this.#isPinDirectionAllowed(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  #isPinningGloballyEnabled() {
    const pinning = this.configManager.get().columnPinning || {};
    if (pinning.enabled === false) return false;
    const allowed = this.#getAllowedPinDirections();
    return allowed.left || allowed.right;
  }

  #getDefaultPinPosition() {
    const preference = this.configManager.get().columnPinning?.defaultPosition;
    if (preference === 'right' && this.#isPinDirectionAllowed('right')) {
      return 'right';
    }
    if (preference === 'left' && this.#isPinDirectionAllowed('left')) {
      return 'left';
    }
    if (this.#isPinDirectionAllowed('left')) return 'left';
    if (this.#isPinDirectionAllowed('right')) return 'right';
    return null;
  }

  #isColumnPinningAllowed(column) {
    if (!column) return false;
    if (!this.#isPinningGloballyEnabled()) return false;
    const directions = this.#getAllowedPinDirections();
    return column.enablePinning !== false && (directions.left || directions.right);
  }

  #toggleFilterPopover(column, anchor) {
    if (this.state.activeFilterField === column.field) {
      this.#closeFilterPopover();
      return;
    }
    this.#closePinPopover(true);
    this.#closeFilterPopover(true);
    const renderer = this.filterRegistry.get(column.filterType || 'text');
    if (!renderer) {
      this.logger.warn('Aucun renderer de filtre trouvé', { type: column.filterType });
      return;
    }
    const context = {
      column,
      currentValue: this.dataController.getFilterModel()?.[column.field],
      params: column.filterParams || {},
      rows: this.#getDisplayRows(),
      allRows: this.dataController.getAllRows ? this.dataController.getAllRows() : this.dataController.getRows(),
      trigger: this.#getFilterTrigger(column),
      apply: (payload) => this.#applyFilter(column.field, payload),
      close: () => this.#closeFilterPopover(),
      clear: () => this.clearFilter(column.field),
      labels: this.configManager.get().labels
    };
    const popover = renderer(context);
    if (!(popover instanceof HTMLElement)) {
      this.logger.warn('Le renderer de filtre doit retourner un élément DOM', { type: column.filterType });
      return;
    }
    popover.addEventListener('mousedown', (event) => event.stopPropagation());
    popover.addEventListener('click', (event) => event.stopPropagation());
    popover.addEventListener('keydown', (event) => event.stopPropagation());
    this.$.popovers.appendChild(popover);
    popover.style.left = '0px';
    this.#repositionFilterPopover(popover, anchor);
    const filterButton = anchor.querySelector('.filter-button');
    filterButton?.classList.add('active');
    this.state.activeFilterField = column.field;
    this.state.activeFilterElement = popover;
    this.state.activeFilterAnchor = anchor;
    this.#emit('filter-open', { column });
  }

  #closeFilterPopover(silent = false) {
    if (!this.state.activeFilterElement) return;
    this.state.activeFilterElement.remove();
    if (this.state.activeFilterAnchor) {
      const button = this.state.activeFilterAnchor.querySelector('.filter-button');
      button?.classList.toggle('active', Boolean(this.dataController.getFilterModel()?.[this.state.activeFilterField]));
    }
    const closedField = this.state.activeFilterField;
    this.state.activeFilterField = null;
    this.state.activeFilterAnchor = null;
    this.state.activeFilterElement = null;
    if (!silent) {
      this.#emit('filter-close', { field: closedField });
    }
  }

  #applyFilter(field, payload = {}) {
    const model = { ...this.dataController.getFilterModel() };
    const hasValue = payload && hasFilterValue(payload.value);
    if (hasValue) {
      model[field] = {
        field,
        value: payload.value,
        operator: payload.operator || 'contains',
        type: payload.type || 'text'
      };
    } else {
      delete model[field];
    }
    this.dataController.setFilterModel(model);
    this.#render();
    if (this.configManager.get().filterMode === 'controlled') {
      this.#emit('filter-request', { field, filter: model[field] || null, model });
    }
    this.#emit('filter-apply', { field, filter: model[field] || null });
  }

  #filterIconSVG() {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" fill="currentColor"></path>
      </svg>
    `;
  }

  #pinIconSVG() {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M14 2l6 6-4.5 4.5V19l-3 2-3-2v-6.5L5 8l6-6h3z" fill="currentColor"></path>
      </svg>
    `;
  }

  #repositionFilterPopover(popover, anchor) {
    requestAnimationFrame(() => {
      if (!this.state.activeFilterAnchor) return;
      const rootRect = this.$.root.getBoundingClientRect();
      const anchorRect = anchor.getBoundingClientRect();
      let left = anchorRect.left - rootRect.left;
      const popWidth = popover.offsetWidth;
      const availableWidth = this.$?.root?.clientWidth || rootRect.width;
      const maxLeft = Math.max(0, availableWidth - popWidth);
      left = Math.max(0, Math.min(left, maxLeft));
      popover.style.left = `${left}px`;
      const headerRect = this.$.header.getBoundingClientRect();
      const top = headerRect.bottom - rootRect.top + 4;
      popover.style.top = `${top}px`;
    });
  }

  #isColumnFilterable(column) {
    return column.filterable !== false;
  }

  #createFilterButton(column, cell) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter-button';
    button.dataset.field = column.field;
    button.setAttribute('aria-label', `Filtrer ${column.headerName || column.field}`);
    if (this.dataController.getFilterModel()?.[column.field]) {
      button.classList.add('active');
    }
    button.innerHTML = this.#filterIconSVG();
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.#toggleFilterPopover(column, cell);
    });
    return button;
  }

  #createPinButton(column) {
    if (!this.#isColumnPinningAllowed(column)) {
      return null;
    }
    const labels = this.#getPinTranslations();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pin-button';
    button.dataset.field = column.field;
    button.innerHTML = this.#pinIconSVG();
    const label = column.pinned ? labels.unpin : labels.pin;
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', column.pinned ? 'true' : 'false');
    if (column.pinned) {
      button.classList.add('active', column.pinned === 'right' ? 'pin-right' : 'pin-left');
    }
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const plan = this.#getPinInteractionPlan(column);
      if (!plan || plan.type === 'none') {
        return;
      }
      if (plan.type === 'immediate') {
        this.#closePinPopover(true);
        plan.handler();
        return;
      }
      this.#togglePinPopover(column, button, plan.options);
    });
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        button.click();
      }
    });
    return button;
  }

  #getPinTranslations() {
    const locale = (this.configManager.get().locale || 'fr').toLowerCase();
    if (locale.startsWith('fr')) {
      return {
        pin: 'Épingler la colonne',
        pinLeft: 'Épingler à gauche',
        pinRight: 'Épingler à droite',
        unpin: "Retirer l'épingle"
      };
    }
    return {
      pin: 'Pin column',
      pinLeft: 'Pin to left',
      pinRight: 'Pin to right',
      unpin: 'Unpin column'
    };
  }

  #getPinInteractionPlan(column) {
    const allowed = this.#getAllowedPinDirections();
    const allowedCount = Number(allowed.left) + Number(allowed.right);
    if (allowedCount === 0) {
      return { type: 'none' };
    }
    const labels = this.#getPinTranslations();
    const direction = allowed.left ? 'left' : allowed.right ? 'right' : null;
    if (!column.pinned && allowedCount === 1 && direction) {
      return {
        type: 'immediate',
        handler: () => this.pinColumn(column.field, direction)
      };
    }
    if (column.pinned && allowedCount === 1) {
      return {
        type: 'immediate',
        handler: () => this.unpinColumn(column.field)
      };
    }
    const options = [];
    if (!column.pinned) {
      if (allowed.left) {
        options.push({
          label: labels.pinLeft,
          action: () => this.pinColumn(column.field, 'left')
        });
      }
      if (allowed.right) {
        options.push({
          label: labels.pinRight,
          action: () => this.pinColumn(column.field, 'right')
        });
      }
    } else {
      if (column.pinned !== 'left' && allowed.left) {
        options.push({
          label: labels.pinLeft,
          action: () => this.pinColumn(column.field, 'left')
        });
      }
      if (column.pinned !== 'right' && allowed.right) {
        options.push({
          label: labels.pinRight,
          action: () => this.pinColumn(column.field, 'right')
        });
      }
      options.push({
        label: labels.unpin,
        action: () => this.unpinColumn(column.field)
      });
    }
    if (!options.length) {
      return {
        type: 'immediate',
        handler: () => this.unpinColumn(column.field)
      };
    }
    return { type: 'menu', options };
  }

  #togglePinPopover(column, anchor, options = []) {
    if (!options.length) return;
    if (this.state.activePinField === column.field) {
      this.#closePinPopover();
      return;
    }
    this.#closePinPopover(true);
    this.#closeFilterPopover(true);
    const popover = document.createElement('div');
    popover.className = 'pin-popover';
    const buttons = [];
    options.forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      button.tabIndex = 0;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        this.#closePinPopover(true);
        option.action();
      });
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.#closePinPopover();
        }
      });
      popover.appendChild(button);
      buttons.push(button);
    });
    popover.addEventListener('mousedown', (event) => event.stopPropagation());
    popover.addEventListener('click', (event) => event.stopPropagation());
    popover.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.#closePinPopover();
      }
    });
    this.$.popovers.appendChild(popover);
    this.state.activePinField = column.field;
    this.state.activePinElement = popover;
    this.state.activePinAnchor = anchor;
    this.#repositionPinPopover();
    requestAnimationFrame(() => buttons[0]?.focus());
  }

  #openColumnMenu(anchorCell, column) {
    // Close other popovers
    this.#closePinPopover(true);
    this.#closeFilterPopover(true);
    if (this.state.activeColumnMenu?.element) {
      this.state.activeColumnMenu.element.remove();
      this.state.activeColumnMenu = null;
    }
    const menu = document.createElement('div');
    // Reuse pin-popover styles for consistency
    menu.className = 'pin-popover';
    const addBtn = (label, handler) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        handler();
        this.#closeColumnMenu();
      });
      menu.appendChild(button);
    };
    addBtn('Auto-fit column width', () => this.#autoFitColumn(column.field));
    addBtn('Hide column', () => this.#setColumnHidden(column.field, true));
    menu.addEventListener('mousedown', (e) => e.stopPropagation());
    menu.addEventListener('click', (e) => e.stopPropagation());
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.#closeColumnMenu();
      }
    });
    this.$.popovers.appendChild(menu);
    this.state.activeColumnMenu = { element: menu, anchor: anchorCell };
    this.#repositionColumnMenu();
  }

  #closeColumnMenu() {
    if (!this.state.activeColumnMenu?.element) return;
    this.state.activeColumnMenu.element.remove();
    this.state.activeColumnMenu = null;
  }

  #repositionColumnMenu() {
    const menuState = this.state.activeColumnMenu;
    if (!menuState?.element || !menuState.anchor) return;
    const rootRect = this.$.root.getBoundingClientRect();
    const anchorRect = menuState.anchor.getBoundingClientRect();
    const left = Math.max(0, Math.min(
      anchorRect.left - rootRect.left,
      (this.$?.root?.clientWidth || rootRect.width) - menuState.element.offsetWidth
    ));
    const headerRect = this.$.header.getBoundingClientRect();
    const top = headerRect.bottom - rootRect.top + 4;
    menuState.element.style.left = `${left}px`;
    menuState.element.style.top = `${top}px`;
  }

  #setColumnHidden(field, hidden = true) {
    const columns = (this.configManager.getColumns() || []).map((col) => (
      col.field === field ? { ...col, hidden: hidden === true } : col
    ));
    this.updateConfig({ columns });
  }

  #autoFitColumn(field) {
    const columns = this.configManager.getColumns() || [];
    const column = columns.find((c) => c.field === field);
    if (!column) return;
    // Create a text measurement host (uses grid font)
    const measureHost = document.createElement('div');
    measureHost.style.position = 'absolute';
    measureHost.style.visibility = 'hidden';
    measureHost.style.left = '-10000px';
    measureHost.style.top = '0';
    measureHost.style.whiteSpace = 'nowrap';
    measureHost.style.font = getComputedStyle(this.$.root).font;
    this.shadowRoot.appendChild(measureHost);
    const span = document.createElement('span');
    measureHost.appendChild(span);

    // 1) Mesure du contenu (échantillon de lignes visibles)
    let contentMax = 0;
    const rows = this.#getDisplayRows().filter((r) => !r.__group && !r.__detail);
    for (let i = 0; i < Math.min(rows.length, 50); i += 1) {
      const s = String(rows[i]?.[field] ?? '');
      span.textContent = s;
      contentMax = Math.max(contentMax, span.offsetWidth);
    }
    const contentPadding = 16 + 16; // approximation padding body L/R
    const contentNeeded = Math.ceil(contentMax + contentPadding);

    // 2) Mesure du header (libellé + icônes + paddings + poignée de resize)
    let headerNeeded = 0;
    try {
      const cell = this.$?.header?.querySelector?.(`.grid-header-cell[data-field="${field}"]`);
      if (cell) {
        const cs = getComputedStyle(cell);
        const padL = parseFloat(cs.paddingLeft) || 0;
        const padR = parseFloat(cs.paddingRight) || 0;
        const handle = cell.querySelector('.resize-handle');
        const handleW = handle ? (handle.getBoundingClientRect().width || 5) : 5;
        const afford = cell.querySelector('.column-affordances');
        const affordW = afford ? (afford.getBoundingClientRect().width || 0) : 0;
        // libellé exact
        span.textContent = String(column.headerName || column.field);
        const labelW = span.offsetWidth || 0;
        headerNeeded = Math.ceil(labelW + affordW + padL + padR + handleW);
      } else {
        // fallback: mesure du seul libellé si la cellule n'est pas disponible
        span.textContent = String(column.headerName || column.field);
        headerNeeded = Math.ceil(span.offsetWidth + 16 + 16 + 5);
      }
    } catch {
      // fallback robuste
      span.textContent = String(column.headerName || column.field);
      headerNeeded = Math.ceil(span.offsetWidth + 16 + 16 + 5);
    }

    measureHost.remove();

    // 3) Décision finale (clampée)
    const minClamp = 60;
    const maxClamp = 600;
    const width = Math.max(minClamp, Math.min(maxClamp, Math.max(contentNeeded, headerNeeded)));
    const next = columns.map((c) => (c.field === field ? { ...c, width } : c));
    this.updateConfig({ columns: next });
  }

  #closePinPopover(silent = false) {
    if (!this.state.activePinElement) return;
    this.state.activePinElement.remove();
    const anchor = this.state.activePinAnchor;
    this.state.activePinElement = null;
    this.state.activePinAnchor = null;
    const closedField = this.state.activePinField;
    this.state.activePinField = null;
    if (anchor && !silent) {
      anchor.focus();
    }
    if (!silent && closedField) {
      this.#emit('pin-menu-close', { field: closedField });
    }
  }

  /**
   * Opens/closes the Column Manager popup.
   */
  #toggleColumnsManager(anchor) {
    if (this.state.activeColumnsManager?.element) {
      this.#closeColumnsManager();
      return;
    }
    this.#openColumnsManager(anchor);
  }

  #openColumnsManager(anchor) {
    this.#closeColumnsManager(true);
    const labels = this.configManager.get().labels || {};
    const cmLabels = labels.columnManager || {};
    const popup = document.createElement('div');
    popup.className = 'column-manager';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', cmLabels.title || 'Column manager');

    const title = document.createElement('div');
    title.className = 'cm-title';
    title.textContent = cmLabels.title || 'Columns';
    popup.appendChild(title);

    // Scrollable area containing the sticky head and the list
    const scroll = document.createElement('div');
    scroll.className = 'cm-scroll';
    popup.appendChild(scroll);

    // Sticky head to label controls (visibility / pin)
    const head = document.createElement('div');
    head.className = 'cm-head';
    const headDrag = document.createElement('span');
    headDrag.className = 'cm-drag';
    headDrag.textContent = '';
    const headLabel = document.createElement('span');
    headLabel.className = 'cm-label';
    headLabel.textContent = '';
    const headVisible = document.createElement('span');
    headVisible.className = 'cm-head-visible';
    headVisible.textContent = '👁';
    headVisible.title = cmLabels.visible || 'Visible';
    headVisible.setAttribute('aria-hidden', 'true');
    const headPin = document.createElement('span');
    headPin.className = 'cm-head-pin';
    headPin.textContent = '📌';
    headPin.title = cmLabels.pin || 'Pin';
    headPin.setAttribute('aria-hidden', 'true');
    head.append(headDrag, headLabel, headVisible, headPin);
    scroll.appendChild(head);

    const list = document.createElement('div');
    list.className = 'cm-list';
    scroll.appendChild(list);

    const columns = this.configManager.getColumns() || [];
    const order = this.state.columnOrder?.length ? this.state.columnOrder.slice() : columns.map((c) => c.field);
    const byField = new Map(columns.map((c) => [c.field, c]));
    const ordered = order.map((f) => byField.get(f)).filter(Boolean);
    const seen = new Set(ordered.map((c) => c.field));
    columns.forEach((c) => { if (!seen.has(c.field)) ordered.push(c); });

    const makeRow = (col) => {
      const row = document.createElement('div');
      row.className = 'cm-row';
      row.draggable = true;
      row.dataset.field = col.field;
      const drag = document.createElement('span');
      drag.className = 'cm-drag';
      drag.textContent = '⋮⋮';
      const label = document.createElement('span');
      label.className = 'cm-label';
      label.textContent = col.headerName || col.field;
      const visible = document.createElement('input');
      visible.type = 'checkbox';
      visible.className = 'cm-visible';
      visible.checked = col.hidden !== true;
      visible.title = cmLabels.visible || 'Visible';
      const pin = document.createElement('select');
      pin.className = 'cm-pin';
      [
        { value: 'none', label: cmLabels.pinNone || 'None' },
        { value: 'left', label: cmLabels.pinLeft || 'Left' },
        { value: 'right', label: cmLabels.pinRight || 'Right' }
      ].forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if ((col.pinned || 'none') === opt.value) o.selected = true;
        pin.appendChild(o);
      });
      row.append(drag, label, visible, pin);
      return row;
    };
    ordered.forEach((c) => list.appendChild(makeRow(c)));

    let dragSrc = null;
    list.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.cm-row');
      if (!row) return;
      dragSrc = row;
      row.classList.add('dragging');
      e.dataTransfer?.setData('text/plain', row.dataset.field);
    });
    list.addEventListener('dragend', (e) => {
      e.target.closest('.cm-row')?.classList.remove('dragging');
      dragSrc = null;
    });
    list.addEventListener('dragover', (e) => {
      e.preventDefault();
      const over = e.target.closest('.cm-row');
      if (!over || !dragSrc || over === dragSrc) return;
      const rect = over.getBoundingClientRect();
      const insertBefore = (e.clientY - rect.top) < rect.height / 2;
      list.insertBefore(dragSrc, insertBefore ? over : over.nextSibling);
    });

    const actions = document.createElement('div');
    actions.className = 'cm-actions';
    const applyBtn = document.createElement('button');
    applyBtn.textContent = cmLabels.apply || 'Apply';
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = cmLabels.close || 'Close';
    actions.append(applyBtn, cancelBtn);
    popup.appendChild(actions);

    applyBtn.addEventListener('click', () => {
      const rows = Array.from(list.querySelectorAll('.cm-row'));
      const nextOrder = rows.map((r) => r.dataset.field).filter(Boolean);
      const nextColumns = (this.configManager.getColumns() || []).map((col) => {
        const row = rows.find((r) => r.dataset.field === col.field);
        if (!row) return col;
        const visible = row.querySelector('.cm-visible');
        const pinSel = row.querySelector('.cm-pin');
        const pinned = pinSel.value === 'none' ? undefined : pinSel.value;
        return { ...col, hidden: !visible.checked, pinned };
      });
      const map = new Map(nextColumns.map((c) => [c.field, c]));
      const reordered = nextOrder.map((f) => map.get(f)).filter(Boolean);
      nextColumns.forEach((c) => { if (!nextOrder.includes(c.field)) reordered.push(c); });
      this.updateColumns(reordered);
      this.state.columnOrder = reordered.map((c) => c.field);
      this.#emit('columns-model-change', { columns: this.getColumnsModel() });
      this.#closeColumnsManager();
      this.#renderHeader();
      this.#applyPinnedOffsets();
      this.#paintRows();
    });
    cancelBtn.addEventListener('click', () => this.#closeColumnsManager());

    this.$.popovers.appendChild(popup);
    this.state.activeColumnsManager = { element: popup, anchor };
    this.#repositionColumnsManager();
    requestAnimationFrame(() => popup.querySelector('.cm-visible')?.focus());
  }

  #repositionColumnsManager() {
    const st = this.state.activeColumnsManager;
    if (!st?.element || !this.$?.root) return;
    const rootRect = this.$.root.getBoundingClientRect();
    const headerRect = this.$.header.getBoundingClientRect();
    const left = 0;
    const top = headerRect.bottom - rootRect.top;
    st.element.style.left = `${left}px`;
    st.element.style.top = `${top}px`;
    st.element.style.bottom = `0px`;
    st.element.style.width = `300px`;
  }

  #closeColumnsManager() {
    if (!this.state.activeColumnsManager?.element) return;
    this.state.activeColumnsManager.element.remove();
    this.state.activeColumnsManager = null;
  }

  #repositionPinPopover() {
    if (!this.state.activePinElement || !this.state.activePinAnchor) {
      return;
    }
    requestAnimationFrame(() => {
      if (!this.state.activePinElement || !this.state.activePinAnchor) return;
      const rootRect = this.$.root.getBoundingClientRect();
      const anchorRect = this.state.activePinAnchor.getBoundingClientRect();
      const popover = this.state.activePinElement;
      let left = anchorRect.left - rootRect.left;
      const popWidth = popover.offsetWidth;
      const availableWidth = this.$?.root?.clientWidth || rootRect.width;
      const maxLeft = Math.max(0, availableWidth - popWidth);
      left = Math.max(0, Math.min(left, maxLeft));
      const headerRect = this.$.header.getBoundingClientRect();
      const top = headerRect.bottom - rootRect.top + 4;
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
    });
  }

  #render() {
    this.$.empty.textContent = this.configManager.get().labels.noRows;
    const autoResize = this.configManager.get().columnAutoResize !== false;
    this.$.root.dataset.autoResize = autoResize ? 'true' : 'false';
    this.$.root.dataset.grouping = this.#isGroupingEnabled() ? 'true' : 'false';
    // Apply detail density on root for styling
    const detailDensity = this.configManager.get().detail?.density || 'normal';
    this.$.root.dataset.detailDensity = detailDensity;
    this.#renderToolbar();
    this.#renderGroupPanel();
    this.#renderHeader();
    if (this.$?.header) {
      const headerHeight = this.$.header.offsetHeight;
      if (headerHeight) {
        this.$.root.style.setProperty('--core-grid-header-height', `${headerHeight}px`);
      }
    }
    this.#applyPinnedOffsets();
    this.#renderPagination();
    this.#updateVirtualRange();
    this.#paintRows();
    this.#syncVerticalScrollbarGap();
    this.#renderDiagnostics();
  }

  #renderToolbar() {
    const { rowsInfo } = this.$;
    const config = this.configManager.get();
    const toolbarConfig = config.toolbar || {};
    const toolbarVisible = toolbarConfig.visible;
    this.$.toolbar.style.display = toolbarVisible ? 'flex' : 'none';
    // expose toolbar height for layout
    try {
      const h = toolbarVisible ? (this.$.toolbar.offsetHeight || 0) : 0;
      this.$.root.style.setProperty('--core-grid-toolbar-height', `${h}px`);
    } catch {}
    if (!toolbarVisible) {
      rowsInfo.textContent = '';
      this.#closeExportMenu();
      return;
    }
    rowsInfo.textContent = '';
  }

  #renderGroupPanel() {
    const panel = this.$?.groupPanel;
    const dropzone = this.$?.groupPanelDropzone;
    const filterInput = this.$?.groupPanelFilter;
    if (!panel || !dropzone) return;
    const grouping = this.configManager.get().grouping || {};
    const labels = this.configManager.get().labels?.grouping || {};
    const placeholder = labels.panelPlaceholder || 'Glissez une colonne ici pour grouper';
    const filterPlaceholder = labels.filterPlaceholder || 'Filtrer les groupes…';
    const removeChipLabel = labels.removeChip || 'Retirer';
    if (filterInput) {
      filterInput.setAttribute('placeholder', filterPlaceholder);
      filterInput.setAttribute('aria-label', filterPlaceholder);
    }
    const columns = this.#getGroupingOrder();
    const canGroup = grouping.groupable !== false;
    const canFilter = grouping.filterable !== false;
    // If grouping is disabled, hide the panel entirely
    if (!this.#isGroupingEnabled()) {
      panel.hidden = true;
      panel.style.display = 'none';
      return;
    }
    // If grouping is active but both filter and DnD are disabled, hide completely
    if (!canFilter && !canGroup) {
      panel.hidden = true;
      panel.style.display = 'none';
      return;
    }
    panel.hidden = (!canGroup && !columns.length && !canFilter);
    panel.style.display = panel.hidden ? 'none' : '';
    dropzone.innerHTML = '';
    dropzone.classList.toggle('has-groups', Boolean(columns.length));
    // Hide the dropzone entirely if DnD/panel is disabled
    if (!canGroup) {
      dropzone.hidden = true;
      dropzone.style.display = 'none';
      dropzone.style.border = 'none';
      dropzone.style.padding = '0';
      dropzone.style.minHeight = '0';
      dropzone.style.margin = '0';
    } else {
      dropzone.hidden = false;
      dropzone.style.display = '';
      dropzone.style.border = '';
      dropzone.style.padding = '';
      dropzone.style.minHeight = '';
      dropzone.style.margin = '';
    }
    if (filterInput) {
      filterInput.placeholder = filterPlaceholder;
      filterInput.value = grouping.filterText || '';
      filterInput.disabled = !this.#isGroupingEnabled() || grouping.filterable === false;
      filterInput.hidden = grouping.filterable === false;
    }
    // Si on ne peut pas grouper, on n'affiche ni placeholder ni chips
    if (!canGroup) {
      return;
    }
    if (!columns.length) {
      const placeholderEl = document.createElement('span');
      placeholderEl.className = 'group-panel-placeholder';
      placeholderEl.textContent = placeholder;
      dropzone.appendChild(placeholderEl);
      return;
    }
    const allColumns = this.configManager.getColumns();
    columns.forEach((field, index) => {
      const column = allColumns.find((col) => col.field === field);
      const chip = document.createElement('div');
      chip.className = 'group-panel-chip';
      chip.dataset.field = field;
      chip.draggable = true;
      const label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = `${index + 1}. ${column?.headerName || field}`;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'chip-remove';
      removeBtn.setAttribute('aria-label', `${removeChipLabel} ${column?.headerName || field}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.removeGroupingColumn(field);
      });
      chip.addEventListener('dragstart', (event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', field);
        event.dataTransfer.setData('core-grid-origin', 'group-chip');
        chip.classList.add('dragging');
      });
      chip.addEventListener('dragend', () => {
        chip.classList.remove('dragging');
      });
      chip.addEventListener('dragover', (event) => event.preventDefault());
      chip.addEventListener('drop', (event) => {
        event.preventDefault();
        this.#handleGroupPanelDrop(event);
      });
      chip.append(label, removeBtn);
      dropzone.appendChild(chip);
    });
  }

  #renderHeader() {
    this.#syncGroupingState();
    const { ordered, right } = this.#getColumnsByPin();
    const autoLayout = this.#computeAutoColumnLayout(ordered);
    this.state.columnWidths = autoLayout?.widths || null;
    this.#applyAutoLayoutWidth(autoLayout?.totalWidth || 0);
    this.$.headerCenter.innerHTML = '';
    this.$.headerLeft.innerHTML = '';
    this.$.headerRight.innerHTML = '';
    this.#closeFilterPopover(true);
    this.#closePinPopover(true);
    this.state.columnOrder = ordered.map((column) => column.field);
    this.state.pinBoundaries = {
      right: right[0]?.field || null
    };
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const detailCaretColumn = this.#shouldRenderDetailCaretColumn();
    // a11y: expose column count
    const visibleColCount = ordered.length + (selectionEnabled ? 1 : 0) + (detailCaretColumn ? 1 : 0);
    if (this.$?.rows) {
      this.$.rows.setAttribute('aria-colcount', String(visibleColCount));
    }
    // Render selection checkbox column first (if enabled), then caret column
    if (selectionEnabled) {
      const selectionHeaderCell = this.#renderSelectionHeaderCell();
      selectionHeaderCell.setAttribute('role', 'columnheader');
      selectionHeaderCell.setAttribute('aria-colindex', '1');
      this.$.headerLeft.appendChild(selectionHeaderCell);
    }
    if (detailCaretColumn) {
      const caretHeaderCell = this.#renderDetailCaretHeaderCell();
      const colIdx = selectionEnabled ? 2 : 1;
      caretHeaderCell.setAttribute('role', 'columnheader');
      caretHeaderCell.setAttribute('aria-colindex', String(colIdx));
      this.$.headerLeft.appendChild(caretHeaderCell);
    }
    const currentSort = this.dataController.sortModel || [];
    const groupingOrder = this.#isGroupingEnabled() ? new Set(this.#getGroupingOrder()) : null;
    const orderedFields = ordered.map((column) => column.field);
    if (
      !this.state.columnOrder.length ||
      this.state.columnOrder.length !== orderedFields.length ||
      orderedFields.some((field) => !this.state.columnOrder.includes(field))
    ) {
      this.state.columnOrder = orderedFields.slice();
    }
    ordered.forEach((column, index) => {
      const cell = document.createElement('div');
      cell.className = 'grid-header-cell';
      cell.setAttribute('role', 'columnheader');
      const baseIndex = (selectionEnabled ? 1 : 0) + (detailCaretColumn ? 1 : 0);
      cell.setAttribute('aria-colindex', String(baseIndex + index + 1));
      const isGroupedColumn = groupingOrder?.has(column.field);
      const canDrag = column.enableColumnDrag !== false && (!this.#isGroupingEnabled() || !isGroupedColumn);
      cell.draggable = canDrag;
      cell.dataset.field = column.field;
      cell.dataset.pinned = column.pinned || '';
      if (column.pinned === 'left') {
        cell.classList.add('pinned-left');
      } else if (column.pinned === 'right') {
        cell.classList.add('pinned-right');
        if (column.field === this.state.pinBoundaries.right) {
          cell.classList.add('pin-right-boundary');
        }
      }
      this.#applyColumnSizing(cell, column, { isHeader: true });

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = column.headerName || column.field;

      const sortIndicator = document.createElement('span');
      sortIndicator.className = 'sort-indicator';
      const sortEntry = currentSort.find((item) => item.field === column.field);
      sortIndicator.textContent = sortEntry ? (sortEntry.direction === 'asc' ? '▲' : '▼') : '';

      cell.append(label, sortIndicator);

      const affordances = document.createElement('span');
      affordances.className = 'column-affordances';

      if (this.#isColumnFilterable(column)) {
        const filterButton = this.#createFilterButton(column, cell);
        affordances.appendChild(filterButton);
      }

      const pinButton = this.#createPinButton(column);
      if (pinButton) {
        affordances.appendChild(pinButton);
      }

      if (affordances.childElementCount > 0) {
        cell.appendChild(affordances);
      }

      const resizeHandle = document.createElement('span');
      resizeHandle.className = 'resize-handle';
      resizeHandle.dataset.index = index;
      cell.appendChild(resizeHandle);

      cell.addEventListener('click', (event) => {
        if (
          event.target.closest('.filter-button') ||
          event.target.closest('.pin-button') ||
          event.target.closest('.filter-popover') ||
          event.target.closest('.resize-handle')
        ) {
          return;
        }
        this.#handleSort(column);
      });
      if (cell.draggable) {
        this.#bindColumnDrag(cell);
        cell.classList.remove('drag-disabled');
      } else {
        cell.classList.add('drag-disabled');
      }
      this.#bindResizeHandle(cell, column);
      if (column.pinned === 'left') {
        this.$.headerLeft.appendChild(cell);
      } else if (column.pinned === 'right') {
        // Unify with body behavior: render pinned-right inside the scroll container,
        // and rely on sticky right offsets like data cells.
        this.$.headerCenter.appendChild(cell);
      } else {
        this.$.headerCenter.appendChild(cell);
      }
    });
  }

  #renderSelectionHeaderCell() {
    const cell = document.createElement('div');
    cell.className = 'grid-header-cell selection-column pinned-left';
    cell.dataset.field = SELECTION_FIELD;
    cell.dataset.pinned = 'left';
    cell.draggable = false;
    // When grouping is enabled, do not show a "select all" checkbox in the header
    if (!this.#isGroupingEnabled()) {
      const labels = this.configManager.get().labels?.selection || {};
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'selection-checkbox';
      const rows = this.dataController.getRows();
      const totalSelectable = rows.length;
      const selectedCount = this.selectionController.getSelection().length;
      checkbox.checked = totalSelectable > 0 && selectedCount === totalSelectable;
      checkbox.indeterminate = selectedCount > 0 && selectedCount < totalSelectable;
      // i18n/ARIA
      const aria = labels.headerCheckboxAria || labels.headerMenuAria || 'Selection';
      checkbox.setAttribute('aria-label', aria);
      checkbox.setAttribute('title', labels.headerMenu || 'Selection');
      // The header checkbox now opens a selection actions menu (all / page)
      checkbox.addEventListener('click', (event) => {
        event.stopPropagation();
        this.#toggleSelectionMenu(cell);
      });
      cell.appendChild(checkbox);
    }
    const width = this.#getSelectionColumnWidth();
    cell.style.flex = '0 0 auto';
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
    cell.style.flexBasis = `${width}px`;
    return cell;
  }

  #shouldRenderDetailCaretColumn() {
    const detail = this.configManager.get().detail || {};
    return detail.enabled && detail.showCaret && detail.caretColumn === true;
  }

  #renderDetailCaretHeaderCell() {
    const cell = document.createElement('div');
    cell.className = 'grid-header-cell detail-column pinned-left';
    cell.dataset.field = '__core_detail_caret__';
    cell.dataset.pinned = 'left';
    cell.draggable = false;
    const width = 28;
    cell.style.flex = '0 0 auto';
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
    cell.style.flexBasis = `${width}px`;
    return cell;
  }
 
  #toggleSelectionMenu(anchor) {
    if (this.state.activeSelectionMenu?.element) {
      this.#closeSelectionMenu();
      return;
    }
    const menu = document.createElement('div');
    // Reuse the pin popover style
    menu.className = 'pin-popover';
    const addBtn = (label, handler) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        handler();
        this.#closeSelectionMenu();
      });
      menu.appendChild(button);
    };
    const labels = this.configManager.get().labels || {};
    const sel = labels.selection || {};
    const pageRows = this.#getDisplayRows();
    const allRows = this.dataController.getAllRows?.() || this.dataController.getRows();
    addBtn(sel.selectAll || 'Select all rows', () => this.selectionController.selectAll(allRows));
    addBtn(sel.unselectAll || 'Unselect all rows', () => this.selectionController.clear());
    addBtn(sel.selectPage || 'Select current page', () => this.selectionController.setRowsSelected(pageRows, true));
    addBtn(sel.unselectPage || 'Unselect current page', () => this.selectionController.setRowsSelected(pageRows, false));
    menu.addEventListener('mousedown', (e) => e.stopPropagation());
    menu.addEventListener('click', (e) => e.stopPropagation());
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.#closeSelectionMenu();
      }
    });
    this.$.popovers.appendChild(menu);
    this.state.activeSelectionMenu = { element: menu, anchor };
    this.#repositionSelectionMenu();
  }

  #repositionSelectionMenu() {
    const menuState = this.state.activeSelectionMenu;
    if (!menuState?.element || !menuState.anchor) return;
    const rootRect = this.$.root.getBoundingClientRect();
    const anchorRect = menuState.anchor.getBoundingClientRect();
    const left = Math.max(0, Math.min(
      anchorRect.left - rootRect.left,
      (this.$?.root?.clientWidth || rootRect.width) - menuState.element.offsetWidth
    ));
    const headerRect = this.$.header.getBoundingClientRect();
    const top = headerRect.bottom - rootRect.top + 4;
    menuState.element.style.left = `${left}px`;
    menuState.element.style.top = `${top}px`;
  }

  #closeSelectionMenu() {
    if (!this.state.activeSelectionMenu?.element) return;
    this.state.activeSelectionMenu.element.remove();
    this.state.activeSelectionMenu = null;
  }

  #renderPagination() {
    const config = this.configManager.get();
    const { labels } = config;
    if (this.#isGroupingEnabled()) {
      this.$.pagination.style.display = 'none';
      this.$.pagination.innerHTML = '';
      try { this.$.root.style.setProperty('--core-grid-pagination-height', '0px'); } catch {}
      return;
    }
    const stats = this.paginationController.getStats();
    if (stats.enabled === false) {
      this.$.pagination.style.display = 'none';
      this.$.pagination.innerHTML = '';
      try { this.$.root.style.setProperty('--core-grid-pagination-height', '0px'); } catch {}
      return;
    }
    this.$.pagination.style.display = 'flex';
    const { page, pageSize, maxPage } = stats;
    const prevDisabled = page <= 1;
    const nextDisabled = page >= maxPage;
    const prevButton = prevDisabled ? '' : `<button data-page="prev">&lt;</button>`;
    const nextButton = nextDisabled ? '' : `<button data-page="next">&gt;</button>`;
    const wrapper = document.createElement('div');
    wrapper.className = 'grid-pagination';
    wrapper.innerHTML = `
      <div>
        ${prevButton}
        <span>${labels.page} ${page} ${labels.of || ''} ${maxPage}</span>
        ${nextButton}
      </div>
      <div>
        ${labels.rowsPerPage}
        <select data-page-size>
          ${[25, 50, 100, 250].map((size) => `<option value="${size}" ${pageSize === size ? 'selected' : ''}>${size}</option>`).join('')}
        </select>
      </div>
    `;
    wrapper.addEventListener('click', (event) => {
      const pageSwap = event.target.dataset.page;
      if (!pageSwap) return;
      const nextPage = pageSwap === 'prev' ? page - 1 : page + 1;
      this.paginationController.setPage(nextPage);
      this.#resetScrollPosition();
      this.#render();
    });
    wrapper.querySelector('[data-page-size]').addEventListener('change', (event) => {
      this.paginationController.setPageSize(Number(event.target.value));
      this.#resetScrollPosition();
      this.#render();
    });
    this.$.pagination.replaceWith(wrapper);
    this.$.pagination = wrapper;
    try {
      const h = this.$.pagination.offsetHeight || 0;
      this.$.root.style.setProperty('--core-grid-pagination-height', `${h}px`);
    } catch {}
  }

  #renderDiagnostics() {
    const diagnostics = this.$.diagnostics;
    const config = this.configManager.get();
    const diagnosticsConfig = config.diagnostics || {};
    if (!diagnosticsConfig.visible) {
      diagnostics.hidden = true;
      try { this.$.root.style.setProperty('--core-grid-diagnostics-height', '0px'); } catch {}
      return;
    }
    const declaredData = Array.isArray(config.data) ? config.data.length : null;
    const paginationTotal = config.pagination?.totalRows;
    const dataModeControlled = config.dataMode === 'controlled';
    const allRows = this.dataController.getAllRows?.() || [];
    const managedTotalRows = allRows.length;
    const totalRows = dataModeControlled
      ? paginationTotal ?? declaredData ?? managedTotalRows
      : managedTotalRows || declaredData || paginationTotal || 0;
    const displayRows = this.#getDisplayRows();
    const displayedRows = displayRows.length;
    const managedFilteredRows = this.dataController.getRows().length;
    const filteredRows = dataModeControlled && config.filterMode === 'controlled'
      ? paginationTotal ?? managedFilteredRows
      : managedFilteredRows;
    const filtered = filteredRows !== totalRows;
    const locale = this.configManager.get().locale || 'fr';
    const labels = this.configManager.get().labels || {};
    const diagLabels = labels.diagnostics || {};
    const labelAvailable = diagLabels.available || 'rows available';
    const labelFiltered = diagLabels.filtered || 'rows filtered';
    const labelSelectedSingular = diagLabels.selected || 'selected';
    const labelSelectedPlural = diagLabels.selectedPlural || labelSelectedSingular;
    const formatCount = (value) => value.toLocaleString(locale);
    const selection = this.selectionController?.getSelectedKeys() || [];
    const selectionInfo = selection.length
      ? ` · ${formatCount(selection.length)} ${selection.length > 1 ? labelSelectedPlural : labelSelectedSingular}`
      : '';
    const defaultText = filtered
      ? `${formatCount(filteredRows)} ${labelFiltered} / ${formatCount(totalRows)} ${labelAvailable}${selectionInfo}`
      : `${formatCount(totalRows)} ${labelAvailable}${selectionInfo}`;
    const formatter = diagnosticsConfig.formatter;
    const text = typeof formatter === 'function'
      ? formatter({
          displayedRows,
          totalRows,
          pagination: config.pagination,
          filteredRows,
          filtered,
          selectedRows: selection.length
        })
      : defaultText;
    diagnostics.hidden = !text;
    diagnostics.textContent = text || '';
    try {
      const h = diagnostics.hidden ? 0 : (diagnostics.offsetHeight || 0);
      this.$.root.style.setProperty('--core-grid-diagnostics-height', `${h}px`);
    } catch {}
  }

  #updateVirtualRange() {
    const detail = this.configManager.get().detail || {};
    const isAuto = detail.rowHeight === 'auto';
    const baseRows = (() => {
      if (this.#isGroupingEnabled()) {
        return this.#getGroupedDisplayRows();
      }
      if (this.configManager.get().pagination?.enabled === false) {
        return this.dataController.getRows();
      }
      return this.paginationController.mode === 'managed'
        ? this.paginationController.getPageRows()
        : this.dataController.getRows();
    })().filter((r) => !r?.__detail); // ensure base only
    const displayRows = this.#getDisplayRows();
    const viewport = this.$?.scroll || this.$?.body;
    if (!viewport) return;
    const viewportRect = viewport.getBoundingClientRect();
    const rowHeight = this.configManager.get().rowHeight;
    const totalRows = baseRows.length;
    // Start index based on base row height
    const baseRange = computeVirtualRange({
      scrollTop: viewport.scrollTop,
      rowHeight,
      viewportHeight: viewportRect.height,
      totalRows,
      buffer: this.configManager.get().bufferSize
    });
    let startIndex = baseRange.startIndex;
    // Compute extra offset contributed by detail rows before startIndex
    let extraBefore = 0;
    if (isAuto && this.state.detailOpen.size) {
      for (let i = 0; i < startIndex; i += 1) {
        const row = baseRows[i];
        if (!row || row.__group) continue;
        const key = this.selectionController.getKey(row);
        if (this.state.detailOpen.has(key)) {
          extraBefore += this.state.detailHeights.get(key) || 0;
        }
      }
    }
    // Determine endIndex by accumulating heights until viewport filled (+adaptive overscan)
    let endIndex = startIndex;
    let acc = 0;
    let adaptive = 0;
    if (isAuto && this.state.detailOpen.size) {
      // small adaptive overscan to reduce flashing
      adaptive = Math.min(3 * rowHeight, Array.from(this.state.detailHeights.values()).slice(0, 3).reduce((a, b) => a + (b || 0), 0));
    }
    const target = viewportRect.height + (this.configManager.get().bufferSize || 0) * rowHeight + adaptive;
    while (endIndex < totalRows && acc < target) {
      acc += rowHeight;
      if (isAuto) {
        const row = baseRows[endIndex];
        if (row && !row.__group) {
          const key = this.selectionController.getKey(row);
          if (this.state.detailOpen.has(key)) {
            acc += this.state.detailHeights.get(key) || 0;
          }
        }
      }
      endIndex += 1;
    }
    this.state.virtualRange = { startIndex, endIndex, visibleCount: endIndex - startIndex, offsetY: startIndex * rowHeight + extraBefore };
    // Total scrollable height = base rows + sum of open detail heights
    const totalHeight = isAuto
      ? (totalRows * rowHeight) + Array.from(this.state.detailHeights.values()).reduce((a, b) => a + b, 0)
      : (displayRows.length * rowHeight);
    this.$.rows.style.height = `${totalHeight}px`;
  }

  #resetScrollPosition() {
    if (this.$?.scroll) {
      this.$.scroll.scrollTop = 0;
      this.$.scroll.scrollLeft = 0;
      this.state.virtualRange = { startIndex: 0, endIndex: 0 };
    }
    if (this.$?.headerScroll) {
      this.$.headerScroll.scrollLeft = 0;
    }
  }

  #syncVerticalScrollbarGap() {
    if (!this.$?.scroll || !this.$?.headerScroll) return;
    const scrollWidth = this.$.scroll.offsetWidth;
    const clientWidth = this.$.scroll.clientWidth;
    if (!scrollWidth || !clientWidth) {
      return;
    }
    const gap = Math.max(0, scrollWidth - clientWidth);
    if (gap === this.state.verticalScrollbarWidth) {
      return;
    }
    this.state.verticalScrollbarWidth = gap;
    this.$.headerScroll.style.paddingRight = gap > 0 ? `${gap}px` : '';
  }

  #applyPinnedOffsets() {
    this.state.pinnedOffsets = { left: {}, right: {} };
    const headerCells = Array.from(this.$.header.querySelectorAll('.grid-header-cell'));
    const leftCells = headerCells.filter((cell) => cell.dataset.pinned === 'left');
    let leftOffset = 0;
    leftCells.forEach((cell) => {
      const width = cell.getBoundingClientRect().width;
      if (cell.dataset.field) {
        this.state.pinnedOffsets.left[cell.dataset.field] = leftOffset;
      }
      cell.style.left = `${leftOffset}px`;
      cell.style.right = '';
      leftOffset += width;
    });
    const rightCells = headerCells.filter((cell) => cell.dataset.pinned === 'right').reverse();
    let rightOffset = 0;
    // Unify with body: per-cell sticky offsets from the right without dead-gap logic
    rightCells.forEach((cell) => {
      const width = cell.getBoundingClientRect().width;
      if (cell.dataset.field) {
        this.state.pinnedOffsets.right[cell.dataset.field] = rightOffset;
      }
      // Sticky offset per cell (same principle as body)
      cell.style.right = `${rightOffset}px`;
      cell.style.left = '';
      rightOffset += width;
    });
    const centerCells = headerCells.filter((cell) => !cell.dataset.pinned);
    centerCells.forEach((cell) => {
      cell.style.left = '';
      cell.style.right = '';
    });
    if (this.$?.root) {
      this.$.root.style.setProperty('--core-grid-pinned-left-width', `${leftOffset}px`);
      this.$.root.style.setProperty('--core-grid-pinned-right-width', `${rightOffset}px`);
    }
    // No dead-zone overlay update (reverted to clean state)
  }

  #updateHeaderDeadZone() {}

  #captureColumnWidths() {
    if (!this.$?.header) return;
      const headerCells = this.$.header.querySelectorAll('.grid-header-cell');
      const widths = {};
      headerCells.forEach((cell) => {
        const field = cell.dataset.field;
        if (!field) return;
        widths[field] = cell.getBoundingClientRect().width;
      });
      this.state.columnWidths = widths;
  }

  #applyColumnSizing(element, column, { isHeader = false } = {}) {
    const autoResize = this.configManager.get().columnAutoResize !== false;
    const defaultWidth = column.minWidth || 160;
    if (!autoResize) {
      this.#setFixedWidth(element, column.width || defaultWidth);
      return;
    }
    const layoutWidth = this.state.columnWidths?.[column.field];
    const targetWidth = column.width || layoutWidth || defaultWidth;
    this.#setFixedWidth(element, targetWidth);
  }

  #setFixedWidth(element, width) {
    element.style.flex = '0 0 auto';
    element.style.width = `${width}px`;
    element.style.minWidth = `${width}px`;
    element.style.maxWidth = `${width}px`;
    element.style.flexBasis = `${width}px`;
  }

  #computeAutoColumnLayout(columns) {
    if (this.configManager.get().columnAutoResize === false) {
      return null;
    }
    const widths = {};
    const flexibleFields = [];
    const nonPinnedFields = [];
    const defaultWidth = this.configManager.get().defaultColumnWidth || 160;
    let totalWidth = 0;
    columns.forEach((column) => {
      if (column.width) {
        widths[column.field] = column.width;
        totalWidth += column.width;
        if (!column.pinned) nonPinnedFields.push(column.field);
        return;
      }
      const baseWidth = column.minWidth || defaultWidth;
      widths[column.field] = baseWidth;
      totalWidth += baseWidth;
      if (!column.pinned) {
        flexibleFields.push(column.field);
        nonPinnedFields.push(column.field);
      }
    });
    if (this.#shouldRenderSelectionColumn()) {
      const selectionWidth = this.#getSelectionColumnWidth();
      widths[SELECTION_FIELD] = selectionWidth;
      totalWidth += selectionWidth;
    }
    // Mode tassé: ne pas distribuer l'excédent, on conserve la somme réelle pour permettre l'overlay de droite
    return { widths, totalWidth };
  }

  #applyAutoLayoutWidth(totalWidth) {
    if (!this.$) return;
    const widthValue = totalWidth ? `${totalWidth}px` : '';
    if (this.$.rows) {
      this.$.rows.style.minWidth = widthValue;
    }
    if (this.$.headerCenter) {
      this.$.headerCenter.style.minWidth = widthValue;
    }
    // Store and update dead-zone overlays (right side)
    this.state.lastTotalContentWidth = totalWidth || 0;
    this.#updateDeadZoneOverlay();
  }

  #setFlexibleWidth(element) {
      element.style.flex = '1';
      element.style.width = '';
      element.style.minWidth = '';
      element.style.maxWidth = '';
      element.style.flexBasis = '';
  }

  #isGroupingEnabled() {
    const grouping = this.configManager.get().grouping || {};
    return grouping.enabled && Array.isArray(grouping.columns) && grouping.columns.length > 0;
  }

  #syncGroupingState() {
    if (!this.#isGroupingEnabled()) {
      this.state.groupSignature = null;
      this.state.groupExpansion = new Map();
      return;
    }
    const grouping = this.configManager.get().grouping;
    const signature = grouping.columns.join('|');
    if (signature !== this.state.groupSignature) {
      this.state.groupSignature = signature;
      const next = new Map();
      if (grouping.persistent && Array.isArray(grouping.expandedKeys)) {
        grouping.expandedKeys.forEach((key) => next.set(key, true));
      }
      this.state.groupExpansion = next;
    }
  }

  #isGroupExpanded(key) {
    if (this.state.groupExpansion.has(key)) {
      return this.state.groupExpansion.get(key);
    }
    const grouping = this.configManager.get().grouping || {};
    return grouping.collapseDefault !== 'collapsed';
  }

  #toggleGroupNode(node, expanded) {
    const next = typeof expanded === 'boolean' ? expanded : !this.#isGroupExpanded(node.key);
    this.state.groupExpansion.set(node.key, next);
    this.#syncExpandedKeysToConfig();
    this.#emit(next ? 'group-open' : 'group-close', {
      key: node.key,
      field: node.field,
      value: node.value
    });
    this.#updateVirtualRange();
    this.#paintRows();
  }

  #toggleGroupNodeAnimated(node, expanded) {
    const grouping = this.configManager.get().grouping || {};
    if (grouping.animated === false) {
      this.#toggleGroupNode(node, expanded);
      return;
    }
    const wantExpand = typeof expanded === 'boolean' ? expanded : !this.#isGroupExpanded(node.key);
    if (wantExpand) {
      this.#toggleGroupNode(node, true);
      requestAnimationFrame(() => {
        const rows = this.#collectFollowingRowsForGroup(node);
        rows.forEach((el) => {
          el.classList.add('row-fade-in');
          setTimeout(() => el.classList.remove('row-fade-in'), 260);
        });
      });
      return;
    }
    const rows = this.#collectFollowingRowsForGroup(node);
    if (!rows.length) {
      this.#toggleGroupNode(node, false);
      return;
    }
    rows.forEach((el) => el.classList.add('row-fade-out'));
    setTimeout(() => {
      rows.forEach((el) => el.classList.remove('row-fade-out'));
      this.#toggleGroupNode(node, false);
    }, 220);
  }

  #collectFollowingRowsForGroup(node) {
    const container = this.$?.virtual;
    if (!container) return [];
    const selector = `.group-row[data-group-key="${CSS && CSS.escape ? CSS.escape(node.key) : node.key}"]`;
    const start = container.querySelector(selector);
    if (!start) return [];
    const collected = [];
    const baseLevel = node.level ?? 0;
    const parseLevel = (el) => {
      const m = (el.className || '').match(/level-(\\d+)/);
      return m ? parseInt(m[1], 10) : -1;
    };
    let el = start.nextElementSibling;
    while (el) {
      const isGroup = el.classList.contains('group-row');
      if (isGroup) {
        const level = parseLevel(el);
        if (level <= baseLevel) break;
      }
      collected.push(el);
      el = el.nextElementSibling;
    }
    return collected;
  }

  expandAllGroups() {
    this.#setAllGroupExpansion(true);
    this.#emit('group-expand-all', {});
  }

  collapseAllGroups() {
    this.#setAllGroupExpansion(false);
    this.#emit('group-collapse-all', {});
  }

  #setAllGroupExpansion(expanded) {
    if (!this.#isGroupingEnabled()) return;
    const tree = this.dataController.getGroupTree();
    if (!Array.isArray(tree)) return;
    const map = new Map();
    const collect = (nodes) => {
      nodes.forEach((node) => {
        if (node.__group) {
          map.set(node.key, expanded);
          collect(node.children || []);
        }
      });
    };
    collect(tree);
    this.state.groupExpansion = map;
    this.#syncExpandedKeysToConfig();
    this.#updateVirtualRange();
    this.#paintRows();
  }

  /**
  * Returns the keys of groups that are currently expanded.
  * @returns {string[]} List of keys
   */
  getExpandedKeys() {
    return Array.from(this.state.groupExpansion.entries())
      .filter(([, expanded]) => expanded)
      .map(([key]) => key);
  }

  /**
  * Applies an expansion state from a list of group keys.
   * Persiste `expandedKeys` quand `grouping.persistent === true`.
   * @param {string[]} keys
   */
  setExpandedKeys(keys = []) {
    if (!Array.isArray(keys)) return;
    const next = new Map();
    keys.filter(Boolean).forEach((key) => next.set(key, true));
    this.state.groupExpansion = next;
    this.#syncExpandedKeysToConfig();
    this.#updateVirtualRange();
    this.#paintRows();
  }

  /**
  * Expands all groups up to the given depth (0 = root).
   * @param {number} level
   */
  expandToDepth(level = 1) {
    if (!this.#isGroupingEnabled()) return;
    const tree = this.dataController.getGroupTree();
    if (!Array.isArray(tree)) return;
    const target = Math.max(0, Number(level) || 0);
    const map = new Map();
    const visit = (nodes) => {
      nodes.forEach((node) => {
        if (!node || !node.__group) return;
        if (node.totalRow) return;
        map.set(node.key, (node.level ?? 0) < target);
        visit(node.children || []);
      });
    };
    visit(tree);
    this.state.groupExpansion = map;
    this.#syncExpandedKeysToConfig();
    this.#updateVirtualRange();
    this.#paintRows();
  }

  #syncExpandedKeysToConfig() {
    const grouping = this.configManager.get().grouping || {};
    if (grouping.persistent !== true) return;
    const expandedKeys = this.getExpandedKeys();
    this.configManager.update({
      grouping: {
        ...grouping,
        expandedKeys
      }
    });
    this.#emit('group-expandedkeys-change', { expandedKeys });
  }

  #paintRows() {
    const { startIndex, endIndex, offsetY = startIndex * this.configManager.get().rowHeight } = this.state.virtualRange;
    // Build from base rows and interleave details to avoid index drift with variable heights
    const baseRows = (() => {
      if (this.#isGroupingEnabled()) {
        return this.#getGroupedDisplayRows();
      }
      if (this.configManager.get().pagination?.enabled === false) {
        return this.dataController.getRows();
      }
      return this.paginationController.mode === 'managed'
        ? this.paginationController.getPageRows()
        : this.dataController.getRows();
    })().filter((r) => !r?.__detail);
    const rows = [];
    for (let i = startIndex; i < endIndex; i += 1) {
      const r = baseRows[i];
      if (!r) break;
      rows.push(r);
      if (!r.__group) {
        const key = this.selectionController.getKey(r);
        if (this.state.detailOpen.has(key)) {
          rows.push({ __detail: true, key, parentRow: r });
        }
      }
    }
    const fragment = document.createDocumentFragment();
    rows.forEach((row, rowOffset) => {
      const rowIndex = startIndex + rowOffset;
      fragment.appendChild(this.#renderRow(row, rowIndex));
    });
    // Apply precise offset including extra detail heights above
    this.$.virtual.style.cssText = `transform: translateY(${offsetY}px);`;
    this.$.virtual.innerHTML = '';
    this.$.virtual.appendChild(fragment);
    // a11y: update rowcount metadata for screen readers
    const totalRows = baseRows.length;
    if (this.$?.rows) {
      this.$.rows.setAttribute('aria-rowcount', String(totalRows));
    }
    // Update empty state from data controller
    const hasAny = (this.dataController.getRows()?.length || 0) > 0;
    this.$.empty.hidden = hasAny;
  }

  #renderRow(row, rowIndex) {
    if (row && row.__group) {
      return this.#renderGroupRow(row.node, rowIndex);
    }
    if (row && row.__detail) {
      return this.#renderDetailRow(row, rowIndex);
    }
    return this.#renderDataRow(row, rowIndex);
  }

  #renderDataRow(row, rowIndex) {
    const rowEl = document.createElement('div');
    rowEl.className = 'grid-row';
    rowEl.style.height = `${this.configManager.get().rowHeight}px`;
    rowEl.setAttribute('role', 'row');
    rowEl.setAttribute('aria-rowindex', String(rowIndex + 1));
    if (this.selectionController.isSelected(row)) {
      rowEl.classList.add('selected');
    }
    rowEl.addEventListener('click', (event) => {
      // Ignore click bubbling from active editors to avoid repaint/closing select
      if (event.target?.closest?.('.grid-cell.editing')) return;
      if (event.target?.closest?.('input,select,textarea,button')) return;
      // Click-to-select must be explicitly enabled by config/api
      const selCfg = this.configManager.get().selection || {};
      if (selCfg.clickToSelect === true) {
        this.selectionController.selectRow(row, { additive: event.metaKey || event.ctrlKey });
      }
      const detail = this.configManager.get().detail || {};
      if (detail.enabled && detail.openOnRowClick) {
        const key = this.selectionController.getKey(row);
        this.toggleRowDetail?.(key, row, rowIndex);
      }
    });
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const detailCaretColumn = this.#shouldRenderDetailCaretColumn();
    // Render selection cell first (if enabled), then caret column
    let colIndex = 1;
    if (selectionEnabled) {
      const sel = this.#renderSelectionCell(row);
      sel.setAttribute('role', 'gridcell');
      sel.setAttribute('aria-colindex', String(colIndex));
      sel.dataset.colindex = String(colIndex);
      // Keyboard support on selection cell/checkbox:
      const cb = sel.querySelector('.selection-checkbox');
      if (cb) {
        // Space/Enter on the cell container toggles the checkbox
        sel.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            cb.checked = !cb.checked;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
            // Keep focus on checkbox for a11y cues
            cb.focus();
            return;
          }
          if (e.key === 'Tab') {
            this.#markKeyboardNav();
            e.preventDefault();
            e.stopPropagation();
            const forward = !e.shiftKey;
            const current = Number(sel.dataset.colindex || '1');
            const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
            const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            let targetIndex = current + (forward ? 1 : -1);
            let targetRow = rowEl;
            if (targetIndex > lastIndex) {
              targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
              targetIndex = 1;
            } else if (targetIndex < 1) {
              targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
              targetIndex = lastIndex;
            }
            const containerRow = targetRow || rowEl;
            let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
            if (next && next.classList.contains('detail-column')) {
              let idx = targetIndex + (forward ? 1 : -1);
              const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
              const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
              if (idx < 1 || idx > last2) {
                const altRow = forward
                  ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                  : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
                next = altRow?.querySelector?.(`[data-colindex="${forward ? 1 : last2}"]`) || null;
              } else {
                next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
              }
            }
            if (next) {
              next.focus();
              this.#scrollCellIntoView(next);
            } else if (containerRow && containerRow !== rowEl) {
              containerRow.focus?.();
              this.#scrollRowIntoView(containerRow);
            }
          }
        });
        // Single-Tab moves to next/prev cell directly (skip container)
        cb.addEventListener('keydown', (e) => {
          if (e.key === 'Tab') {
            this.#markKeyboardNav();
            e.preventDefault();
            e.stopPropagation();
            const forward = !e.shiftKey;
            const current = Number(sel.dataset.colindex || '1');
            const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
            const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            let targetIndex = current + (forward ? 1 : -1);
            let targetRow = rowEl;
            if (targetIndex > lastIndex) {
              targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
              targetIndex = 1;
            } else if (targetIndex < 1) {
              targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
              targetIndex = lastIndex;
            }
            const containerRow = targetRow || rowEl;
            let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
            // Skip detail caret column if present
            if (next && next.classList.contains('detail-column')) {
              let idx = targetIndex + (forward ? 1 : -1);
              if (idx < 1 || idx > lastIndex) {
                const altRow = forward
                  ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                  : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
                if (altRow) {
                  next = altRow.querySelector?.(`[data-colindex="${forward ? 1 : lastIndex}"]`);
                } else {
                  next = null;
                }
              } else {
                next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
              }
            }
            if (next) {
              next.focus();
              this.#scrollCellIntoView(next);
            } else if (containerRow && containerRow !== rowEl) {
              containerRow.focus?.();
              this.#scrollRowIntoView(containerRow);
            }
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            this.#markKeyboardNav();
            e.preventDefault();
            e.stopPropagation();
            const current = Number(sel.dataset.colindex || '1');
            const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
            const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            let targetIndex = e.key === 'ArrowLeft' ? current - 1 : current + 1;
            let targetRow = rowEl;
            if (targetIndex < 1) {
              targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
              targetIndex = lastIndex;
            } else if (targetIndex > lastIndex) {
              targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
              targetIndex = 1;
            }
            const containerRow = targetRow || rowEl;
            let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
            if (next && next.classList.contains('detail-column')) {
              const delta = e.key === 'ArrowLeft' ? -1 : 1;
              let idx = targetIndex + delta;
              const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
              const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
              if (idx < 1 || idx > last2) {
                const altRow = delta > 0
                  ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                  : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
                next = altRow?.querySelector?.(`[data-colindex="${delta > 0 ? 1 : last2}"]`) || null;
              } else {
                next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
              }
            }
            if (next) {
              next.focus();
              this.#scrollCellIntoView(next);
            } else if (containerRow && containerRow !== rowEl) {
              containerRow.focus?.();
              this.#scrollRowIntoView(containerRow);
            }
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            this.#markKeyboardNav();
            e.preventDefault();
            e.stopPropagation();
            const current = Number(sel.dataset.colindex || '1');
            const sibling = e.key === 'ArrowDown' ? rowEl.nextElementSibling : rowEl.previousElementSibling;
            if (sibling && sibling.classList.contains('grid-row')) {
              let next = sibling.querySelector?.(`[data-colindex="${current}"]`);
              if (next && next.classList.contains('detail-column')) {
                // Move to first data column if selection column is followed by detail column
                const cells2 = Array.from(sibling.querySelectorAll('[data-colindex]'));
                const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
                next = sibling.querySelector?.('[data-colindex="2"]') || sibling.querySelector?.(`[data-colindex="${Math.min(last2, 2)}"]`);
              }
              if (next) {
                next.focus();
                this.#scrollCellIntoView(next);
              }
            }
          }
        });
      }
      colIndex += 1;
      rowEl.appendChild(sel);
    }
    if (detailCaretColumn) {
      const caretCell = this.#renderDetailCaretCell(row, rowIndex);
      caretCell.setAttribute('role', 'gridcell');
      caretCell.setAttribute('aria-colindex', String(colIndex));
      caretCell.dataset.colindex = String(colIndex);
      colIndex += 1;
      rowEl.appendChild(caretCell);
    }
    const columns = this.#getOrderedColumns();
    const firstGroupField = this.#getGroupingOrder()[0];
    const rightBoundary = this.state.pinBoundaries?.right;
    let isFirstCell = true;
    columns.forEach((column) => {
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
      // Column alignment: 'left'|'center'|'right' (default: left)
      const align = column && typeof column.align === 'string' ? column.align : 'left';
      if (align === 'center' || align === 'right') {
        cell.classList.add(`align-${align}`);
      }
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-colindex', String(colIndex));
      cell.dataset.colindex = String(colIndex);
      colIndex += 1;
      this.#decoratePinnedCell(cell, column, rightBoundary);
      this.#applyColumnSizing(cell, column);
      if (this.#isGroupingEnabled() && firstGroupField && column.field === firstGroupField) {
        const level = row?.__groupLevel || 0;
        cell.style.paddingLeft = `${level * 16}px`;
        if (level > 0) {
          cell.classList.add('group-indent');
        }
      }
      if (isFirstCell) {
        const detail = this.configManager.get().detail || {};
        // compute editing state early to avoid rendering inline caret while editing
        const isEditingThis = this.state.editing && this.state.editing.rowIndex === rowIndex && this.state.editing.field === column.field;
        if (detail.enabled && detail.showCaret && !detail.caretColumn && !isEditingThis) {
          const key = this.selectionController.getKey(row);
          const expanded = this.isDetailOpen(key);
          const caret = document.createElement('button');
          caret.type = 'button';
          caret.className = `detail-caret ${expanded ? 'expanded' : ''}`;
          caret.setAttribute('aria-label', expanded ? 'Hide details' : 'Show details');
          caret.setAttribute('aria-expanded', String(expanded));
          // link to detail row id if exists
          caret.setAttribute('aria-controls', `detail-for-${key}`);
          // Ensure visibility even if CSS is not updated by providing a glyph
          // Remove from tab order to avoid an extra Tab stop inside first data cell
          caret.tabIndex = -1;
          caret.textContent = expanded ? '▾' : '▸';
          const stop = (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
          };
          caret.addEventListener('mousedown', stop);
          caret.addEventListener('dblclick', stop);
          caret.addEventListener('click', (ev) => {
            stop(ev);
            const before = this.isDetailOpen(key);
            this.toggleRowDetail(key, row, rowIndex);
            caret.classList.toggle('expanded', !before);
            caret.setAttribute('aria-expanded', String(!before));
            caret.textContent = !before ? '▾' : '▸';
            // restore focus to caret after toggle
            caret.focus();
          });
          caret.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              const before = this.isDetailOpen(key);
              this.toggleRowDetail(key, row, rowIndex);
              caret.classList.toggle('expanded', !before);
              caret.setAttribute('aria-expanded', String(!before));
              caret.textContent = !before ? '▾' : '▸';
              caret.focus();
            }
          });
          // inline caret: position absolute with reserved padding
          cell.classList.add('detail-with-caret');
          caret.classList.add('inline');
          cell.appendChild(caret);
        }
        isFirstCell = false;
      }
      const value = row[column.field];
      const editing = this.state.editing && this.state.editing.rowIndex === rowIndex && this.state.editing.field === column.field;
      if (editing) {
        cell.classList.add('editing');
        const commit = ({ value: nextValue, navigate } = {}) => {
          this.#commitEdit(rowIndex, column.field, nextValue);
          const suppress = this.state.suppressPostEditFocus === true;
          this.state.suppressPostEditFocus = false;
          if (suppress) {
            // Repaint only, laisser le focus au clic extérieur
            this.#paintRows();
            return;
          }
          if (navigate) {
            // If editor provided an intent but not a directive, consult config
            if (navigate.intent === 'enter' && typeof this.configManager.get().edit?.postEditNavigation?.enter === 'string') {
              const pref = this.configManager.get().edit.postEditNavigation.enter;
              if (pref === 'stay') {
                this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { stay: true });
              } else {
                this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { tab: false, shift: false });
              }
            } else {
              this.#navigateAfterCommit(rowIndex, columns.indexOf(column), navigate);
            }
          } else {
            // No explicit directive: apply config preference for Enter
            const pref = this.configManager.get().edit?.postEditNavigation?.enter || 'stay';
            if (pref === 'move') {
              this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { tab: false, shift: false });
            } else {
              this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { stay: true });
            }
          }
        };
        const cancel = () => {
          this.#emit('cell-edit-cancel', { rowIndex, field: column.field, value });
          this.state.editing = null;
          const suppress = this.state.suppressPostEditFocus === true;
          this.state.suppressPostEditFocus = false;
          if (suppress) {
            this.#paintRows();
          } else {
            const pref = this.configManager.get().edit?.postEditNavigation?.esc || 'stay';
            if (pref === 'move') {
              this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { tab: false, shift: false });
            } else {
              this.#navigateAfterCommit(rowIndex, columns.indexOf(column), { stay: true });
            }
          }
        };
        // 1) Column-level editRenderer override
        if (typeof column.editRenderer === 'function') {
          const editorEl = column.editRenderer({
            row,
            column,
            value,
            rowIndex,
            params: column.editorParams || {},
            commit,
            cancel,
            grid: this
          });
          if (editorEl instanceof Node) {
            cell.appendChild(editorEl);
            setTimeout(() => editorEl.focus?.(), 0);
            rowEl.appendChild(cell);
            return rowEl;
          }
        }
        // 2) Resolve editor from registry or fallback to 'text'
        const type = column.editor || 'text';
        const renderer = this.editorRegistry.get(type);
        const editorEl = renderer({
          row,
          column,
          value,
          rowIndex,
          params: column.editorParams || {},
          commit,
          cancel,
          grid: this
        });
        if (editorEl instanceof Node) {
          cell.appendChild(editorEl);
        } else {
          // safety fallback
          const fallback = document.createElement('input');
          fallback.value = value ?? '';
          fallback.addEventListener('blur', () => commit({ value: fallback.value }));
          cell.appendChild(fallback);
          setTimeout(() => fallback.focus(), 0);
        }
      } else {
        const content = this.#renderCellContent({ row, column, value, rowIndex });
        if (content instanceof Node) {
          cell.appendChild(content);
        } else {
          cell.appendChild(document.createTextNode(content ?? ''));
        }
        const startEdit = () => {
          if (!this.#isCellEditable(column)) return;
          this.#emit('cell-edit-start', { rowIndex, field: column.field, value });
          this.state.editing = { rowIndex, field: column.field };
          this.#paintRows();
        };
        cell.addEventListener('dblclick', (event) => {
          if (event.target && event.target.closest && event.target.closest('.detail-caret')) {
            return;
          }
          startEdit();
        });
        // Ensure click also gives focus to the clicked cell for consistent UX
        cell.addEventListener('click', (ev) => {
          // Ignore clicks from active editors
          if (ev.target && ev.target.closest && ev.target.closest('.grid-cell.editing')) return;
          // If a rectangle selection exists and user clicks elsewhere, clear it
          if (this.state.selectionRect) this.#clearSelectionOverlay();
          cell.focus();
        });
        cell.tabIndex = 0;
        cell.addEventListener('keydown', (ev) => {
          if (ev.key === 'F2' || ev.key === 'Enter') {
            ev.preventDefault();
            startEdit();
          }
          // Tabbing across cells (keeps focus within grid and ensures scroll)
          if (ev.key === 'Tab') {
            this.#markKeyboardNav();
            ev.preventDefault();
            const forward = !ev.shiftKey;
            const current = Number(cell.dataset.colindex || '1');
            const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
            const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            let targetIndex = current + (forward ? 1 : -1);
            let targetRow = rowEl;
            if (targetIndex > lastIndex) {
              targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
              targetIndex = 1;
            } else if (targetIndex < 1) {
              targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
              targetIndex = lastIndex;
            }
            const containerRow = targetRow || rowEl;
            let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
            // Skip detail caret column if present
            if (next && next.classList.contains('detail-column')) {
              let idx = targetIndex + (forward ? 1 : -1);
              const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
              const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
              if (idx < 1 || idx > last2) {
                const altRow = forward
                  ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                  : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
                if (altRow) {
                  next = altRow.querySelector?.(`[data-colindex="${forward ? 1 : last2}"]`);
                } else {
                  next = null;
                }
              } else {
                next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
              }
            }
            if (next) {
              next.focus();
              this.#scrollCellIntoView(next);
            } else if (containerRow && containerRow !== rowEl) {
              // fallback: focus the row itself if no cell found
              containerRow.focus?.();
              this.#scrollRowIntoView(containerRow);
            } else {
              // Virtual boundary: try to scroll to bring the next/prev row into view, then focus in RAF
              const currentAbs = Number(rowEl.getAttribute('aria-rowindex') || '1');
              const wantedAbs = currentAbs + (forward ? 1 : -1);
              const delta = this.configManager.get().rowHeight * (forward ? 1 : -1);
              if (Number.isFinite(wantedAbs) && this.$?.scroll) {
                this.#markKeyboardNav();
                this.$.scroll.scrollTop += delta;
                requestAnimationFrame(() => {
                  const row = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${wantedAbs}"]`);
                  const trg = row?.querySelector?.(`[data-colindex="${targetIndex}"]`);
                  if (trg) {
                    trg.focus();
                    this.#scrollCellIntoView(trg);
                  }
                });
              }
            }
            return;
          }
          // Basic cell-to-cell navigation
          if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
            this.#markKeyboardNav();
            ev.preventDefault();
          const current = Number(cell.dataset.colindex || '1');
          const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
          const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
          let nextIndex = ev.key === 'ArrowLeft' ? current - 1 : current + 1;
          let containerRow = rowEl;
          // Wrap to next/prev row when exceeding bounds (align behavior with Tab)
          if (nextIndex > lastIndex) {
            containerRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
            nextIndex = 1; // selection column on next row
          } else if (nextIndex < 1) {
            containerRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
            nextIndex = lastIndex; // last data column on previous row
          }
          containerRow = containerRow || rowEl;
          let next = containerRow.querySelector?.(`[data-colindex="${nextIndex}"]`);
          // Skip detail caret column if present
          if (next && next.classList.contains('detail-column')) {
            let idx = nextIndex + (ev.key === 'ArrowLeft' ? -1 : 1);
            const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
            const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            if (idx < 1 || idx > last2) {
              const altRow = (ev.key === 'ArrowRight')
                ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
              next = altRow?.querySelector?.(`[data-colindex="${ev.key === 'ArrowRight' ? 1 : last2}"]`) || null;
            } else {
              next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
            }
          }
          if (next) {
            next.focus();
            this.#scrollCellIntoView(next);
          } else if (containerRow && containerRow !== rowEl) {
            containerRow.focus?.();
            this.#scrollRowIntoView(containerRow);
          }
          }
          if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
            this.#markKeyboardNav();
            ev.preventDefault();
            const current = Number(cell.dataset.colindex || '1');
            const sibling = ev.key === 'ArrowDown' ? rowEl.nextElementSibling : rowEl.previousElementSibling;
            if (sibling && sibling.classList.contains('grid-row')) {
              const next = sibling.querySelector(`[data-colindex="${current}"]`);
          if (next) {
            next.focus();
            this.#scrollCellIntoView(next);
          }
            }
          }
          if (ev.key === 'Home' || ev.key === 'End') {
            this.#markKeyboardNav();
            ev.preventDefault();
            const cells = rowEl.querySelectorAll('[data-colindex]');
            if (!cells || !cells.length) return;
            const targetIndex = ev.key === 'Home' ? 1 : Number(cells[cells.length - 1].getAttribute('data-colindex') || cells.length);
            const target = rowEl.querySelector(`[data-colindex="${targetIndex}"]`);
        if (target) {
          target.focus();
          this.#scrollCellIntoView(target);
        }
          }
        });
      }
      rowEl.appendChild(cell);
    });
    return rowEl;
  }

  #renderDetailRow(detailItem, rowIndex) {
    const rowEl = document.createElement('div');
    rowEl.className = 'grid-row detail-row';
    const isAuto = this.configManager.get().detail?.rowHeight === 'auto';
    rowEl.style.height = isAuto ? 'auto' : `${this.configManager.get().rowHeight}px`;
    rowEl.id = `detail-for-${detailItem.key}`;
    const cell = document.createElement('div');
    cell.className = 'grid-cell detail-cell';
    cell.style.flex = '1 1 auto';
    const container = document.createElement('div');
    container.className = 'detail-container';
    cell.appendChild(container);
    rowEl.appendChild(cell);
    const detail = this.configManager.get().detail || {};
    const renderer = detail.renderer;
    // Content cache to prevent re-triggering async renders every paint
    this.state.detailContent = this.state.detailContent || new Map();
    const cached = this.state.detailContent.get(detailItem.key);
    if (cached != null) {
      container.innerHTML = cached;
      if (this.configManager.get().detail?.rowHeight === 'auto') {
        // ensure measurement after injecting cached content
        const key = detailItem.key;
        const scheduleApplyHeight = () => {
          if (this.state.detailRaf) {
            cancelAnimationFrame(this.state.detailRaf);
          }
          this.state.detailRaf = requestAnimationFrame(() => {
            const h = rowEl.getBoundingClientRect().height;
            const prev = this.state.detailHeights.get(key) || 0;
            if (Math.abs(prev - h) > 0.5) {
              this.state.detailHeights.set(key, h);
              this.#emit('detail-resize', { key, rowIndex, height: h });
              this.#updateVirtualRange();
              this.#paintRows();
            }
            if (!prev && h > 0) {
              this.#emit('detail-rendered', { key, rowIndex, height: h });
            }
            this.state.detailRaf = null;
          });
        };
        scheduleApplyHeight();
      }
      return rowEl;
    }
    if (typeof renderer === 'function') {
      const payload = {
        row: detailItem.parentRow,
        rowIndex,
        columns: this.configManager.getColumns(),
        container,
        grid: this
      };
      const result = renderer(payload);
      // Promise support (async renderer)
      if (result && typeof result.then === 'function') {
        // emit loading event
        this.#emit('detail-loading', { key: detailItem.key, rowIndex });
        // place skeleton
        container.innerHTML = `
          <div class="detail-skeleton" aria-hidden="true">
            <div class="line wide"></div>
            <div class="line mid"></div>
            <div class="line narrow"></div>
          </div>
        `;
        // track render sequence to cancel outdated resolutions
        this.state.detailRenderSeq = this.state.detailRenderSeq || new Map();
        const seq = (this.state.detailRenderSeq.get(detailItem.key) || 0) + 1;
        this.state.detailRenderSeq.set(detailItem.key, seq);
        result.then((nodeOrString) => {
          // cancel if outdated
          if (this.state.detailRenderSeq.get(detailItem.key) !== seq) return;
          // cancel if closed
          if (!this.state.detailOpen.has(detailItem.key)) return;
          // apply content
          container.innerHTML = '';
          if (nodeOrString instanceof Node) {
            container.appendChild(nodeOrString);
          } else if (nodeOrString != null) {
            container.innerHTML = String(nodeOrString);
          }
          // cache final HTML to avoid re-render loop on next paints
          this.state.detailContent.set(detailItem.key, container.innerHTML);
          // measure after content applied
          if (this.configManager.get().detail?.rowHeight === 'auto') {
            scheduleApplyHeight();
          }
        }).catch((error) => {
          // emit error
          this.#emit('detail-error', { key: detailItem.key, rowIndex, error: String(error) });
        });
      } else {
        if (result instanceof Node) {
          container.appendChild(result);
        } else if (typeof result === 'string') {
          container.innerHTML = result;
        }
      }
    } else {
      container.textContent = 'No detail renderer provided';
    }
    // Measure and observe height if auto
    if (this.configManager.get().detail?.rowHeight === 'auto') {
      const key = detailItem.key;
      const scheduleApplyHeight = () => {
        if (this.state.detailRaf) {
          cancelAnimationFrame(this.state.detailRaf);
        }
        this.state.detailRaf = requestAnimationFrame(() => {
          const h = rowEl.getBoundingClientRect().height;
          const prev = this.state.detailHeights.get(key) || 0;
          if (Math.abs(prev - h) > 0.5) {
            this.state.detailHeights.set(key, h);
            this.#emit('detail-resize', { key, rowIndex, height: h });
            this.#updateVirtualRange();
            this.#paintRows();
          }
          // emit rendered at first measure
          if (!prev && h > 0) {
            this.#emit('detail-rendered', { key, rowIndex, height: h });
          }
          this.state.detailRaf = null;
        });
      };
      scheduleApplyHeight();
      if (typeof ResizeObserver !== 'undefined') {
        const obs = new ResizeObserver(() => scheduleApplyHeight());
        obs.observe(rowEl);
        this.state.detailObservers.set(key, obs);
      }
    }
    return rowEl;
  }

  #renderDetailCaretCell(row, rowIndex) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell detail-column pinned-left';
    const width = 28;
    cell.style.flex = '0 0 auto';
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
    cell.style.flexBasis = `${width}px`;
    // Programmatically focusable for arrow navigation, but not part of tab order
    cell.tabIndex = -1;
    const detail = this.configManager.get().detail || {};
    if (detail.enabled && detail.showCaret) {
      const key = this.selectionController.getKey(row);
      const expanded = this.isDetailOpen(key);
      const caret = document.createElement('button');
      caret.type = 'button';
      caret.className = `detail-caret ${expanded ? 'expanded' : ''}`;
      caret.setAttribute('aria-label', expanded ? 'Hide details' : 'Show details');
      caret.setAttribute('aria-expanded', String(expanded));
      caret.setAttribute('aria-controls', `detail-for-${key}`);
      // Remove from tab order to avoid double-Tab between checkbox and first data cell
      caret.tabIndex = -1;
      caret.textContent = expanded ? '▾' : '▸';
      const stop = (ev) => {
        if (detail.caretAffectsSelection !== true) {
          ev.stopPropagation();
        }
        ev.preventDefault();
      };
      caret.addEventListener('mousedown', stop);
      caret.addEventListener('dblclick', stop);
      caret.addEventListener('click', (ev) => {
        stop(ev);
        const before = this.isDetailOpen(key);
        this.toggleRowDetail(key, row, rowIndex);
        caret.classList.toggle('expanded', !before);
        caret.setAttribute('aria-expanded', String(!before));
        caret.textContent = !before ? '▾' : '▸';
        caret.focus();
      });
      caret.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          const before = this.isDetailOpen(key);
          this.toggleRowDetail(key, row, rowIndex);
          caret.classList.toggle('expanded', !before);
          caret.setAttribute('aria-expanded', String(!before));
          caret.textContent = !before ? '▾' : '▸';
          caret.focus();
        }
      });
      cell.appendChild(caret);
    }
    return cell;
  }

  #renderGroupRow(node, rowIndex) {
    const rowEl = document.createElement('div');
    rowEl.className = `grid-row group-row level-${node.level}`;
    rowEl.style.height = `${this.configManager.get().rowHeight}px`;
    rowEl.dataset.groupKey = node.key;
    // Accessibility and focus
    rowEl.tabIndex = 0;
    rowEl.setAttribute('role', 'row');
    if (typeof rowIndex === 'number') {
      rowEl.setAttribute('aria-rowindex', String(rowIndex + 1));
    }
    rowEl.setAttribute('aria-level', String((node.level ?? 0) + 1));
    rowEl.setAttribute('aria-expanded', String(this.#isGroupExpanded(node.key)));
    const expanded = this.#isGroupExpanded(node.key);
    rowEl.addEventListener('click', (event) => {
      if (event.target.closest('.group-caret')) {
        return;
      }
      this.#toggleGroupNodeAnimated(node, !expanded);
    });
    rowEl.addEventListener('keydown', (event) => {
      const key = event.key;
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        this.#toggleGroupNodeAnimated(node, !this.#isGroupExpanded(node.key));
        return;
      }
      if (key === 'ArrowRight') {
        event.preventDefault();
        this.#toggleGroupNodeAnimated(node, true);
        return;
      }
      if (key === 'ArrowLeft') {
        event.preventDefault();
        this.#toggleGroupNodeAnimated(node, false);
        return;
      }
      if (key === 'ArrowDown') {
        event.preventDefault();
        this.#focusAdjacentRow(rowEl, 'next');
        return;
      }
      if (key === 'ArrowUp') {
        event.preventDefault();
        this.#focusAdjacentRow(rowEl, 'prev');
        return;
      }
      if (key === 'Home') {
        event.preventDefault();
        const first = this.$?.virtual?.querySelector?.('.grid-row');
        first?.focus();
        return;
      }
      if (key === 'End') {
        event.preventDefault();
        const rows = this.$?.virtual?.querySelectorAll?.('.grid-row');
        const last = rows && rows[rows.length - 1];
        last?.focus();
      }
    });
    const columns = this.#getOrderedColumns();
    const rightBoundary = this.state.pinBoundaries?.right;
    // Adds an aligned pinned selection cell when enabled
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    const selection = this.configManager.get().selection || {};
    const groupSelectEnabled = selectionEnabled && selection.mode === 'multi' && selection.groupBehavior === 'toggle-descendants';
    let colIndex = 1;
    if (groupSelectEnabled) {
      const selCell = document.createElement('div');
      selCell.className = 'grid-cell selection-cell pinned-left';
      selCell.setAttribute('role', 'gridcell');
      selCell.setAttribute('aria-colindex', String(colIndex));
      selCell.dataset.colindex = String(colIndex);
      selCell.tabIndex = 0;
      colIndex += 1;
      selCell.dataset.field = SELECTION_FIELD;
      selCell.dataset.pinned = 'left';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'selection-checkbox';
      // i18n/ARIA
      const selLabels = this.configManager.get().labels?.selection || {};
      const groupAria = selLabels.groupCheckboxAria || 'Select group';
      checkbox.setAttribute('aria-label', groupAria);
      const descendantRows = this.#getGroupLeafRows(node);
      const total = descendantRows.length;
      const selectedCount = descendantRows.reduce((acc, r) => acc + (this.selectionController.isSelected(r) ? 1 : 0), 0);
      checkbox.checked = total > 0 && selectedCount === total;
      checkbox.indeterminate = selectedCount > 0 && selectedCount < total;
      checkbox.addEventListener('click', (event) => event.stopPropagation());
      checkbox.addEventListener('change', () => {
        const targetSelected = checkbox.checked;
        this.selectionController.setRowsSelected(descendantRows, targetSelected);
      });
      // Keyboard navigation from group selection checkbox
      checkbox.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          e.stopPropagation();
          const forward = !e.shiftKey;
          const current = Number(selCell.dataset.colindex || '1');
          const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
          const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
          let targetIndex = current + (forward ? 1 : -1);
          let targetRow = rowEl;
          if (targetIndex > lastIndex) {
            targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
            targetIndex = 1;
          } else if (targetIndex < 1) {
            targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
            targetIndex = lastIndex;
          }
          const containerRow = targetRow || rowEl;
          let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
          if (next && next.classList.contains('detail-column')) {
            let idx = targetIndex + (forward ? 1 : -1);
            const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
            const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            if (idx < 1 || idx > last2) {
              const altRow = forward
                ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
              next = altRow?.querySelector?.(`[data-colindex="${forward ? 1 : last2}"]`) || null;
            } else {
              next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
            }
          }
          if (next) {
            next.focus();
            this.#scrollCellIntoView(next);
          } else if (containerRow && containerRow !== rowEl) {
            containerRow.focus?.();
            this.#scrollRowIntoView(containerRow);
          }
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.key === 'ArrowLeft' ? -1 : 1;
          const current = Number(selCell.dataset.colindex || '1');
          const cells = Array.from(rowEl.querySelectorAll('[data-colindex]'));
          const lastIndex = cells.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
          let targetIndex = current + delta;
          let targetRow = rowEl;
          if (targetIndex < 1) {
            targetRow = rowEl.previousElementSibling?.classList?.contains('grid-row') ? rowEl.previousElementSibling : null;
            targetIndex = lastIndex;
          } else if (targetIndex > lastIndex) {
            targetRow = rowEl.nextElementSibling?.classList?.contains('grid-row') ? rowEl.nextElementSibling : null;
            targetIndex = 1;
          }
          const containerRow = targetRow || rowEl;
          let next = containerRow.querySelector?.(`[data-colindex="${targetIndex}"]`);
          if (next && next.classList.contains('detail-column')) {
            let idx = targetIndex + delta;
            const cells2 = Array.from(containerRow.querySelectorAll('[data-colindex]'));
            const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
            if (idx < 1 || idx > last2) {
              const altRow = delta > 0
                ? (containerRow.nextElementSibling?.classList?.contains('grid-row') ? containerRow.nextElementSibling : null)
                : (containerRow.previousElementSibling?.classList?.contains('grid-row') ? containerRow.previousElementSibling : null);
              next = altRow?.querySelector?.(`[data-colindex="${delta > 0 ? 1 : last2}"]`) || null;
            } else {
              next = containerRow.querySelector?.(`[data-colindex="${idx}"]`);
            }
          }
          if (next) {
            next.focus();
            this.#scrollCellIntoView(next);
          } else if (containerRow && containerRow !== rowEl) {
            containerRow.focus?.();
            this.#scrollRowIntoView(containerRow);
          }
          return;
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          const current = Number(selCell.dataset.colindex || '1');
          const sibling = e.key === 'ArrowDown' ? rowEl.nextElementSibling : rowEl.previousElementSibling;
          if (sibling && sibling.classList.contains('grid-row')) {
            let next = sibling.querySelector?.(`[data-colindex="${current}"]`);
            if (next && next.classList.contains('detail-column')) {
              const cells2 = Array.from(sibling.querySelectorAll('[data-colindex]'));
              const last2 = cells2.reduce((m, c) => Math.max(m, Number(c.getAttribute('data-colindex') || '1')), 1);
              next = sibling.querySelector?.('[data-colindex="2"]') || sibling.querySelector?.(`[data-colindex="${Math.min(last2, 2)}"]`);
            }
            if (next) {
              next.focus();
              this.#scrollCellIntoView(next);
            }
          }
        }
      });
      selCell.appendChild(checkbox);
      const width = this.#getSelectionColumnWidth();
      selCell.style.flex = '0 0 auto';
      selCell.style.width = `${width}px`;
      selCell.style.minWidth = `${width}px`;
      selCell.style.maxWidth = `${width}px`;
      selCell.style.flexBasis = `${width}px`;
      const offsets = this.state.pinnedOffsets.left || {};
      selCell.style.left = `${offsets[SELECTION_FIELD] || 0}px`;
      selCell.style.right = '';
      rowEl.appendChild(selCell);
    }
    columns.forEach((column, index) => {
      const cell = document.createElement('div');
      cell.className = 'grid-cell group-cell';
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-colindex', String(colIndex));
      cell.dataset.colindex = String(colIndex);
      cell.tabIndex = 0;
      colIndex += 1;
      this.#decoratePinnedCell(cell, column, rightBoundary);
      this.#applyColumnSizing(cell, column);
      if (column.field === node.field) {
        cell.classList.add('group-label-cell');
        cell.style.paddingLeft = `${node.level * 16}px`;
        const caret = this.#renderGroupCaret(node, expanded);
        cell.appendChild(caret);
        const label = document.createElement('span');
        label.className = 'group-label';
        const formatter = this.configManager.get().grouping?.groupLabelFormatter;
        const defaultText = `${node.label}: ${node.value} (${node.count})`;
        if (typeof formatter === 'function') {
          const out = formatter({ node, aggregates: node.aggregates, level: node.level });
          if (out instanceof Node) {
            label.appendChild(out);
          } else {
            label.textContent = out ?? defaultText;
          }
        } else {
          label.textContent = defaultText;
        }
        cell.appendChild(label);
      } else if (node.aggregates && typeof node.aggregates[column.field] !== 'undefined' && node.aggregates[column.field] !== null) {
        const aggregateValue = node.aggregates[column.field];
        const formatted = typeof column.formatter === 'function'
          ? column.formatter({ value: aggregateValue, row: null, column, rowIndex: null })
          : aggregateValue;
        cell.textContent = formatted ?? '';
      } else {
        cell.textContent = '';
      }
      rowEl.appendChild(cell);
    });
    return rowEl;
  }

  #renderGroupCaret(node, expanded) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'group-caret';
    button.setAttribute('aria-label', expanded ? 'Réduire le groupe' : 'Développer le groupe');
    button.setAttribute('aria-expanded', String(expanded));
    button.innerHTML = expanded ? '▾' : '▸';
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.#toggleGroupNodeAnimated(node, !expanded);
    });
    return button;
  }

  #focusAdjacentRow(currentEl, direction = 'next') {
    if (!currentEl) return;
    let el = direction === 'next' ? currentEl.nextElementSibling : currentEl.previousElementSibling;
    while (el) {
      if (el.classList && el.classList.contains('grid-row')) {
        el.focus();
        this.#scrollRowIntoView(el);
        return;
      }
      el = direction === 'next' ? el.nextElementSibling : el.previousElementSibling;
    }
  }

  #getGroupLeafRows(node) {
    const rows = [];
    const walk = (n) => {
      if (!n) return;
      if (n.__leaf && n.row) {
        rows.push(n.row);
        return;
      }
      if (n.__group && Array.isArray(n.children)) {
        n.children.forEach(walk);
      }
    };
    walk(node);
    return rows;
  }

  #decoratePinnedCell(cell, column, rightBoundary) {
    cell.dataset.pinned = column.pinned || '';
    if (column.pinned === 'left') {
      cell.classList.add('pinned-left');
      cell.style.left = `${this.state.pinnedOffsets.left[column.field] || 0}px`;
      cell.style.right = '';
    } else if (column.pinned === 'right') {
      cell.classList.add('pinned-right');
      cell.style.right = `${this.state.pinnedOffsets.right[column.field] || 0}px`;
      cell.style.left = '';
      if (column.field === rightBoundary) {
        cell.classList.add('pin-right-boundary');
      }
    } else {
      cell.classList.remove('pinned-left', 'pinned-right');
      cell.style.left = '';
      cell.style.right = '';
    }
  }

  #renderSelectionCell(row) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell selection-cell pinned-left';
    cell.dataset.field = SELECTION_FIELD;
    cell.dataset.pinned = 'left';
    // Programmatically focusable only (skip tab order to avoid double-Tab: checkbox → cell)
    cell.tabIndex = -1;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'selection-checkbox';
    // i18n/ARIA
    const selLabels = this.configManager.get().labels?.selection || {};
    const rowAriaBase = selLabels.rowCheckboxAria || 'Select row';
    const key = this.selectionController.getKey(row);
    checkbox.setAttribute('aria-label', key != null ? `${rowAriaBase} ${key}` : rowAriaBase);
    checkbox.checked = this.selectionController.isSelected(row);
    checkbox.addEventListener('click', (event) => event.stopPropagation());
    checkbox.addEventListener('change', () => {
      this.selectionController.setRowSelected(row, checkbox.checked);
    });
    cell.appendChild(checkbox);
    const width = this.#getSelectionColumnWidth();
    cell.style.flex = '0 0 auto';
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
    cell.style.flexBasis = `${width}px`;
    const offsets = this.state.pinnedOffsets.left || {};
    cell.style.left = `${offsets[SELECTION_FIELD] || 0}px`;
    cell.style.right = '';
    return cell;
  }

  #renderCellContent({ row, column, value, rowIndex }) {
    if (typeof column.renderer === 'function') {
      return column.renderer({ value, row, column, rowIndex });
    }
    if (typeof column.formatter === 'function') {
      return column.formatter({ value, row, column, rowIndex });
    }
    return value;
  }

  #commitEdit(rowIndex, field, value) {
    this.state.editing = null;
    const column = (this.configManager.getColumns() || []).find((c) => c.field === field) || {};
    if (this.#isEditControlled(column)) {
      const commit = () => {
        // apply mutation then emit edited
        this.dataController.updateCell(rowIndex, field, value);
        this.#emit('cell-edited', { rowIndex, field, value });
        this.repaint();
      };
      const reject = (reason) => {
        this.#emit('cell-edit-cancel', { rowIndex, field, value, reason });
        this.repaint();
      };
      this.#emit('cell-edit-request', { rowIndex, field, value, commit, reject, row: this.dataController.getRow?.(rowIndex) });
      return;
    }
    // managed: capture old value, then apply, then push to undo if changed
    const beforeRow = this.dataController.getRow(rowIndex);
    const beforeValue = beforeRow ? beforeRow[field] : undefined;
    const beforeKey = beforeRow ? this.selectionController.getKey(beforeRow) : undefined;
    const beforeOriginalIndex = beforeRow?.__originalIndex ?? rowIndex;
    // no-op if unchanged: close editor UI but do not mutate, do not emit, do not touch stacks
    if (beforeValue === value) {
      this.#paintRows();
      return;
    }
    this.dataController.updateCell(rowIndex, field, value);
    this.#emit('cell-edited', { rowIndex, field, value });
    this.#paintRows();
    // Push to history timeline (managed only)
    try {
      if (this.state.historyApplying) { return; }
      const editCfg = this.configManager.get().edit || {};
      const undoCfg = editCfg.undo || {};
      if (undoCfg.enabled !== false) {
        if (beforeKey !== undefined && beforeKey !== null && beforeValue !== value) {
          // truncate future
          if (Array.isArray(this.state.history) && Number.isFinite(this.state.historyPtr)) {
            this.state.history = this.state.history.slice(0, this.state.historyPtr);
          } else {
            this.state.history = [];
            this.state.historyPtr = 0;
          }
          // push entry
          const entry = { type: 'cell', key: beforeKey, field, oldValue: beforeValue, newValue: value, originalIndex: beforeOriginalIndex };
          this.state.history.push(entry);
          // cap depth
          const maxDepth = typeof undoCfg.maxDepth === 'number' ? Math.max(1, undoCfg.maxDepth) : 200;
          if (this.state.history.length > maxDepth) {
            this.state.history.shift();
          } else {
            this.state.historyPtr += 1;
          }
        }
      }
    } catch {}
  }

  #isCellEditable(column) {
    const edit = this.configManager.get().edit || {};
    const enabled = edit.enabled !== false;
    const colEditable = column.editable !== false;
    return enabled && colEditable;
  }

  #isEditControlled(column) {
    const globalMode = this.configManager.get().edit?.mode === 'controlled';
    const colMode = column && typeof column.editMode === 'string' ? column.editMode : null;
    const mode = colMode || (globalMode ? 'controlled' : 'managed');
    return mode === 'controlled';
  }

  #navigateAfterCommit(rowIndex, colIndex, nav) {
    const { tab = false, shift = false, stay = false } = nav || {};
    const columns = this.#getOrderedColumns();
    const isEditable = (col) => this.#isCellEditable(col);
    // base index for data cells in DOM (accounts for selection/caret columns)
    const selectionCol = this.#shouldRenderSelectionColumn();
    const caretCol = this.#shouldRenderDetailCaretColumn();
    const baseIndex = 1 + (selectionCol ? 1 : 0) + (caretCol ? 1 : 0);
    if (stay) {
      // Sortir l'éditeur, repeindre et refocus la même cellule
      this.#paintRows();
      requestAnimationFrame(() => {
        const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${rowIndex + 1}"]`);
        const target = rowNode?.querySelector?.(`[data-colindex="${baseIndex + colIndex}"]`);
        if (target) {
          target.focus();
          this.#scrollCellIntoView(target);
        }
      });
      return;
    }
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const delta = tab ? (shift ? -1 : 1) : 1;
    // search next editable cell
    for (let i = 0; i < columns.length * 2; i += 1) {
      nextCol += delta;
      if (nextCol >= columns.length) {
        nextCol = 0;
        nextRow += 1;
      } else if (nextCol < 0) {
        nextCol = columns.length - 1;
        nextRow -= 1;
      }
      if (nextRow < 0) break;
      const col = columns[nextCol];
      if (col && isEditable(col)) {
        this.state.editing = { rowIndex: nextRow, field: col.field };
        this.#paintRows();
        // Focus explicite de l'éditeur (ou de la cellule) de destination
        requestAnimationFrame(() => {
          const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${nextRow + 1}"]`);
          const cellNode = rowNode?.querySelector?.(`[data-colindex="${baseIndex + nextCol}"]`);
          const editorEl = cellNode?.querySelector?.('input,select,textarea,button');
          if (editorEl) {
            try { editorEl.focus(); } catch {}
          } else if (cellNode) {
            try { cellNode.focus(); } catch {}
          }
        });
        return;
      }
    }
    // no next editable cell; just repaint
    this.#paintRows();
  }

  #handleSort(column) {
    const current = this.dataController.sortModel?.find((item) => item.field === column.field);
    let nextDirection = 'asc';
    if (current?.direction === 'asc') nextDirection = 'desc';
    else if (current?.direction === 'desc') nextDirection = null;
    const baseModel = (this.dataController.sortModel || []).filter((item) => item.field !== column.field);
    const nextSortModel = baseModel.slice();
    if (nextDirection) {
      nextSortModel.push({ field: column.field, direction: nextDirection });
    }
    if (this.configManager.get().sortMode === 'controlled') {
      this.#emit('sort-request', { field: column.field, direction: nextDirection, sortModel: nextSortModel });
      return;
    }
    this.dataController.setSortModel(nextSortModel);
    this.#render();
  }

  #getOrderedColumns() {
    const columns = this.configManager.getColumns();
    const order = this.state.columnOrder;
    let ordered = order.length
      ? order.map((field) => columns.find((column) => column.field === field)).filter(Boolean)
      : columns.slice();
    // filter hidden columns
    ordered = ordered.filter((col) => col.hidden !== true);
    if (this.#isGroupingEnabled()) {
      const groupingOrder = this.#getGroupingOrder();
      const seen = new Set();
      const grouped = [];
      groupingOrder.forEach((field) => {
        const column = ordered.find((col) => col.field === field);
        if (column && !seen.has(field)) {
          grouped.push(column);
          seen.add(field);
        }
      });
      ordered = [...grouped, ...ordered.filter((column) => !seen.has(column.field))];
    }
    return ordered;
  }

  #getColumnsByPin() {
    const orderedColumns = this.#getOrderedColumns();
    const left = [];
    const right = [];
    const center = [];
    orderedColumns.forEach((column) => {
      if (column.pinned === 'left') {
        left.push(column);
        return;
      }
      if (column.pinned === 'right') {
        right.push(column);
        return;
      }
      center.push(column);
    });
    return {
      left,
      right,
      center,
      ordered: [...left, ...center, ...right]
    };
  }

  #getGroupingOrder() {
    const grouping = this.configManager.get().grouping || {};
    return Array.isArray(grouping.columns) ? grouping.columns.filter(Boolean) : [];
  }

  #getGroupingSignature() {
    const grouping = this.configManager.get().grouping || {};
    if (!grouping.enabled || !Array.isArray(grouping.columns) || !grouping.columns.length) {
      return 'disabled';
    }
    return grouping.columns.join('|');
  }

  #handleGroupPanelDrop(event) {
    const field = event.dataTransfer?.getData('text/plain');
    if (!field || !this.#isColumnGroupable(field)) {
      return;
    }
    const targetChip = event.target.closest ? event.target.closest('.group-panel-chip') : null;
    if (targetChip && targetChip.dataset.field === field) {
      return;
    }
    const current = this.#getGroupingOrder();
    const reduced = current.filter((col) => col !== field);
    if (targetChip) {
      const targetField = targetChip.dataset.field;
      const targetIndex = reduced.indexOf(targetField);
      if (targetIndex === -1) {
        const next = [...reduced, field];
        this.#emit('group-reorder', { order: next, moved: field, target: targetField, position: 'append' });
        this.setGroupingColumns(next);
        return;
      }
      reduced.splice(targetIndex, 0, field);
      this.#emit('group-reorder', { order: reduced, moved: field, target: targetField, position: 'before' });
      this.setGroupingColumns(reduced);
      return;
    }
    const next = [...reduced, field];
    this.#emit('group-reorder', { order: next, moved: field, target: null, position: 'append' });
    this.setGroupingColumns(next);
  }

  #isColumnGroupable(field) {
    if (!field) return false;
    const column = this.configManager.getColumns().find((col) => col.field === field);
    if (!column) return false;
    return column.groupable !== false;
  }

  #getGroupedDisplayRows() {
    const tree = this.dataController.getGroupTree();
    if (!Array.isArray(tree) || !tree.length) {
      return this.dataController.getRows();
    }
    const rows = [];
    const traverse = (nodes) => {
      nodes.forEach((node) => {
        if (node.__group) {
          rows.push({ __group: true, node });
          if (this.#isGroupExpanded(node.key)) {
            traverse(node.children || []);
          }
        } else if (node.__leaf) {
          const dataRow = node.row;
          dataRow.__groupLevel = node.level || 0;
          rows.push(dataRow);
        }
      });
    };
    traverse(tree);
    return rows;
  }

  #getDisplayRows() {
    const base = (() => {
    if (this.#isGroupingEnabled()) {
      return this.#getGroupedDisplayRows();
    }
    if (this.configManager.get().pagination?.enabled === false) {
      return this.dataController.getRows();
    }
    return this.paginationController.mode === 'managed'
      ? this.paginationController.getPageRows()
      : this.dataController.getRows();
    })();
    const detail = this.configManager.get().detail || {};
    if (!detail.enabled) return base;
    return this.#augmentWithDetailRows(base);
  }

  #augmentWithDetailRows(rows) {
    const result = [];
    rows.forEach((r) => {
      result.push(r);
      if (r && !r.__group) {
        const key = this.selectionController.getKey(r);
        if (this.state.detailOpen.has(key)) {
          result.push({ __detail: true, key, parentRow: r });
        }
      }
    });
    return result;
  }

  #handleResizeMove(event) {
    if (!this.resizing) return;
    const delta = event.clientX - this.resizing.startX;
    // Enforce a minimum width that guarantees header label + icons remain visible
    const headerMin = this.#computeHeaderMinWidth(this.resizing.column.field);
    const width = Math.max(headerMin, Math.max(60, this.resizing.startWidth + delta));
    this.resizing.column.width = width;
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
  }

  #handleResizeEnd() {
    if (!this.resizing) return;
    window.removeEventListener('mousemove', this.boundResizeMove);
    window.removeEventListener('mouseup', this.boundResizeEnd);
    this.resizing = null;
    this.columnDragLocked = false;
    const columns = this.configManager.getColumns();
    this.updateColumns(columns);
    this.#emit('column-resize', { columns });
  }

  #bindResizeHandle(cell, column) {
    const handle = cell.querySelector('.resize-handle');
    handle.addEventListener('mousedown', (event) => {
      // Detect double-click early on mousedown to trigger auto-fit reliably
      if (event.detail && event.detail >= 2) {
        event.preventDefault();
        event.stopPropagation();
        this.#autoFitColumn(column.field);
        return;
      }
      event.stopPropagation();
      this.columnDragLocked = true;
      this.resizing = { column, startX: event.clientX, startWidth: column.width || cell.offsetWidth };
      this.boundResizeMove = this.boundResizeMove || this.#handleResizeMove.bind(this);
      this.boundResizeEnd = this.boundResizeEnd || this.#handleResizeEnd.bind(this);
      window.addEventListener('mousemove', this.boundResizeMove);
      window.addEventListener('mouseup', this.boundResizeEnd);
    });
    handle.addEventListener('dblclick', (event) => {
      event.stopPropagation();
      this.#autoFitColumn(column.field);
    });
  }

  /**
   * Computes the minimal width required to fully display the header label and affordances.
   * This mirrors the auto-fit header accounting (label + icons + paddings + resize handle).
   * @param {string} field
   * @returns {number} minimum width in pixels
   * @private
   */
  #computeHeaderMinWidth(field) {
    try {
      const cell = this.$?.header?.querySelector?.(`.grid-header-cell[data-field="${field}"]`);
      if (!cell) {
        // fallback: label only + generic paddings + handle
        const font = getComputedStyle(this.$.root).font;
        const measure = document.createElement('span');
        measure.style.position = 'absolute';
        measure.style.visibility = 'hidden';
        measure.style.whiteSpace = 'nowrap';
        measure.style.left = '-10000px';
        measure.style.top = '0';
        measure.style.font = font;
        measure.textContent = String(field || '');
        document.body.appendChild(measure);
        const w = measure.offsetWidth;
        measure.remove();
        return Math.ceil(w + 16 + 16 + 5);
      }
      const cs = getComputedStyle(cell);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const handle = cell.querySelector('.resize-handle');
      const handleW = handle ? (handle.getBoundingClientRect().width || 5) : 5;
      const afford = cell.querySelector('.column-affordances');
      const affordW = afford ? (afford.getBoundingClientRect().width || 0) : 0;
      // Prefer direct measurement of the label element if present
      const labelEl = cell.querySelector('.label');
      let labelW = 0;
      if (labelEl && labelEl.getBoundingClientRect) {
        labelW = labelEl.getBoundingClientRect().width || 0;
      } else {
        const font = getComputedStyle(this.$.root).font;
        const meas = document.createElement('span');
        meas.style.position = 'absolute';
        meas.style.visibility = 'hidden';
        meas.style.whiteSpace = 'nowrap';
        meas.style.left = '-10000px';
        meas.style.top = '0';
        meas.style.font = font;
        const col = (this.configManager.getColumns() || []).find((c) => c.field === field) || {};
        meas.textContent = String(col.headerName || field || '');
        document.body.appendChild(meas);
        labelW = meas.offsetWidth || 0;
        meas.remove();
      }
      return Math.ceil(labelW + affordW + padL + padR + handleW);
    } catch {
      return 60;
    }
  }

  #bindColumnDrag(cell) {
    cell.addEventListener('dragstart', (event) => {
      if (this.resizing || this.columnDragLocked) {
        event.preventDefault();
        return;
      }
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'copyMove';
      }
      event.dataTransfer.setData('text/plain', cell.dataset.field);
      cell.classList.add('dragging');
    });
    cell.addEventListener('dragend', () => {
      cell.classList.remove('dragging');
    });
    cell.addEventListener('dragover', (event) => {
      event.preventDefault();
    });
    cell.addEventListener('drop', (event) => {
      event.preventDefault();
      const sourceField = event.dataTransfer.getData('text/plain');
      const targetField = cell.dataset.field;
      this.#reorderColumns(sourceField, targetField);
    });
  }

  #reorderColumns(sourceField, targetField) {
    const order = [...this.state.columnOrder];
    const fromIndex = order.indexOf(sourceField);
    const toIndex = order.indexOf(targetField);
    if (fromIndex === -1 || toIndex === -1) return;
    order.splice(fromIndex, 1);
    order.splice(toIndex, 0, sourceField);
    this.state.columnOrder = order.slice();
    const columns = this.configManager.getColumns().map((column) => ({ ...column }));
    const sourceColumn = columns.find((column) => column.field === sourceField);
    const targetColumn = columns.find((column) => column.field === targetField);
    if (sourceColumn && targetColumn) {
      const targetZone = targetColumn.pinned || null;
      const currentZone = sourceColumn.pinned || null;
      const pinAllowed = this.#isColumnPinningAllowed(sourceColumn);
      const zoneAllowed = !targetZone || this.#isPinDirectionAllowed(targetZone);
      const nextZone = pinAllowed && zoneAllowed ? targetZone : currentZone;
      sourceColumn.pinned = nextZone || undefined;
    }
    const map = new Map(columns.map((col) => [col.field, col]));
    const reorderedColumns = order.map((field) => map.get(field)).filter(Boolean);
    this.updateColumns(reorderedColumns);
    this.#renderHeader();
    this.#applyPinnedOffsets();
    this.#paintRows();
    this.#emit('column-order-change', { columns: this.configManager.getColumns() });
  }

  #updateSingleColumn(field, updates = {}) {
    const columns = this.configManager.getColumns().map((column) =>
      column.field === field ? { ...column, ...updates } : column
    );
    this.updateColumns(columns);
  }

  #safeJsonParse(value) {
    try {
      return JSON.parse(value);
    } catch (error) {
      this.logger.error('JSON invalide fourni au composant', { value, error });
      return null;
    }
  }

  #emit(name, detail = {}) {
    this.dispatchEvent(new CustomEvent(name, {
      detail,
      bubbles: false,
      composed: false
    }));
  }

  #focusCell(rowIndex, field) {
    return;
  }

  #inferFocusFromDOM(startEl) {
    return null;
  }

  /**
   * Public API: set post-edit navigation behavior.
   * @param {{ enter?: 'stay'|'move', esc?: 'stay'|'move' }} behavior
   */
  setEditNavigation(behavior = {}) {
    const edit = this.configManager.get().edit || {};
    const current = edit.postEditNavigation || {};
    const next = {
      ...current,
      ...(typeof behavior.enter === 'string' ? { enter: behavior.enter } : {}),
      ...(typeof behavior.esc === 'string' ? { esc: behavior.esc } : {})
    };
    this.configManager.update({ edit: { ...edit, postEditNavigation: next } });
  }

  /**
   * Public API: can undo/redo
   */
  canUndo() {
    const p = this.state.historyPtr ?? 0;
    const h = this.state.history || [];
    if (p > 0 && h.length) return true;
    return Array.isArray(this.state.undoStack) && this.state.undoStack.length > 0;
  }
  canRedo() {
    const p = this.state.historyPtr ?? 0;
    const h = this.state.history || [];
    if (p < h.length && h.length) return true;
    return Array.isArray(this.state.redoStack) && this.state.redoStack.length > 0;
  }
  clearHistory() {
    this.state.history = [];
    this.state.historyPtr = 0;
    this.state.undoStack = [];
    this.state.redoStack = [];
  }

  /**
   * Public API: enable/disable undo/redo hotkeys at runtime.
   * @param {boolean} enabled
   */
  setUndoHotkeys(enabled = true) {
    const edit = this.configManager.get().edit || {};
    const undo = edit.undo || {};
    this.configManager.update({ edit: { ...edit, undo: { ...undo, hotkeys: !!enabled } } });
  }

  /**
   * Public API: enable/disable click-to-select on rows at runtime.
   * @param {boolean} enabled
   */
  setClickToSelect(enabled = true) {
    const sel = this.configManager.get().selection || {};
    this.configManager.update({ selection: { ...sel, clickToSelect: !!enabled } });
  }

  /**
   * Public API: undo last managed edit
   */
  undo() {
    const editCfg = this.configManager.get().edit || {};
    if (editCfg.mode === 'controlled') return; // skip in controlled
    // Timeline-first
    const hist = this.state.history || [];
    const ptr = this.state.historyPtr ?? 0;
    if (ptr > 0 && hist.length) {
      const entry = hist[ptr - 1];
      if (!entry) return;
      this.state.historyApplying = true;
      try {
        if (entry.type === 'batch' && Array.isArray(entry.items)) {
          const curRows = this.dataController.getRows?.() || [];
          for (const it of entry.items) {
            let rowIndex = -1;
            for (let i = 0; i < curRows.length; i += 1) {
              if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
            }
            if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
              rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
            }
            if (rowIndex === -1) continue;
            this.dataController.updateCell(rowIndex, it.field, it.oldValue);
            this.#emit('cell-edited', { rowIndex, field: it.field, value: it.oldValue });
          }
        } else if (entry.type === 'cell') {
          const rows = this.dataController.getRows() || [];
          let rowIndex = -1;
          for (let i = 0; i < rows.length; i += 1) {
            if (this.selectionController.getKey(rows[i]) === entry.key) { rowIndex = i; break; }
          }
          if (rowIndex === -1 && Number.isFinite(entry.originalIndex)) {
            rowIndex = Math.min(rows.length - 1, Math.max(0, entry.originalIndex));
          }
          if (rowIndex !== -1) {
            this.dataController.updateCell(rowIndex, entry.field, entry.oldValue);
            this.#emit('cell-edited', { rowIndex, field: entry.field, value: entry.oldValue });
          }
        }
      } finally {
        this.state.historyApplying = false;
      }
      this.state.historyPtr = ptr - 1;
      this.repaint();
      return;
    }
    // Fallback legacy stacks
    if (!this.canUndo()) return;
    const entry = this.state.undoStack.pop();
    if (!entry) return;
    // Batch undo
    if (entry.type === 'batch' && Array.isArray(entry.items)) {
      const inverse = { type: 'batch', items: entry.items.map(it => ({ ...it, oldValue: it.newValue, newValue: it.oldValue })) };
      this.state.redoStack.push(inverse);
      this.state.historyApplying = true;
      try {
        const curRows = this.dataController.getRows?.() || [];
        for (const it of entry.items) {
          let rowIndex = -1;
          for (let i = 0; i < curRows.length; i += 1) {
            if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
          }
          if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
            rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
          }
          if (rowIndex === -1) continue;
          this.dataController.updateCell(rowIndex, it.field, it.oldValue);
          this.#emit('cell-edited', { rowIndex, field: it.field, value: it.oldValue });
        }
      } finally {
        this.state.historyApplying = false;
      }
      this.repaint();
      return;
    }
    const { key, field, oldValue, newValue, originalIndex } = entry;
    // find row index by key in current view
    const rows = this.dataController.getRows() || [];
    let rowIndex = -1;
    for (let i = 0; i < rows.length; i += 1) {
      if (this.selectionController.getKey(rows[i]) === key) { rowIndex = i; break; }
    }
    if (rowIndex === -1 && Number.isFinite(originalIndex)) {
      rowIndex = Math.min(rows.length - 1, Math.max(0, originalIndex));
    }
    if (rowIndex === -1) return;
    // push original entry to redo (not inverted)
    this.state.redoStack.push(entry);
    // apply old value
    this.state.historyApplying = true;
    try {
      this.dataController.updateCell(rowIndex, field, oldValue);
      this.#emit('cell-edited', { rowIndex, field, value: oldValue });
    } finally {
      this.state.historyApplying = false;
    }
    this.repaint();
    // Refocus la cellule concernée pour clarté
    requestAnimationFrame(() => {
      const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${rowIndex + 1}"]`);
      const cellNode = rowNode?.querySelector?.(`.grid-cell[data-field="${field}"]`);
      if (cellNode?.focus) cellNode.focus();
      if (cellNode) this.#scrollCellIntoView(cellNode);
    });
  }

  /**
   * Public API: redo managed edit
   */
  redo() {
    const editCfg = this.configManager.get().edit || {};
    if (editCfg.mode === 'controlled') return;
    // Timeline-first
    const hist = this.state.history || [];
    const ptr = this.state.historyPtr ?? 0;
    if (ptr < hist.length && hist.length) {
      const entry = hist[ptr];
      if (!entry) return;
      this.state.historyApplying = true;
      try {
        if (entry.type === 'batch' && Array.isArray(entry.items)) {
          const curRows = this.dataController.getRows?.() || [];
          for (const it of entry.items) {
            let rowIndex = -1;
            for (let i = 0; i < curRows.length; i += 1) {
              if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
            }
            if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
              rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
            }
            if (rowIndex === -1) continue;
            this.dataController.updateCell(rowIndex, it.field, it.newValue);
            this.#emit('cell-edited', { rowIndex, field: it.field, value: it.newValue });
          }
        } else if (entry.type === 'cell') {
          const rows = this.dataController.getRows() || [];
          let rowIndex = -1;
          for (let i = 0; i < rows.length; i += 1) {
            if (this.selectionController.getKey(rows[i]) === entry.key) { rowIndex = i; break; }
          }
          if (rowIndex === -1 && Number.isFinite(entry.originalIndex)) {
            rowIndex = Math.min(rows.length - 1, Math.max(0, entry.originalIndex));
          }
          if (rowIndex !== -1) {
            this.dataController.updateCell(rowIndex, entry.field, entry.newValue);
            this.#emit('cell-edited', { rowIndex, field: entry.field, value: entry.newValue });
          }
        }
      } finally {
        this.state.historyApplying = false;
      }
      this.state.historyPtr = ptr + 1;
      this.repaint();
      return;
    }
    // Fallback legacy stacks
    if (!this.canRedo()) return;
    const entry = this.state.redoStack.pop();
    if (!entry) return;
    // Batch redo
    if (entry.type === 'batch' && Array.isArray(entry.items)) {
      const inverse = { type: 'batch', items: entry.items.map(it => ({ ...it, oldValue: it.newValue, newValue: it.oldValue })) };
      this.state.undoStack.push(inverse);
      this.state.historyApplying = true;
      try {
        const curRows = this.dataController.getRows?.() || [];
        for (const it of entry.items) {
          let rowIndex = -1;
          for (let i = 0; i < curRows.length; i += 1) {
            if (this.selectionController.getKey(curRows[i]) === it.key) { rowIndex = i; break; }
          }
          if (rowIndex === -1 && Number.isFinite(it.originalIndex)) {
            rowIndex = Math.min(curRows.length - 1, Math.max(0, it.originalIndex));
          }
          if (rowIndex === -1) continue;
          this.dataController.updateCell(rowIndex, it.field, it.newValue);
          this.#emit('cell-edited', { rowIndex, field: it.field, value: it.newValue });
        }
      } finally {
        this.state.historyApplying = false;
      }
      this.repaint();
      return;
    }
    const { key, field, oldValue, newValue, originalIndex } = entry;
    const rows = this.dataController.getRows() || [];
    let rowIndex = -1;
    for (let i = 0; i < rows.length; i += 1) {
      if (this.selectionController.getKey(rows[i]) === key) { rowIndex = i; break; }
    }
    if (rowIndex === -1 && Number.isFinite(originalIndex)) {
      rowIndex = Math.min(rows.length - 1, Math.max(0, originalIndex));
    }
    if (rowIndex === -1) return;
    // push original entry back to undo (not inverted)
    this.state.undoStack.push(entry);
    this.state.historyApplying = true;
    try {
      this.dataController.updateCell(rowIndex, field, newValue);
      this.#emit('cell-edited', { rowIndex, field, value: newValue });
    } finally {
      this.state.historyApplying = false;
    }
    this.repaint();
    requestAnimationFrame(() => {
      const rowNode = this.$?.virtual?.querySelector?.(`.grid-row[aria-rowindex="${rowIndex + 1}"]`);
      const cellNode = rowNode?.querySelector?.(`.grid-cell[data-field="${field}"]`);
      if (cellNode?.focus) cellNode.focus();
      if (cellNode) this.#scrollCellIntoView(cellNode);
    });
  }
}

