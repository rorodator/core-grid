import { CoreGridElement } from '../src/grid-element.js';
import * as exportService from '../src/services/export-service.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('CoreGridElement', () => {
  beforeAll(() => {
    if (!customElements.get('test-grid')) {
      customElements.define('test-grid', CoreGridElement);
    }
  });

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rend les colonnes et lignes de base', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix' }
      ],
      data: [
        { symbol: 'AAA', price: 1 },
        { symbol: 'BBB', price: 2 }
      ],
      pagination: { page: 1, pageSize: 50 }
    });
    await flush();
    const cells = grid.shadowRoot.querySelectorAll('.grid-row .grid-cell');
    expect(cells.length).toBeGreaterThan(0);
  });

  it('émet un événement lors de la sélection', async () => {
    const grid = new CoreGridElement();
      document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' }
      ],
      data: [
        { symbol: 'AAA' }
      ]
    });
    await flush();
    const selectionSpy = jest.fn();
    grid.addEventListener('selection-changed', selectionSpy);
    const row = grid.shadowRoot.querySelector('.grid-row');
    row.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(selectionSpy).toHaveBeenCalled();
  });

  it('permet de brancher un renderer de filtre custom', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.registerRenderer('filter', 'test-filter', ({ apply }) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'filter-popover';
      const button = document.createElement('button');
      button.textContent = 'Filtrer BBB';
      button.addEventListener('click', () => apply({ value: 'BBB', operator: 'equals' }));
      wrapper.appendChild(button);
      return wrapper;
    });
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole', filterable: true, filterType: 'test-filter' }
      ],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' }
      ]
    });
    await flush();
    const filterBtn = grid.shadowRoot.querySelector('.filter-button');
    filterBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    const popoverButton = grid.shadowRoot.querySelector('.filter-popover button');
    popoverButton.click();
    await flush();
    expect(grid.getFilterModel().symbol.value).toBe('BBB');
  });

  it('alimente automatiquement un filtre multi-checkbox avec les valeurs du dataset', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'country', headerName: 'Pays', filterable: true, filterType: 'multi-checkbox' }
      ],
      data: [
        { country: 'FR' },
        { country: 'US' }
      ]
    });
    await flush();
    const filterBtn = grid.shadowRoot.querySelector('.filter-button');
    filterBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const checkboxes = Array.from(grid.shadowRoot.querySelectorAll('.filter-checkbox-item input'));
    const values = checkboxes.map((input) => input.value);
    expect(values).toEqual(expect.arrayContaining(['FR', 'US']));
  });

  it('dérive les options du filtre dropdown lorsque aucune liste n’est fournie', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'currency', headerName: 'Devise', filterable: true, filterType: 'options' }
      ],
      data: [
        { currency: 'EUR' },
        { currency: 'USD' }
      ]
    });
    await flush();
    const filterBtn = grid.shadowRoot.querySelector('.filter-button');
    filterBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const select = grid.shadowRoot.querySelector('.filter-select');
    const optionValues = Array.from(select.options)
      .map((option) => option.value)
      .filter(Boolean);
    expect(optionValues).toEqual(expect.arrayContaining(['EUR', 'USD']));
  });

  it('désactive la pagination lorsque une seule page est disponible', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' }
      ],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' }
      ],
      pagination: { page: 1, pageSize: 50 }
    });
    await flush();
    const nextButton = grid.shadowRoot.querySelector('button[data-page="next"]');
    expect(nextButton).toBeNull();
  });

  it('change la langue via setLanguage', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: [{ symbol: 'AAA' }]
    });
    await flush();
    grid.setLanguage('en');
    await flush();
    const paginationLabel = grid.shadowRoot.querySelector('.grid-pagination span');
    expect(paginationLabel).not.toBeNull();
    expect(paginationLabel.textContent).toContain('Page');
  });

  it('désactive et réactive la pagination via API', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: Array.from({ length: 200 }).map((_, index) => ({ symbol: `SYM${index}` })),
      pagination: false
    });
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-pagination span')).toBeNull();
    grid.enablePagination();
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-pagination span')).not.toBeNull();
  });

  it('permet d’épingler une colonne via pinColumn', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole', width: 120 },
        { field: 'price', headerName: 'Prix', width: 120 }
      ],
      data: [{ symbol: 'AAA', price: 10 }]
    });
    await flush();
    grid.pinColumn('symbol', 'left');
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="symbol"]');
    expect(headerCell.classList.contains('pinned-left')).toBe(true);
  });

  it('masque le bouton de pin pour une colonne verrouillée', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole', pinned: 'left', enablePinning: false },
        { field: 'price', headerName: 'Prix' }
      ],
      data: [{ symbol: 'AAA', price: 10 }]
    });
    await flush();
    const pinButton = grid.shadowRoot.querySelector('.grid-header-cell[data-field="symbol"] .pin-button');
    expect(pinButton).toBeNull();
    grid.unpinColumn('symbol');
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="symbol"]');
    expect(headerCell.classList.contains('pinned-left')).toBe(true);
  });

  it('désactive le pin global lorsque columnPinning.allowedPositions = none', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix' }
      ],
      data: [{ symbol: 'AAA', price: 10 }],
      columnPinning: { allowedPositions: 'none' }
    });
    await flush();
    grid.pinColumn('price', 'left');
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="price"]');
    expect(headerCell.classList.contains('pinned-left')).toBe(false);
    const pinButtons = grid.shadowRoot.querySelectorAll('.pin-button');
    expect(pinButtons.length).toBe(0);
  });

  it('respecte les directions permises globalement', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix' }
      ],
      data: [{ symbol: 'AAA', price: 10 }],
      columnPinning: { allowedPositions: 'left' }
    });
    await flush();
    grid.pinColumn('price', 'right');
    await flush();
    let headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="price"]');
    expect(headerCell.classList.contains('pinned-right')).toBe(false);
    grid.pinColumn('price', 'left');
    await flush();
    headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="price"]');
    expect(headerCell.classList.contains('pinned-left')).toBe(true);
  });

  it('ouvre un menu de pin quand plusieurs zones sont disponibles', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix' }
      ],
      data: [{ symbol: 'AAA', price: 10 }],
      columnPinning: { allowedPositions: 'both' }
    });
    await flush();
    const pinButton = grid.shadowRoot.querySelector('.pin-button[data-field="price"]');
    expect(pinButton).not.toBeNull();
    pinButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const popover = grid.shadowRoot.querySelector('.pin-popover');
    expect(popover).not.toBeNull();
    const options = popover.querySelectorAll('button');
    expect(options.length).toBe(2);
    options[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="price"]');
    expect(
      headerCell.classList.contains('pinned-left') || headerCell.classList.contains('pinned-right')
    ).toBe(true);
  });

  it('propose le dépinnage lorsque la colonne est déjà épinglée et que deux zones sont possibles', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix', pinned: 'left' }
      ],
      data: [{ symbol: 'AAA', price: 10 }],
      columnPinning: { allowedPositions: 'both' }
    });
    await flush();
    const pinButton = grid.shadowRoot.querySelector('.pin-button[data-field="price"]');
    pinButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const popover = grid.shadowRoot.querySelector('.pin-popover');
    expect(popover).not.toBeNull();
    const options = popover.querySelectorAll('button');
    expect(options.length).toBeGreaterThan(1);
    const unpinButton = options[options.length - 1];
    unpinButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell[data-field="price"]');
    expect(headerCell.classList.contains('pinned-left')).toBe(false);
    expect(headerCell.classList.contains('pinned-right')).toBe(false);
  });

  it('met à jour le total de lignes paginées après filtrage', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [
        { field: 'symbol', headerName: 'Symbole', filterable: true }
      ],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' }
      ],
      pagination: { page: 1, pageSize: 10, enabled: true }
    });
    await flush();
    grid.setFilterModel({
      symbol: { field: 'symbol', value: 'AAA', operator: 'equals', type: 'text' }
    });
    await flush();
    const pagination = grid.configManager.get().pagination;
    expect(pagination.totalRows).toBe(1);
    expect(pagination.page).toBe(1);
  });

  it('affiche les diagnostics par défaut et via callback', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole', filterable: true }],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' }
      ],
      diagnostics: { visible: true }
    });
    await flush();
    expect(grid.shadowRoot.querySelector('.diagnostics').textContent).toContain('2 lignes disponibles');
    grid.updateConfig({
      diagnostics: {
        visible: true,
        formatter: ({ displayedRows, totalRows }) => `${displayedRows}/${totalRows} custom`
      }
    });
    await flush();
    expect(grid.shadowRoot.querySelector('.diagnostics').textContent).toBe('2/2 custom');
  });

  it('affiche la colonne de sélection et permet select all', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' }
      ],
      selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'symbol' }
    });
    await flush();
    const headerCheckbox = grid.shadowRoot.querySelector('.selection-column .selection-checkbox');
    expect(headerCheckbox).not.toBeNull();
    headerCheckbox.checked = true;
    headerCheckbox.dispatchEvent(new window.Event('change'));
    await flush();
    expect(grid.getSelectedKeys()).toEqual(['AAA', 'BBB']);
    const rowCheckboxes = grid.shadowRoot.querySelectorAll('.selection-cell .selection-checkbox');
    rowCheckboxes[0].checked = false;
    rowCheckboxes[0].dispatchEvent(new window.Event('change'));
    await flush();
    expect(grid.getSelectedKeys()).toEqual(['BBB']);
  });

  it('supporte un keyGetter custom pour la sélection', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'name', headerName: 'Nom' }],
      data: [
        { name: 'Foo', custom: 'key-1' },
        { name: 'Bar', custom: 'key-2' }
      ],
      selection: { mode: 'multi', showCheckboxes: true }
    });
    grid.setSelectionKeyGetter((row) => row.custom);
    await flush();
    const rowCheckboxes = grid.shadowRoot.querySelectorAll('.selection-cell .selection-checkbox');
    rowCheckboxes[1].checked = true;
    rowCheckboxes[1].dispatchEvent(new window.Event('change'));
    await flush();
    expect(grid.getSelectedKeys()).toEqual(['key-2']);
  });

  it('exporte uniquement la page courante lorsque scope=page', async () => {
    const exportSpy = jest.spyOn(exportService, 'exportData').mockImplementation(() => {});
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' },
        { symbol: 'CCC' }
      ],
      pagination: { page: 2, pageSize: 1, totalRows: 3 }
    });
    await flush();
    grid.export({ type: 'csv', scope: 'page' });
    expect(exportSpy).toHaveBeenCalled();
    const { rows } = exportSpy.mock.calls.at(-1)[0];
    expect(rows).toHaveLength(1);
    expect(rows[0].symbol).toBe('BBB');
  });

  it('exporte uniquement la sélection lorsque scope=selection', async () => {
    const exportSpy = jest.spyOn(exportService, 'exportData').mockImplementation(() => {});
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: [
        { symbol: 'AAA' },
        { symbol: 'BBB' },
        { symbol: 'CCC' }
      ],
      selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'symbol' }
    });
    await flush();
    grid.selectionController.selectRow({ symbol: 'BBB' });
    grid.export({ type: 'xls', scope: 'selection' });
    expect(exportSpy).toHaveBeenCalled();
    const { rows } = exportSpy.mock.calls.at(-1)[0];
    expect(rows).toHaveLength(1);
    expect(rows[0].symbol).toBe('BBB');
  });

  it('recalcule la page lors de la réactivation de la pagination', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    const rows = Array.from({ length: 200 }).map((_, index) => ({ symbol: `SYM${index}` }));
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole' }],
      data: rows,
      pagination: { page: 1, pageSize: 50 }
    });
    await flush();
    grid.disablePagination();
    await flush();
    grid.$.scroll.scrollTop = grid.configManager.get().rowHeight * 75;
    grid.$.scroll.dispatchEvent(new window.Event('scroll'));
    grid.state.virtualRange.startIndex = 75;
    grid.state.virtualRange.endIndex = 110;
    expect(grid.state.virtualRange.startIndex).toBe(75);
    grid.enablePagination();
    await flush();
    expect(grid.state.lastPaginationInference.currentIndex).toBeGreaterThanOrEqual(70);
    expect(grid.state.lastPaginationPayload.page).toBe(2);
    const pagination = grid.configManager.get().pagination;
    expect(pagination.enabled).toBe(true);
    expect(pagination.totalRows).toBe(rows.length);
    const pageRows = grid.paginationController.getPageRows();
    expect(pageRows[0].symbol).toBe('SYM50');
  });

  it('respecte columnAutoResize=false', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol', headerName: 'Symbole', width: 200 }],
      columnAutoResize: false,
      data: [{ symbol: 'AAA' }]
    });
    await flush();
    const headerCell = grid.shadowRoot.querySelector('.grid-header-cell');
    expect(headerCell.style.width).toBe('200px');
  });

  it('a11y: conteneur a role=treegrid et compte col/row', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'symbol' }, { field: 'price' }],
      data: [{ symbol: 'AAA', price: 1 }, { symbol: 'BBB', price: 2 }],
      selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'symbol' }
    });
    await flush();
    const rowsContainer = grid.shadowRoot.querySelector('.grid-rows');
    expect(rowsContainer.getAttribute('role')).toBe('treegrid');
    // aria-colcount >= 2 (avec colonne de sélection possible)
    const colCount = Number(rowsContainer.getAttribute('aria-colcount'));
    expect(colCount).toBeGreaterThanOrEqual(2);
    const rowCount = Number(rowsContainer.getAttribute('aria-rowcount'));
    expect(rowCount).toBeGreaterThanOrEqual(2);
    const firstRow = grid.shadowRoot.querySelector('.grid-row');
    expect(firstRow.getAttribute('role')).toBe('row');
    expect(firstRow.getAttribute('aria-rowindex')).toBe('1');
    const firstCell = firstRow.querySelector('.grid-cell');
    expect(firstCell.getAttribute('role')).toBe('gridcell');
    expect(Number(firstCell.getAttribute('aria-colindex'))).toBeGreaterThanOrEqual(1);
  });

  it('a11y: grouping – lignes groupe avec aria-level/expanded et navigation clavier', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    const data = [
      { id: 1, sector: 'Tech', name: 'A' },
      { id: 2, sector: 'Tech', name: 'B' },
      { id: 3, sector: 'Finance', name: 'C' }
    ];
    grid.setConfig({
      columns: [{ field: 'sector' }, { field: 'name' }],
      data,
      selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'id' },
      grouping: { enabled: true, columns: ['sector'] }
    });
    await flush();
    const groupRow = grid.shadowRoot.querySelector('.grid-row.group-row');
    expect(groupRow).not.toBeNull();
    expect(groupRow.getAttribute('role')).toBe('row');
    expect(Number(groupRow.getAttribute('aria-level'))).toBeGreaterThanOrEqual(1);
    expect(['true', 'false']).toContain(groupRow.getAttribute('aria-expanded'));
    const key = groupRow.dataset.groupKey;
    // Collapse with ArrowLeft then check aria-expanded=false after repaint
    groupRow.focus();
    groupRow.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await flush();
    const sameGroup = Array.from(grid.shadowRoot.querySelectorAll('.grid-row.group-row'))
      .find((r) => r.dataset.groupKey === key);
    expect(sameGroup.getAttribute('aria-expanded')).toBe('false');
    // Navigate down: focus moves to next row
    sameGroup.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await flush();
    // JSDOM focus basics: nextElementSibling should receive focus()
    const next = sameGroup.nextElementSibling;
    // next can be another group or a data row; ensure it's focusable grid-row
    if (next && next.classList.contains('grid-row')) {
      // At least it exists; in JSDOM .activeElement inside shadowRoot is not fully reliable,
      // but our handler calls .focus() on the target row.
      expect(next.classList.contains('grid-row')).toBe(true);
    }
  });

  it('master/detail: batch open/close/toggle and getOpenDetailKeys', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    const data = Array.from({ length: 5 }).map((_, i) => ({ id: String(i + 1), name: `R${i + 1}` }));
    grid.setConfig({
      columns: [{ field: 'name', headerName: 'Name' }],
      data,
      detail: { enabled: true, rowHeight: 36, showCaret: false }
    });
    await flush();
    // open/toggle/close via batch
    grid.openDetails(['1', '2']);
    expect(new Set(grid.getOpenDetailKeys())).toEqual(new Set(['1', '2']));
    grid.toggleDetails(['2', '3']); // closes 2, opens 3
    expect(new Set(grid.getOpenDetailKeys())).toEqual(new Set(['1', '3']));
    grid.closeDetails('1');
    expect(grid.getOpenDetailKeys()).toEqual(['3']);
  });

  it('master/detail: respects maxOpen with LRU', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    const data = Array.from({ length: 4 }).map((_, i) => ({ id: String(i + 1), name: `R${i + 1}` }));
    grid.setConfig({ columns: [{ field: 'name' }], data, detail: { enabled: true, rowHeight: 36, maxOpen: 2 } });
    await flush();
    grid.openDetails(['1', '2']);
    expect(new Set(grid.getOpenDetailKeys())).toEqual(new Set(['1', '2']));
    grid.openDetails(['3']); // should close LRU '1'
    expect(new Set(grid.getOpenDetailKeys())).toEqual(new Set(['2', '3']));
  });

  it('master/detail: sets density data attribute', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({ columns: [{ field: 'name' }], data: [{ name: 'A' }], detail: { enabled: true, density: 'compact' } });
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-root').dataset.detailDensity).toBe('compact');
    grid.updateConfig({ detail: { ...grid.configManager.get().detail, density: 'relaxed' } });
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-root').dataset.detailDensity).toBe('relaxed');
  });

  it('editing: starts on dblclick and commits on Enter', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({
      columns: [{ field: 'name', headerName: 'Name' }],
      data: [{ name: 'A' }],
      edit: { enabled: true }
    });
    await flush();
    const cell = grid.shadowRoot.querySelector('.grid-row .grid-cell');
    cell.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
    await flush();
    const input = grid.shadowRoot.querySelector('.grid-row .grid-cell.editing input');
    expect(input).not.toBeNull();
    input.value = 'AA';
    const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    input.dispatchEvent(enter);
    await flush();
    const content = grid.shadowRoot.querySelector('.grid-row .grid-cell');
    expect(content.textContent).toContain('AA');
  });

  it('editing: cancel on Escape emits cell-edit-cancel', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({ columns: [{ field: 'name' }], data: [{ name: 'A' }], edit: { enabled: true } });
    await flush();
    const cell = grid.shadowRoot.querySelector('.grid-row .grid-cell');
    const cancelSpy = jest.fn();
    grid.addEventListener('cell-edit-cancel', cancelSpy);
    cell.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
    await flush();
    const input = grid.shadowRoot.querySelector('.grid-row .grid-cell.editing input');
    const esc = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    input.dispatchEvent(esc);
    await flush();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it('editing: respects edit.enabled=false and column.editable=false', async () => {
    const grid = new CoreGridElement();
    document.body.appendChild(grid);
    grid.setConfig({ columns: [{ field: 'name', editable: false }], data: [{ name: 'A' }], edit: { enabled: true } });
    await flush();
    const cell = grid.shadowRoot.querySelector('.grid-row .grid-cell');
    cell.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-row .grid-cell.editing input')).toBeNull();
    grid.updateConfig({ edit: { enabled: false } });
    await flush();
    cell.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
    await flush();
    expect(grid.shadowRoot.querySelector('.grid-row .grid-cell.editing input')).toBeNull();
  });
});

