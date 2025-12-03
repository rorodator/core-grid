const grid = document.getElementById('grouping-grid');
const toggleGroupingBtn = document.getElementById('toggle-grouping');
const groupingSelect = document.getElementById('grouping-columns');
const collapseAllBtn = document.getElementById('collapse-all');
const expandAllBtn = document.getElementById('expand-all');
const formatterToggleBtn = document.getElementById('toggle-formatter');
const logContainer = document.getElementById('grouping-log');
const paginationToggleBtn = document.getElementById('pagination-toggle');
// External groupPanel removed: using the grid's built-in group panel

const sectors = ['Finance', 'Tech', 'Énergie', 'Santé'];
const countries = ['France', 'USA', 'Allemagne', 'Espagne'];
const currencies = ['EUR', 'USD', 'CHF'];

const generateRows = (count = 500) =>
  Array.from({ length: count }).map((_, index) => {
    const sector = sectors[index % sectors.length];
    const country = countries[index % countries.length];
    const currency = currencies[index % currencies.length];
    const price = Number((Math.random() * 200).toFixed(2));
    const volume = Math.floor(Math.random() * 1_000_000);
    return {
      id: index + 1,
      symbol: `SYM${String(index + 1).padStart(4, '0')}`,
      name: `Entreprise ${index + 1}`,
      sector,
      country,
      currency,
      price,
      volume
    };
  });

const localData = generateRows(800);

const columns = [
  { field: 'symbol', headerName: 'Symbole', width: 140, sortable: true, groupable: false },
  { field: 'name', headerName: 'Nom', width: 200 },
  { field: 'sector', headerName: 'Secteur', groupable: true },
  { field: 'country', headerName: 'Pays', groupable: true },
  { field: 'currency', headerName: 'Devise', groupable: true },
  {
    field: 'price',
    headerName: 'Prix',
    formatter: ({ value }) => (value == null ? '' : `€${value.toFixed(2)}`),
    groupable: false
  },
  {
    field: 'volume',
    headerName: 'Volume',
    formatter: ({ value }) => (value == null ? '' : value.toLocaleString('fr-FR')),
    groupable: false
  }
];

const diagnosticsFormatter = ({ filteredRows, totalRows, filtered, selectedRows }) => {
  const selectionInfo = selectedRows ? ` · ${selectedRows} sélectionnée${selectedRows > 1 ? 's' : ''}` : '';
  if (!filtered) {
    return `${totalRows.toLocaleString('fr-FR')} lignes disponibles${selectionInfo}`;
  }
  return `${filteredRows.toLocaleString('fr-FR')} lignes filtrées / ${totalRows.toLocaleString('fr-FR')} disponibles${selectionInfo}`;
};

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

grid.setConfig({
  columns,
  data: localData,
  pagination: false,
  selection: { mode: 'multi', showCheckboxes: false },
  diagnostics: { visible: true, formatter: diagnosticsFormatter },
  grouping: {
    enabled: true,
    columns: ['sector', 'country'],
    aggregations: {
      volume: 'sum',
      price: 'avg'
    },
    collapseDefault: 'expanded'
  },
  theme: lightTheme
});

const logEvent = (label, detail = {}) => {
  const entry = document.createElement('div');
  entry.textContent = `${new Date().toLocaleTimeString()} - ${label} ${JSON.stringify(detail)}`;
  logContainer.prepend(entry);
  while (logContainer.children.length > 30) {
    logContainer.removeChild(logContainer.lastChild);
  }
};

grid.addEventListener('group-open', (event) => logEvent('group-open', event.detail));
grid.addEventListener('group-close', (event) => logEvent('group-close', event.detail));
grid.addEventListener('grouping-change', (event) => {
  logEvent('grouping-change', event.detail);
  updatePaginationToggle();
});
grid.addEventListener('column-order-change', (event) => logEvent('column-order-change', event.detail));

collapseAllBtn.addEventListener('click', () => grid.collapseAllGroups?.());
expandAllBtn.addEventListener('click', () => grid.expandAllGroups?.());

