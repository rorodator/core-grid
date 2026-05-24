const grid = document.getElementById('demo-grid');
const configEditor = document.getElementById('config-editor');
const applyBtn = document.getElementById('apply-config');
const toggleBtn = document.getElementById('toggle-mode');
const savePresetBtn = document.getElementById('save-preset');
const loadPresetBtn = document.getElementById('load-preset');
const clearFiltersBtn = document.getElementById('clear-filters');
const localeSelect = document.getElementById('locale-select');
const themeSelect = document.getElementById('theme-select');
const modeActions = document.getElementById('mode-actions');
const pinningActions = document.getElementById('pinning-actions');
const pinningSelect = document.getElementById('pinning-select');
const diagnosticsActions = document.getElementById('diagnostics-actions');
const selectionActions = document.getElementById('selection-actions');
const selectionOutput = document.getElementById('selection-output');
const diagnosticsOutput = document.getElementById('diagnostics-output');
toggleBtn.textContent = 'Mode Server : OFF';

const generateRows = (size = 500) => {
  const sectors = ['Tech', 'Finance', 'Énergie', 'Santé'];
  const countries = ['France', 'USA', 'Allemagne', 'Espagne', 'Japon'];
  const currencies = ['EUR', 'USD', 'JPY', 'GBP'];
  const ratings = ['AAA', 'AA', 'A', 'BBB', 'BB'];
  const listingStart = new Date('2015-01-01').getTime();
  const listingRange = new Date('2024-01-01').getTime() - listingStart;
  return Array.from({ length: size }).map((_, index) => {
    const price = Number((Math.random() * 200).toFixed(2));
    const change = Number(((Math.random() - 0.5) * 4).toFixed(2));
    return {
      id: index + 1,
      symbol: `SYM${String(index + 1).padStart(3, '0')}`,
      name: `Entreprise ${index + 1}`,
      sector: sectors[index % sectors.length],
      price,
      change,
      volume: Math.floor(Math.random() * 1_000_000),
      pe: Number((Math.random() * 30).toFixed(2)),
      pb: Number((Math.random() * 5).toFixed(2)),
      dividend: Number((Math.random() * 8).toFixed(2)),
      marketCap: Math.floor(Math.random() * 500_000_000_000),
      beta: Number((Math.random() * 2).toFixed(2)),
      avgVolume: Math.floor(Math.random() * 2_000_000),
      high52: Number((price + Math.random() * 50).toFixed(2)),
      low52: Number(Math.max(price - Math.random() * 50, 0).toFixed(2)),
      country: countries[index % countries.length],
      currency: currencies[index % currencies.length],
      listedAt: new Date(listingStart + Math.floor(Math.random() * listingRange)).toISOString().split('T')[0],
      rating: ratings[index % ratings.length]
    };
  });
};

const localData = generateRows(200000);

