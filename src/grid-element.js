import { ConfigManager } from './core/config-manager.js';
import { GridLogger } from './core/logger.js';
import { DataController } from './controllers/data-controller.js';
import { PaginationController } from './controllers/pagination-controller.js';
import { SelectionController } from './controllers/selection-controller.js';
import { computeVirtualRange, getOffsetStyle } from './services/virtual-scroll.js';
import { exportData } from './services/export-service.js';
import { FilterRendererRegistry, FilterOperatorRegistry, registerDefaultFilterRenderers } from './services/filter-registry.js';
import { baseStyles } from './styles/base.js';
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
      <div class="grid-empty" hidden>Aucune donnée</div>
    </div>
    <div class="grid-popovers"></div>
    <div class="grid-pagination"></div>
    <div class="diagnostics" hidden></div>
  </div>
`;

export class CoreGridElement extends HTMLElement {
  static get observedAttributes() {
    return ['data', 'columns'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(template.content.cloneNode(true));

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

    this.state = {
      virtualRange: { startIndex: 0, endIndex: 0 },
      editing: null,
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
      verticalScrollbarWidth: 0
    };
    this.columnDragLocked = false;
    this.handleWindowResize = () => {
      this.#applyPinnedOffsets();
      this.#paintRows();
      this.#syncVerticalScrollbarGap();
    };

    this.#cacheElements();
    this.#bindToolbar();
    this.#bindScroll();
    this.#bindOutsideClick();
    this.#applyTheme(this.configManager.get().theme);
    this.addEventListener('selection-changed', () => {
      if (this.#shouldRenderSelectionColumn()) {
        this.#renderHeader();
      }
      this.#paintRows();
    });
  }

  connectedCallback() {
    this.#render();
    this.#emit('grid-ready', { version: '1.0.0' });
    window.addEventListener('resize', this.handleWindowResize);
    this.#syncVerticalScrollbarGap();
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.handleWindowResize);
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

  setConfig(config = {}) {
    this.#resetPinState();
    this.configManager.replace(config);
    this.#applyTheme(this.configManager.get().theme);
    if (Array.isArray(config.data)) {
      this.dataController.setRows(config.data, { controlled: config.dataMode === 'controlled' });
    }
    this.#render();
  }

  updateConfig(partial = {}) {
    this.configManager.update(partial);
    if (partial.theme) {
      this.#applyTheme(partial.theme);
    }
    this.#render();
  }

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

  setLabels(labels = {}) {
    this.configManager.updateLabels(labels);
    this.#render();
  }

  setLanguage(locale) {
    this.configManager.setLocale(locale);
    this.#render();
  }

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

  unpinColumn(field) {
    const column = this.configManager.getColumns().find((col) => col.field === field);
    if (!column) return;
    if (!this.#isColumnPinningAllowed(column)) return;
    if (!column.pinned) return;
    this.#emit('column-pin-change', { field, pinned: null });
    this.#updateSingleColumn(field, { pinned: undefined });
  }

  setTheme(tokens = {}) {
    this.configManager.updateTheme(tokens);
    this.#applyTheme(tokens);
    this.#render();
  }

  enableDebug(enable = true) {
    this.updateConfig({ debug: enable });
  }


  selectAllRows() {
    const rows = this.dataController.getRows();
    this.selectionController.selectAll(rows);
  }

  clearSelection() {
    this.selectionController.clear();
  }

  getSelectedKeys() {
    return this.selectionController.getSelectedKeys();
  }

  setSelectionKeyGetter(getter) {
    const selection = this.configManager.get().selection || {};
    this.updateConfig({
      selection: {
        ...selection,
        keyGetter: typeof getter === 'function' ? getter : null
      }
    });
  }

  showToolbar() {
    const toolbar = this.configManager.get().toolbar || {};
    this.updateConfig({ toolbar: { ...toolbar, visible: true } });
  }

  hideToolbar() {
    const toolbar = this.configManager.get().toolbar || {};
    this.updateConfig({ toolbar: { ...toolbar, visible: false } });
  }

  export(options = {}) {
    const rows = this.#resolveExportRows(options.scope);
    const columns = this.configManager.getColumns();
    exportData({ rows, columns, ...options });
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
    });
  }

  #handleExportRequest(type, anchor) {
    const options = this.#getExportMenuOptions();
    if (options.length <= 1) {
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
      this.#updateVirtualRange();
      this.#paintRows();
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
        if (
          path.includes(this.state.activeExportMenu.element) ||
          path.some((node) => node instanceof HTMLElement && node.dataset?.action?.startsWith('export-'))
        ) {
          return;
        }
        this.#closeExportMenu();
      }
    };
    this.shadowRoot.addEventListener('mousedown', this.outsideClickHandler);
  }

  #resetPinState() {
    this.#closePinPopover(true);
    this.state.pinBoundaries = { right: null };
  }

  #applyTheme(theme = {}) {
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
    this.#renderToolbar();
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
    if (!toolbarVisible) {
      rowsInfo.textContent = '';
      this.#closeExportMenu();
      return;
    }
    rowsInfo.textContent = '';
  }

  #renderHeader() {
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
    if (selectionEnabled) {
      const selectionHeaderCell = this.#renderSelectionHeaderCell();
      this.$.headerLeft.appendChild(selectionHeaderCell);
    }
    const currentSort = this.dataController.sortModel || [];
    ordered.forEach((column, index) => {
      const cell = document.createElement('div');
      cell.className = 'grid-header-cell';
      cell.draggable = true;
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
      this.#bindColumnDrag(cell);
      this.#bindResizeHandle(cell, column);
      if (column.pinned === 'left') {
        this.$.headerLeft.appendChild(cell);
      } else if (column.pinned === 'right') {
        this.$.headerRight.appendChild(cell);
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
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'selection-checkbox';
    const rows = this.dataController.getRows();
    const totalSelectable = rows.length;
    const selectedCount = this.selectionController.getSelection().length;
    checkbox.checked = totalSelectable > 0 && selectedCount === totalSelectable;
    checkbox.indeterminate = selectedCount > 0 && selectedCount < totalSelectable;
    checkbox.addEventListener('click', (event) => event.stopPropagation());
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        this.selectionController.selectAll(rows);
      } else {
        this.selectionController.clear();
      }
    });
    cell.appendChild(checkbox);
    const width = this.#getSelectionColumnWidth();
    cell.style.flex = '0 0 auto';
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
    cell.style.flexBasis = `${width}px`;
    return cell;
  }

  #renderPagination() {
    const config = this.configManager.get();
    const { labels } = config;
    const stats = this.paginationController.getStats();
    if (stats.enabled === false) {
      this.$.pagination.style.display = 'none';
      this.$.pagination.innerHTML = '';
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
  }

  #renderDiagnostics() {
    const diagnostics = this.$.diagnostics;
    const config = this.configManager.get();
    const diagnosticsConfig = config.diagnostics || {};
    if (!diagnosticsConfig.visible) {
      diagnostics.hidden = true;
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
  }

  #updateVirtualRange() {
    const rows = this.#getDisplayRows();
    const viewport = this.$?.scroll || this.$?.body;
    if (!viewport) return;
    const viewportRect = viewport.getBoundingClientRect();
    const rowHeight = this.configManager.get().rowHeight;
    const totalRows = rows.length;
    const range = computeVirtualRange({
      scrollTop: viewport.scrollTop,
      rowHeight,
      viewportHeight: viewportRect.height,
      totalRows,
      buffer: this.configManager.get().bufferSize
    });
    this.state.virtualRange = range;
    this.$.rows.style.height = `${totalRows * rowHeight}px`;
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
    rightCells.forEach((cell) => {
      const width = cell.getBoundingClientRect().width;
      if (cell.dataset.field) {
        this.state.pinnedOffsets.right[cell.dataset.field] = rightOffset;
      }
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
  }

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
    const defaultWidth = this.configManager.get().defaultColumnWidth || 160;
    let totalWidth = 0;
    columns.forEach((column) => {
      if (column.width) {
        widths[column.field] = column.width;
        totalWidth += column.width;
        return;
      }
      const baseWidth = column.minWidth || defaultWidth;
      widths[column.field] = baseWidth;
      totalWidth += baseWidth;
      if (!column.pinned) {
        flexibleFields.push(column.field);
      }
    });
    if (this.#shouldRenderSelectionColumn()) {
      const selectionWidth = this.#getSelectionColumnWidth();
      widths[SELECTION_FIELD] = selectionWidth;
      totalWidth += selectionWidth;
    }
    const availableWidth = this.$?.scroll?.clientWidth || this.$?.root?.clientWidth || totalWidth;
    if (flexibleFields.length && availableWidth > totalWidth) {
      const extra = (availableWidth - totalWidth) / flexibleFields.length;
      flexibleFields.forEach((field) => {
        widths[field] += extra;
      });
      totalWidth = availableWidth;
    }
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
  }

  #setFlexibleWidth(element) {
      element.style.flex = '1';
      element.style.width = '';
      element.style.minWidth = '';
      element.style.maxWidth = '';
      element.style.flexBasis = '';
  }

  #paintRows() {
    const { startIndex, endIndex } = this.state.virtualRange;
    const displayRows = this.#getDisplayRows();
    const rows = displayRows.slice(startIndex, endIndex);
    const fragment = document.createDocumentFragment();
    rows.forEach((row, rowOffset) => {
      const rowIndex = startIndex + rowOffset;
      fragment.appendChild(this.#renderRow(row, rowIndex));
    });
    this.$.virtual.style.cssText = getOffsetStyle(startIndex, this.configManager.get().rowHeight);
    this.$.virtual.innerHTML = '';
    this.$.virtual.appendChild(fragment);
    this.$.empty.hidden = displayRows.length > 0;
  }

  #renderRow(row, rowIndex) {
    const rowEl = document.createElement('div');
    rowEl.className = 'grid-row';
    rowEl.style.height = `${this.configManager.get().rowHeight}px`;
    if (this.selectionController.isSelected(row)) {
      rowEl.classList.add('selected');
    }
    rowEl.addEventListener('click', (event) => {
      this.selectionController.selectRow(row, { additive: event.metaKey || event.ctrlKey });
    });
    const selectionEnabled = this.#shouldRenderSelectionColumn();
    if (selectionEnabled) {
      rowEl.appendChild(this.#renderSelectionCell(row));
    }
    const columns = this.#getOrderedColumns();
    const rightBoundary = this.state.pinBoundaries?.right;
    columns.forEach((column) => {
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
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
      this.#applyColumnSizing(cell, column);
      const value = row[column.field];
      const editing = this.state.editing && this.state.editing.rowIndex === rowIndex && this.state.editing.field === column.field;
      if (editing) {
        cell.classList.add('editing');
        const input = document.createElement('input');
        input.value = value ?? '';
        input.addEventListener('blur', () => this.#commitEdit(rowIndex, column.field, input.value));
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            this.#commitEdit(rowIndex, column.field, input.value);
          }
          if (event.key === 'Escape') {
            this.state.editing = null;
            this.#paintRows();
          }
        });
        cell.appendChild(input);
        setTimeout(() => input.focus(), 0);
      } else {
        const content = this.#renderCellContent({ row, column, value, rowIndex });
        if (content instanceof Node) {
          cell.appendChild(content);
        } else {
          cell.textContent = content ?? '';
        }
        cell.addEventListener('dblclick', () => {
          this.state.editing = { rowIndex, field: column.field };
          this.#paintRows();
        });
      }
      rowEl.appendChild(cell);
    });
    return rowEl;
  }

  #renderSelectionCell(row) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell selection-cell pinned-left';
    cell.dataset.field = SELECTION_FIELD;
    cell.dataset.pinned = 'left';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'selection-checkbox';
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
    if (this.configManager.get().dataMode === 'controlled') {
      this.#emit('cell-edit-request', { rowIndex, field, value });
      return;
    }
    this.dataController.updateCell(rowIndex, field, value);
    this.#emit('cell-edited', { rowIndex, field, value });
    this.#paintRows();
  }

  #handleSort(column) {
    const current = this.dataController.sortModel?.find((item) => item.field === column.field);
    let nextDirection = 'asc';
    if (current?.direction === 'asc') nextDirection = 'desc';
    else if (current?.direction === 'desc') nextDirection = null;
    if (this.configManager.get().sortMode === 'controlled') {
      this.#emit('sort-request', { field: column.field, direction: nextDirection });
      return;
    }
    const nextSortModel = (this.dataController.sortModel || []).filter((item) => item.field !== column.field);
    if (nextDirection) {
      nextSortModel.push({ field: column.field, direction: nextDirection });
    }
    this.dataController.setSortModel(nextSortModel);
    this.#render();
  }

  #getOrderedColumns() {
    const columns = this.configManager.getColumns();
    const order = this.state.columnOrder;
    if (!order.length) {
      return columns;
    }
    const map = new Map(columns.map((column) => [column.field, column]));
    return order.map((field) => map.get(field)).filter(Boolean);
  }

  #getColumnsByPin() {
    const columns = this.configManager.getColumns();
    const left = [];
    const right = [];
    const center = [];
    columns.forEach((column) => {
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

  #getDisplayRows() {
    if (this.configManager.get().pagination?.enabled === false) {
      return this.dataController.getRows();
    }
    return this.paginationController.mode === 'managed'
      ? this.paginationController.getPageRows()
      : this.dataController.getRows();
  }

  #handleResizeMove(event) {
    if (!this.resizing) return;
    const delta = event.clientX - this.resizing.startX;
    const width = Math.max(60, this.resizing.startWidth + delta);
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
      event.stopPropagation();
      this.columnDragLocked = true;
      this.resizing = { column, startX: event.clientX, startWidth: column.width || cell.offsetWidth };
      this.boundResizeMove = this.boundResizeMove || this.#handleResizeMove.bind(this);
      this.boundResizeEnd = this.boundResizeEnd || this.#handleResizeEnd.bind(this);
      window.addEventListener('mousemove', this.boundResizeMove);
      window.addEventListener('mouseup', this.boundResizeEnd);
    });
  }

  #bindColumnDrag(cell) {
    cell.addEventListener('dragstart', (event) => {
      if (this.resizing || this.columnDragLocked) {
        event.preventDefault();
        return;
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
}