let customFormatterEnabled = true;
formatterToggleBtn.addEventListener('click', () => {
  customFormatterEnabled = !customFormatterEnabled;
  formatterToggleBtn.textContent = customFormatterEnabled ? 'Formatter custom: ON' : 'Formatter custom: OFF';
  grid.updateConfig({
    diagnostics: {
      visible: true,
      formatter: customFormatterEnabled ? diagnosticsFormatter : null
    }
  });
});

const updatePaginationToggle = () => {
  const paginationEnabled = grid.configManager.get().pagination?.enabled !== false;
  paginationToggleBtn.textContent = paginationEnabled ? 'Pagination ON' : 'Pagination OFF';
};

paginationToggleBtn.addEventListener('click', () => {
  if (grid.configManager.get().grouping?.enabled) {
    logEvent('pagination-blocked', { reason: 'grouping-enabled' });
    return;
  }
  const current = grid.configManager.get().pagination?.enabled !== false;
  paginationPreference = !current;
  grid.updateConfig({
    pagination: {
      ...grid.configManager.get().pagination,
      enabled: !current
    }
  });
  updatePaginationToggle();
});

updatePaginationToggle();

let paginationPreference = false;

const applyGrouping = (columns) => {
  const grouping = grid.configManager.get().grouping || {};
  const normalized = Array.isArray(columns) ? columns.filter(Boolean) : [];
  const groupingWasEnabled = grouping.enabled;
  if (normalized.length > 0 && !groupingWasEnabled) {
    paginationPreference = grid.configManager.get().pagination?.enabled !== false;
  }
  grid.updateConfig({
    grouping: {
      ...grouping,
      enabled: normalized.length > 0,
      columns: normalized
    }
  });
  toggleGroupingBtn.textContent = normalized.length ? 'Désactiver grouping' : 'Activer grouping';
  if (!normalized.length) {
    grid.updateConfig({
      pagination: {
        ...grid.configManager.get().pagination,
        enabled: paginationPreference
      }
    });
  }
  updatePaginationToggle();
};

toggleGroupingBtn.addEventListener('click', () => {
  const grouping = grid.configManager.get().grouping || {};
  if (grouping.enabled) {
    applyGrouping([]);
  } else {
    applyGrouping(['sector', 'country']);
  }
});

groupingSelect.addEventListener('change', (event) => {
  const columns = event.target.value.split(',').filter(Boolean);
  applyGrouping(columns);
});

groupingSelect.value = 'sector,country';
applyGrouping(['sector', 'country']);

// Boutons de test pour activer/désactiver séparément le filtre de groupes et le DnD de grouping
const attachGroupingToggles = () => {
  const panel = document.querySelector('.panel');
  if (!panel) return;
  // Conteneur optionnel
  const btnFilter = document.createElement('button');
  const btnDnd = document.createElement('button');
  btnFilter.id = 'toggle-group-filter';
  btnDnd.id = 'toggle-group-dnd';
  const updateLabels = () => {
    const grouping = grid.configManager.get().grouping || {};
    const filterable = grouping.filterable !== false;
    const groupable = grouping.groupable !== false;
    btnFilter.textContent = `Filtre groupe: ${filterable ? 'ON' : 'OFF'}`;
    btnDnd.textContent = `Drag&Drop groupe: ${groupable ? 'ON' : 'OFF'}`;
  };
  btnFilter.addEventListener('click', () => {
    const filterable = grid.configManager.get().grouping?.filterable !== false;
    if (filterable) {
      grid.disableGroupFilter?.();
    } else {
      grid.enableGroupFilter?.();
    }
    updateLabels();
  });
  btnDnd.addEventListener('click', () => {
    const groupable = grid.configManager.get().grouping?.groupable !== false;
    if (groupable) {
      grid.disableGroupingDragDrop?.();
    } else {
      grid.enableGroupingDragDrop?.();
    }
    updateLabels();
  });
  // Insère les boutons juste après le select des colonnes
  const anchor = document.getElementById('grouping-columns');
  if (anchor && anchor.parentElement === panel) {
    panel.insertBefore(btnFilter, document.getElementById('pagination-toggle'));
    panel.insertBefore(btnDnd, document.getElementById('pagination-toggle'));
  } else {
    panel.appendChild(btnFilter);
    panel.appendChild(btnDnd);
  }
  updateLabels();
};

attachGroupingToggles();