const baseColumns = [
  { field: 'symbol', headerName: 'Symbole', width: 120, filterable: true, pinned: 'left', enablePinning: false },
  { field: 'name', headerName: 'Nom', width: 220, filterable: true },
  {
    field: 'sector',
    headerName: 'Secteur',
    filterable: true,
    filterType: 'multi-select-advanced'
  },
  {
    field: 'price',
    headerName: 'Prix',
    formatter: ({ value }) => `€${Number(value).toFixed(2)}`,
    filterable: true,
    filterType: 'number-range'
  },
  {
    field: 'change',
    headerName: 'Variation',
    formatter: ({ value }) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`,
    filterable: true,
    filterType: 'number-range'
  },
  {
    field: 'listedAt',
    headerName: 'Introduction',
    width: 140,
    filterable: true,
    filterType: 'date-range'
  },
  {
    field: 'volume',
    headerName: 'Volume',
    width: 160,
    formatter: ({ value }) => (value ?? 0).toLocaleString('fr-FR'),
    filterable: true,
    filterParams: { operator: 'greaterThan', placeholder: '≥ Volume' }
  },
  { field: 'pe', headerName: 'P/E', width: 120, formatter: ({ value }) => (value || 0).toFixed(2) },
  { field: 'pb', headerName: 'P/B', width: 120, formatter: ({ value }) => (value || 0).toFixed(2) },
  { field: 'dividend', headerName: 'Dividende', width: 140, formatter: ({ value }) => `${(value || 0).toFixed(2)}%` },
  {
    field: 'marketCap',
    headerName: 'Market Cap',
    width: 180,
    formatter: ({ value }) => `${((value ?? 0) / 1_000_000_000).toFixed(2)}B`
  },
  { field: 'beta', headerName: 'Bêta', width: 110, formatter: ({ value }) => (value || 0).toFixed(2) },
  { field: 'avgVolume', headerName: 'Vol. moyen', width: 180, formatter: ({ value }) => (value ?? 0).toLocaleString('fr-FR') },
  { field: 'high52', headerName: 'Plus haut 52s', width: 160, formatter: ({ value }) => `€${(value || 0).toFixed(2)}` },
  { field: 'low52', headerName: 'Plus bas 52s', width: 160, formatter: ({ value }) => `€${(value || 0).toFixed(2)}` },
  {
    field: 'country',
    headerName: 'Pays',
    width: 140,
    filterable: true,
    filterType: 'multi-checkbox',
    filterParams: { options: ['France', 'USA', 'Allemagne', 'Espagne', 'Japon'] }
  },
  {
    field: 'currency',
    headerName: 'Devise',
    width: 120,
    filterable: true,
    filterType: 'options',
    filterParams: { options: ['EUR', 'USD', 'JPY', 'GBP'] }
  },
  {
    field: 'rating',
    headerName: 'Notation',
    width: 120,
    filterable: true,
    filterType: 'multi-checkbox',
    filterParams: { options: ['AAA', 'AA', 'A', 'BBB', 'BB'] }
  },
  {
    field: 'actions',
    headerName: 'Actions',
    width: 140,
    pinned: 'right',
    enablePinning: false,
    filterable: false,
    renderer: ({ row }) => {
      const wrapper = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'Voir';
      btn.addEventListener('click', () => alert(`Ouvrir ${row.symbol}`));
      wrapper.appendChild(btn);
      return wrapper;
    }
  }
];

grid.setConfig({
  columns: baseColumns,
  data: localData,
  pagination: { page: 1, pageSize: 50, totalRows: localData.length },
  selection: { mode: 'multi', showCheckboxes: false, primaryKey: 'id' },
  locale: 'fr',
  columnAutoResize: false,
  filterTrigger: 'blur',
  columnPinning: { enabled: true, allowedPositions: 'both', defaultPosition: 'left' },
  toolbar: { visible: false },
  diagnostics: { visible: false },
  theme: {}
});

configEditor.value = JSON.stringify({
  pagination: { pageSize: 50 },
  selection: { mode: 'multi' },
  labels: {
    noRows: 'Pas de données',
    exportCSV: 'Exporter CSV'
  }
}, null, 2);

applyBtn.addEventListener('click', () => {
  try {
    const parsed = JSON.parse(configEditor.value || '{}');
    grid.updateConfig(parsed);
  } catch (error) {
    console.warn('Configuration JSON invalide', error);
    alert('JSON invalide');
  }
});

let serverMode = false;
const serverState = {
  page: 1,
  pageSize: 50,
  filters: {},
  sorts: []
};

const applyServerResponse = () => {
  const filtered = applyFilters(localData, serverState.filters);
  const sorted = applySorts(filtered, serverState.sorts);
  const totalRows = sorted.length;
  const start = (serverState.page - 1) * serverState.pageSize;
  const rows = sorted.slice(start, start + serverState.pageSize);
  grid.setData(rows, { controlled: true });
  grid.updateConfig({
    pagination: {
      page: serverState.page,
      pageSize: serverState.pageSize,
      totalRows
    }
  });
};

const applyFilters = (rows, filters) => {
  const entries = Object.entries(filters).filter(([, filter]) => filter && filter.value !== undefined && filter.value !== null && filter.value !== '');
  if (!entries.length) return rows;
  return rows.filter((row) =>
    entries.every(([field, filter]) => {
      const value = row[field];
      if (filter.operator === 'equals') {
        return String(value ?? '') === String(filter.value ?? '');
      }
      if (filter.operator === 'greaterThan') {
        return Number(value) >= Number(filter.value);
      }
      return String(value ?? '').toLowerCase().includes(String(filter.value ?? '').toLowerCase());
    })
  );
};

const applySorts = (rows, sorts) => {
  if (!sorts.length) return rows;
  return [...rows].sort((a, b) => {
    for (const sort of sorts) {
      const dir = sort.direction === 'desc' ? -1 : 1;
      if (a[sort.field] < b[sort.field]) return -1 * dir;
      if (a[sort.field] > b[sort.field]) return 1 * dir;
    }
    return 0;
  });
};

toggleBtn.addEventListener('click', () => {
  serverMode = !serverMode;
  toggleBtn.textContent = serverMode ? 'Mode Server : ON' : 'Mode Server : OFF';
  grid.updateConfig({
    dataMode: serverMode ? 'controlled' : 'managed',
    paginationMode: serverMode ? 'controlled' : 'managed',
    filterMode: serverMode ? 'controlled' : 'managed',
    sortMode: serverMode ? 'controlled' : 'managed'
  });
  if (serverMode) {
    applyServerResponse();
  } else {
    grid.setData(localData);
  }
});

savePresetBtn.addEventListener('click', () => {
  grid.saveFilterPreset('demo');
});

loadPresetBtn.addEventListener('click', () => {
  grid.loadFilterPreset('demo');
});

clearFiltersBtn.addEventListener('click', () => {
  grid.clearAllFilters();
});

grid.addEventListener('page-request', (event) => {
  if (!serverMode) return;
  serverState.page = Math.max(1, event.detail.page);
  applyServerResponse();
});

grid.addEventListener('page-size-request', (event) => {
  if (!serverMode) return;
  serverState.pageSize = event.detail.pageSize;
  serverState.page = 1;
  applyServerResponse();
});

grid.addEventListener('filter-request', (event) => {
  if (!serverMode) return;
  const { field, filter, model } = event.detail;
  if (field === null || field === undefined) {
    serverState.filters = model || {};
  } else if (filter) {
    serverState.filters[field] = filter;
  } else {
    delete serverState.filters[field];
  }
  serverState.page = 1;
  applyServerResponse();
});

grid.addEventListener('sort-request', (event) => {
  if (!serverMode) return;
  const { sortModel, model } = event.detail;
  serverState.sorts = Array.isArray(sortModel)
    ? sortModel
    : (Array.isArray(model) ? model : []);
  applyServerResponse();
});

grid.addEventListener('cell-edit-request', (event) => {
  if (!serverMode) return;
  const row = localData[event.detail.rowIndex];
  if (row) {
    row[event.detail.field] = event.detail.value;
    applyServerResponse();
  }
});

grid.addEventListener('filter-apply', (event) => {
  console.info('filter-apply', event.detail);
});

const paginationToggle = document.createElement('button');
paginationToggle.textContent = 'Désactiver pagination';
paginationToggle.addEventListener('click', () => {
  const enabled = grid.configManager.get().pagination?.enabled !== false;
  if (enabled) {
    grid.disablePagination();
    paginationToggle.textContent = 'Activer pagination';
  } else {
    grid.enablePagination();
    paginationToggle.textContent = 'Désactiver pagination';
  }
});
modeActions.appendChild(paginationToggle);

const autoResizeToggle = document.createElement('button');
autoResizeToggle.textContent = 'Activer auto-resize colonnes';
autoResizeToggle.addEventListener('click', () => {
  const current = grid.configManager.get().columnAutoResize !== false;
  const next = !current;
  grid.updateConfig({ columnAutoResize: next });
  autoResizeToggle.textContent = next ? 'Désactiver auto-resize colonnes' : 'Activer auto-resize colonnes';
});
modeActions.appendChild(autoResizeToggle);

const pinPriceToggle = document.createElement('button');
pinPriceToggle.textContent = 'Épingler colonne Prix';
pinPriceToggle.addEventListener('click', () => {
  const columns = grid.configManager.get().columns || [];
  const priceColumn = columns.find((column) => column.field === 'price');
  if (priceColumn?.pinned === 'right') {
    grid.unpinColumn('price');
    pinPriceToggle.textContent = 'Épingler colonne Prix';
  } else {
    grid.pinColumn('price', 'right');
    pinPriceToggle.textContent = 'Détacher colonne Prix';
  }
});
pinningActions.appendChild(pinPriceToggle);
pinningSelect.value = grid.configManager.get().columnPinning?.allowedPositions || 'both';
pinningSelect.addEventListener('change', (event) => {
  const value = event.target.value;
  grid.updateConfig({
    columnPinning: {
      allowedPositions: value,
      enabled: value !== 'none'
    }
  });
  if (value === 'none') {
    pinPriceToggle.disabled = true;
  } else {
    pinPriceToggle.disabled = false;
  }
});
if (pinningSelect.value === 'none') {
  pinPriceToggle.disabled = true;
}
const pinLockToggle = document.createElement('button');
pinLockToggle.textContent = 'Verrouiller pin Prix';
pinLockToggle.addEventListener('click', () => {
  const columns = grid.configManager.get().columns || [];
  const priceColumn = columns.find((column) => column.field === 'price');
  const nextState = priceColumn?.enablePinning === false ? true : false;
  const updated = columns.map((column) =>
    column.field === 'price' ? { ...column, enablePinning: nextState } : column
  );
  grid.updateColumns(updated);
  pinLockToggle.textContent = nextState ? 'Verrouiller pin Prix' : 'Déverrouiller pin Prix';
});
pinningActions.appendChild(pinLockToggle);

const diagnosticsState = {
  visible: false,
  custom: false,
  selectedCount: 0,
  totalRows: localData.length,
  filteredRows: localData.length
};

const diagnosticsFormatter = ({ filteredRows, totalRows, filtered }) => {
  const selectionInfo = diagnosticsState.selectedCount
    ? ` · ${diagnosticsState.selectedCount.toLocaleString('fr-FR')} sélectionnée${diagnosticsState.selectedCount > 1 ? 's' : ''}`
    : '';
  if (!filtered) {
    return `${totalRows.toLocaleString('fr-FR')} lignes disponibles${selectionInfo}`;
  }
  return `${filteredRows.toLocaleString('fr-FR')} lignes filtrées / ${totalRows.toLocaleString('fr-FR')} disponibles${selectionInfo}`;
};

const refreshDiagnosticsCounts = () => {
  diagnosticsState.totalRows = grid.dataController?.getAllRows()?.length ?? diagnosticsState.totalRows;
  diagnosticsState.filteredRows = grid.dataController?.getRows()?.length ?? diagnosticsState.filteredRows;
};

const updateDiagnosticsOutput = () => {
  refreshDiagnosticsCounts();
  diagnosticsOutput.textContent = diagnosticsState.visible
    ? diagnosticsFormatter({
        filteredRows: diagnosticsState.filteredRows,
        totalRows: diagnosticsState.totalRows,
        filtered: diagnosticsState.filteredRows !== diagnosticsState.totalRows
      })
    : 'Diagnostics désactivés';
};

const applyDiagnosticsConfig = () => {
  refreshDiagnosticsCounts();
  grid.updateConfig({
    diagnostics: {
      visible: diagnosticsState.visible,
      formatter: diagnosticsState.custom ? diagnosticsFormatter : null
    }
  });
  updateDiagnosticsOutput();
};

const diagnosticsToggle = document.createElement('button');
diagnosticsToggle.textContent = 'Afficher diagnostics';
diagnosticsToggle.addEventListener('click', () => {
  diagnosticsState.visible = !diagnosticsState.visible;
  diagnosticsToggle.textContent = diagnosticsState.visible ? 'Masquer diagnostics' : 'Afficher diagnostics';
  applyDiagnosticsConfig();
});
diagnosticsActions.appendChild(diagnosticsToggle);

const diagnosticsCustomToggle = document.createElement('button');
diagnosticsCustomToggle.textContent = 'Texte custom: OFF';
diagnosticsCustomToggle.addEventListener('click', () => {
  diagnosticsState.custom = !diagnosticsState.custom;
  diagnosticsCustomToggle.textContent = diagnosticsState.custom ? 'Texte custom: ON' : 'Texte custom: OFF';
  applyDiagnosticsConfig();
});
diagnosticsActions.appendChild(diagnosticsCustomToggle);

const toolbarToggle = document.createElement('button');
toolbarToggle.textContent = 'Afficher toolbar export';
toolbarToggle.addEventListener('click', () => {
  const toolbar = grid.configManager.get().toolbar || {};
  const next = !(toolbar.visible);
  grid.updateConfig({ toolbar: { ...toolbar, visible: next } });
  toolbarToggle.textContent = next ? 'Masquer toolbar export' : 'Afficher toolbar export';
});
modeActions.appendChild(toolbarToggle);

const selectionToggle = document.createElement('button');
selectionToggle.textContent = 'Afficher colonne sélection';
selectionToggle.addEventListener('click', () => {
  const selection = grid.configManager.get().selection || {};
  const next = !selection.showCheckboxes;
  grid.updateConfig({
    selection: {
      ...selection,
      mode: 'multi',
      showCheckboxes: next,
      primaryKey: 'id'
    }
  });
  selectionToggle.textContent = next ? 'Masquer colonne sélection' : 'Afficher colonne sélection';
});
selectionActions.appendChild(selectionToggle);

const selectAllBtn = document.createElement('button');
selectAllBtn.textContent = 'Tout sélectionner';
selectAllBtn.addEventListener('click', () => {
  grid.selectAllRows();
});
selectionActions.appendChild(selectAllBtn);

const clearSelectionBtn = document.createElement('button');
clearSelectionBtn.textContent = 'Effacer sélection';
clearSelectionBtn.addEventListener('click', () => {
  grid.clearSelection();
});
selectionActions.appendChild(clearSelectionBtn);

const copySelectionBtn = document.createElement('button');
copySelectionBtn.textContent = 'Copier clés sélectionnées';
copySelectionBtn.addEventListener('click', () => {
  const keys = grid.getSelectedKeys();
  navigator.clipboard?.writeText(keys.join(', '));
});
selectionActions.appendChild(copySelectionBtn);

const updateSelectionOutput = () => {
  const keys = grid.getSelectedKeys();
  selectionOutput.textContent = keys.length ? keys.join(', ') : 'Aucune sélection';
};
grid.addEventListener('selection-changed', updateSelectionOutput);
updateSelectionOutput();
grid.addEventListener('selection-changed', () => {
  diagnosticsState.selectedCount = grid.getSelectedKeys().length;
  if (diagnosticsState.visible) {
    applyDiagnosticsConfig();
  }
});

const updateDiagnosticsCounts = () => {
  diagnosticsState.totalRows = Array.isArray(grid.configManager.get().data)
    ? grid.configManager.get().data.length
    : diagnosticsState.totalRows;
  diagnosticsState.filteredRows = grid.dataController?.getRows()?.length ?? diagnosticsState.filteredRows;
  updateDiagnosticsOutput();
};
grid.addEventListener('filter-apply', updateDiagnosticsCounts);
grid.addEventListener('filter-clear', updateDiagnosticsCounts);

localeSelect.addEventListener('change', (event) => {
  grid.setLanguage(event.target.value);
});

const lightTheme = {
  '--core-grid-bg': '#fafafa',
  '--core-grid-header-bg': '#e1e5ec',
  '--core-grid-header-color': '#0d1117',
  '--core-grid-row-bg': '#ffffff',
  '--core-grid-row-alt-bg': '#f3f4f6',
  '--core-grid-border-color': '#d0d7e3',
  '--core-grid-accent': '#2563eb',
  '--core-grid-row-hover-bg': '#e8ecf5',
  '--core-grid-row-selected-bg': '#dbeafe',
  '--core-grid-pin-color': '#2563eb',
  '--core-grid-filter-bg': '#ffffff',
  '--core-grid-filter-color': '#0d1117',
  '--core-grid-filter-border': '#cbd5f5',
  '--core-grid-pin-popover-bg': '#ffffff',
  '--core-grid-pin-popover-color': '#0d1117',
  '--core-grid-pin-popover-border': '#d0d7e3'
};

const darkTheme = {
  '--core-grid-bg': '#0f172a',
  '--core-grid-header-bg': '#1e293b',
  '--core-grid-header-color': '#f8fafc',
  '--core-grid-row-bg': '#101828',
  '--core-grid-row-alt-bg': '#0b1220',
  '--core-grid-row-hover-bg': '#1f2a3f',
  '--core-grid-row-selected-bg': '#1d355b',
  '--core-grid-border-color': '#334155',
  '--core-grid-accent': '#60a5fa',
  '--core-grid-pin-color': '#60a5fa',
  '--core-grid-filter-bg': '#0f172a',
  '--core-grid-filter-color': '#f8fafc',
  '--core-grid-filter-border': '#334155',
  '--core-grid-pin-popover-bg': '#1e293b',
  '--core-grid-pin-popover-color': '#f8fafc',
  '--core-grid-pin-popover-border': '#334155'
};

themeSelect.addEventListener('change', (event) => {
  const value = event.target.value;
  if (value === 'light') {
    grid.setTheme(lightTheme);
  } else {
    grid.setTheme(darkTheme);
  }
});

themeSelect.value = 'light';
grid.setTheme(lightTheme);

