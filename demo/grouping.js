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
const exchanges = ['PAR', 'NASDAQ', 'NYSE', 'XETRA'];
const ratings = ['Buy', 'Hold', 'Sell'];

const generateRows = (count = 500) =>
  Array.from({ length: count }).map((_, index) => {
    const sector = sectors[index % sectors.length];
    const country = countries[index % countries.length];
    const currency = currencies[index % currencies.length];
    const exchange = exchanges[index % exchanges.length];
    const analyst = `Analyste ${String((index % 20) + 1).padStart(2, '0')}`;
    const rating = ratings[index % ratings.length];
    const price = Number((Math.random() * 200).toFixed(2));
    const volume = Math.floor(Math.random() * 1_000_000);
    const change = Number(((Math.random() - 0.5) * 10).toFixed(2)); // -5% .. +5%
    const marketCap = Math.floor(1_000_000 + Math.random() * 100_000_000_000); // 1M .. 100B
    const pe = Number((5 + Math.random() * 35).toFixed(2));
    const beta = Number((0.5 + Math.random() * 1.5).toFixed(2));
    const divYield = Number((Math.random() * 8).toFixed(2));
    const isin = `FR${String(index + 1).padStart(10, '0')}`;
    return {
      id: index + 1,
      symbol: `SYM${String(index + 1).padStart(4, '0')}`,
      name: `Entreprise ${index + 1}`,
      sector,
      country,
      currency,
      exchange,
      price,
      volume,
      change,
      marketCap,
      pe,
      beta,
      divYield,
      isin,
      analyst,
      rating
    };
  });

const localData = generateRows(800);

const columns = [
  { field: 'symbol', headerName: 'Symbole', width: 140, sortable: true, groupable: false },
  { field: 'name', headerName: 'Nom', width: 220 },
  { field: 'sector', headerName: 'Secteur', width: 180, groupable: true },
  { field: 'country', headerName: 'Pays', width: 180, groupable: true },
  { field: 'currency', headerName: 'Devise', width: 140, groupable: true },
  { field: 'exchange', headerName: 'Place', width: 140 },
  {
    field: 'price',
    headerName: 'Prix',
    width: 120,
    formatter: ({ value }) => (value == null ? '' : `€${value.toFixed(2)}`),
    groupable: false
  },
  {
    field: 'change',
    headerName: 'Var. %',
    width: 120,
    formatter: ({ value }) => (value == null ? '' : `${value.toFixed(2)} %`),
    groupable: false
  },
  {
    field: 'volume',
    headerName: 'Volume',
    width: 140,
    formatter: ({ value }) => (value == null ? '' : value.toLocaleString('fr-FR')),
    groupable: false
  },
  {
    field: 'marketCap',
    headerName: 'Cap. (EUR)',
    width: 180,
    formatter: ({ value }) => (value == null ? '' : value.toLocaleString('fr-FR')),
    groupable: false
  },
  { field: 'pe', headerName: 'P/E', width: 120, groupable: false },
  { field: 'beta', headerName: 'Bêta', width: 120, groupable: false },
  {
    field: 'divYield',
    headerName: 'Div. %',
    width: 120,
    formatter: ({ value }) => (value == null ? '' : `${value.toFixed(2)} %`),
    groupable: false
  },
  { field: 'isin', headerName: 'ISIN', width: 200, groupable: false },
  { field: 'analyst', headerName: 'Analyste', width: 180, groupable: false },
  { field: 'rating', headerName: 'Rating', width: 140, groupable: false }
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
  columnAutoResize: false,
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
// Persist from expandedkeys-change as well
grid.addEventListener('group-expandedkeys-change', (e) => {
  const grouping = grid.configManager.get().grouping || {};
  if (grouping.persistent === true) {
    try { localStorage.setItem('demo_grouping_expanded_keys', JSON.stringify(e.detail?.expandedKeys || [])); } catch {}
  }
});

grid.addEventListener('grouping-change', (event) => {
  logEvent('grouping-change', event.detail);
  updatePaginationToggle();
});
grid.addEventListener('group-reorder', (event) => logEvent('group-reorder', event.detail));
grid.addEventListener('group-filter-change', (event) => logEvent('group-filter-change', event.detail));
grid.addEventListener('group-filter-options-change', (event) => logEvent('group-filter-options-change', event.detail));
grid.addEventListener('group-expand-all', () => logEvent('group-expand-all'));
grid.addEventListener('group-collapse-all', () => logEvent('group-collapse-all'));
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

// Grouping persistence (auto)
const K_GROUP_PERSIST = 'demo_grouping_persistent';
const K_GROUP_KEYS = 'demo_grouping_expanded_keys';

// Restore persistent + expandedKeys on load
(() => {
  const persistent = localStorage.getItem(K_GROUP_PERSIST) === '1';
  let keys = [];
  try { keys = JSON.parse(localStorage.getItem(K_GROUP_KEYS) || '[]'); } catch {}
  if (persistent) {
    const grouping = grid.configManager.get().grouping || {};
    grid.updateConfig({ grouping: { ...grouping, persistent: true, enabled: true, expandedKeys: keys } });
  }
})();

// Save expandedKeys when groups change (if persistent)
const saveExpandedKeys = () => {
  const grouping = grid.configManager.get().grouping || {};
  if (grouping.persistent === true) {
    const keys = grid.getExpandedKeys?.() || [];
    localStorage.setItem(K_GROUP_KEYS, JSON.stringify(keys));
  }
};

grid.addEventListener('group-open', saveExpandedKeys);
grid.addEventListener('group-close', saveExpandedKeys);

// Enhance existing persistent toggle to store flag and save current keys immediately
(() => {
  const btn = document.getElementById('toggle-group-persistent');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const grouping = grid.configManager.get().grouping || {};
    const next = grouping.persistent !== true;
    grid.updateConfig({ grouping: { ...grouping, persistent: next } });
    localStorage.setItem(K_GROUP_PERSIST, next ? '1' : '0');
    if (next) {
      const keys = grid.getExpandedKeys?.() || [];
      localStorage.setItem(K_GROUP_KEYS, JSON.stringify(keys));
    }
  });
})();

// Test buttons to toggle the group filter and grouping DnD independently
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
  // Insert buttons right after the columns select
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

// Add extra controls to test advanced grouping features
const attachAdvancedGroupingControls = () => {
  const panel = document.querySelector('.panel');
  if (!panel) return;
  const anchorId = 'pagination-toggle';
  const insertBeforeAnchor = (el) => {
    const anchor = document.getElementById(anchorId);
    if (anchor && anchor.parentElement === panel) {
      panel.insertBefore(el, anchor);
    } else {
      panel.appendChild(el);
    }
  };

  // A11y: Focus visible ON/OFF
  const btnFocus = document.createElement('button');
  btnFocus.id = 'a11y-focus-visible';
  const STYLE_ID = 'a11y-focus-style';
  const setFocusLabel = (on) => { btnFocus.textContent = `Focus visible: ${on ? 'ON' : 'OFF'}`; };
  setFocusLabel(!!grid.shadowRoot?.getElementById?.(STYLE_ID));
  btnFocus.addEventListener('click', () => {
    const existing = grid.shadowRoot?.getElementById?.(STYLE_ID);
    if (existing) {
      existing.remove();
      setFocusLabel(false);
      return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .grid-row:focus, .grid-cell:focus {
        outline: 2px solid var(--core-grid-accent) !important;
        outline-offset: -1px;
      }
    `;
    grid.shadowRoot?.appendChild(style);
    setFocusLabel(true);
  });
  insertBeforeAnchor(btnFocus);

  // 1) Toggle animations
  const btnAnim = document.createElement('button');
  btnAnim.id = 'toggle-group-anim';
  const updateAnimLabel = () => {
    const animated = grid.configManager.get().grouping?.animated !== false;
    btnAnim.textContent = `Animation groupes: ${animated ? 'ON' : 'OFF'}`;
  };
  btnAnim.addEventListener('click', () => {
    const animated = grid.configManager.get().grouping?.animated !== false;
    grid.updateConfig({ grouping: { ...grid.configManager.get().grouping, animated: !animated } });
    updateAnimLabel();
  });
  updateAnimLabel();
  insertBeforeAnchor(btnAnim);

  // 2) Group sort select
  const sortSelect = document.createElement('select');
  sortSelect.id = 'group-sort';
  sortSelect.innerHTML = [
    { v: 'label', t: 'Tri groupe: Label ↑' },
    { v: 'label:desc', t: 'Tri groupe: Label ↓' },
    { v: 'value', t: 'Tri groupe: Valeur ↑' },
    { v: 'value:desc', t: 'Tri groupe: Valeur ↓' },
    { v: 'count', t: 'Tri groupe: Count ↑' },
    { v: 'count:desc', t: 'Tri groupe: Count ↓' },
    { v: 'aggregate:volume', t: 'Tri groupe: Σ Volume ↑' },
    { v: 'aggregate:volume:desc', t: 'Tri groupe: Σ Volume ↓' }
  ]
    .map(({ v, t }) => `<option value="${v}">${t}</option>`)
    .join('');
  const updateSortSelect = () => {
    const current = grid.configManager.get().grouping?.groupSort || 'label';
    if (typeof current === 'string') {
      sortSelect.value = current;
    } else {
      // fallback visuel
      sortSelect.value = 'label';
    }
  };
  sortSelect.addEventListener('change', () => {
    grid.updateConfig({ grouping: { ...grid.configManager.get().grouping, groupSort: sortSelect.value } });
  });
  updateSortSelect();
  insertBeforeAnchor(sortSelect);

  // 3) Persistence + expandedKeys
  const btnPersistent = document.createElement('button');
  btnPersistent.id = 'toggle-group-persistent';
  const updatePersistentLabel = () => {
    const persistent = grid.configManager.get().grouping?.persistent === true;
    btnPersistent.textContent = `Persistance groupes: ${persistent ? 'ON' : 'OFF'}`;
  };
  btnPersistent.addEventListener('click', () => {
    const grouping = grid.configManager.get().grouping || {};
    const persistent = grouping.persistent === true;
    grid.updateConfig({ grouping: { ...grouping, persistent: !persistent } });
    updatePersistentLabel();
  });
  updatePersistentLabel();
  insertBeforeAnchor(btnPersistent);

  const btnSaveExpanded = document.createElement('button');
  btnSaveExpanded.id = 'save-expanded-keys';
  btnSaveExpanded.textContent = 'Sauver expandedKeys (localStorage)';
  btnSaveExpanded.addEventListener('click', () => {
    const keys = grid.getExpandedKeys?.() || [];
    localStorage.setItem('demo_grouping_expanded_keys', JSON.stringify(keys));
    logEvent('expanded-keys-saved', { count: keys.length });
  });
  insertBeforeAnchor(btnSaveExpanded);

  const btnLoadExpanded = document.createElement('button');
  btnLoadExpanded.id = 'load-expanded-keys';
  btnLoadExpanded.textContent = 'Recharger expandedKeys (localStorage)';
  btnLoadExpanded.addEventListener('click', () => {
    try {
      const keys = JSON.parse(localStorage.getItem('demo_grouping_expanded_keys') || '[]');
      if (Array.isArray(keys)) {
        grid.setExpandedKeys?.(keys);
        logEvent('expanded-keys-loaded', { count: keys.length });
      }
    } catch (e) {
      // ignore
    }
  });
  insertBeforeAnchor(btnLoadExpanded);

  const btnClearExpanded = document.createElement('button');
  btnClearExpanded.id = 'clear-expanded-keys';
  btnClearExpanded.textContent = 'Réinitialiser expandedKeys';
  btnClearExpanded.addEventListener('click', () => {
    grid.setExpandedKeys?.([]);
    logEvent('expanded-keys-cleared');
  });
  insertBeforeAnchor(btnClearExpanded);

  // 4) Expand to depth helpers
  const btnExpandLevel1 = document.createElement('button');
  btnExpandLevel1.textContent = 'Expand niveau 1';
  btnExpandLevel1.addEventListener('click', () => grid.expandToDepth?.(1));
  insertBeforeAnchor(btnExpandLevel1);
  const btnExpandLevel2 = document.createElement('button');
  btnExpandLevel2.textContent = 'Expand niveau 2';
  btnExpandLevel2.addEventListener('click', () => grid.expandToDepth?.(2));
  insertBeforeAnchor(btnExpandLevel2);
  const btnExpandLevel3 = document.createElement('button');
  btnExpandLevel3.textContent = 'Expand niveau 3';
  btnExpandLevel3.addEventListener('click', () => grid.expandToDepth?.(3));
  insertBeforeAnchor(btnExpandLevel3);

  // 5) Group selection behavior
  const btnGroupSel = document.createElement('button');
  btnGroupSel.id = 'toggle-group-selection';
  const updateGroupSelLabel = () => {
    const sel = grid.configManager.get().selection || {};
    btnGroupSel.textContent = `Sélection de groupe: ${sel.groupBehavior === 'toggle-descendants' ? 'ON' : 'OFF'}`;
  };
  btnGroupSel.addEventListener('click', () => {
    const config = grid.configManager.get();
    const sel = config.selection || {};
    const next = sel.groupBehavior === 'toggle-descendants' ? 'none' : 'toggle-descendants';
    grid.updateConfig({
      selection: {
        ...sel,
        mode: 'multi',
        groupBehavior: next
      }
    });
    updateGroupSelLabel();
  });
  updateGroupSelLabel();
  insertBeforeAnchor(btnGroupSel);

  // 6) Toggle selection.showCheckboxes (checkbox par ligne)
  const btnRowCheckbox = document.createElement('button');
  btnRowCheckbox.id = 'toggle-row-checkboxes';
  const updateRowCheckboxLabel = () => {
    const sel = grid.configManager.get().selection || {};
    btnRowCheckbox.textContent = `Checkbox par ligne: ${sel.showCheckboxes ? 'ON' : 'OFF'}`;
  };
  btnRowCheckbox.addEventListener('click', () => {
    const sel = grid.configManager.get().selection || {};
    grid.updateConfig({
      selection: {
        ...sel,
        mode: 'multi',
        showCheckboxes: !sel.showCheckboxes
      }
    });
    updateRowCheckboxLabel();
  });
  updateRowCheckboxLabel();
  insertBeforeAnchor(btnRowCheckbox);

  // 7) Group label formatter ON/OFF
  const btnGroupLabel = document.createElement('button');
  btnGroupLabel.id = 'toggle-group-label-formatter';
  const customFormatter = ({ node }) => {
    const name = node.label || node.field;
    const value = node.value ?? '';
    const count = node.count ?? 0;
    const vol = node.aggregates?.volume;
    const volStr = vol != null ? ` · ΣVol ${Number(vol).toLocaleString('fr-FR')}` : '';
    return `${name} • ${value} — ${count.toLocaleString('fr-FR')} lignes${volStr}`;
  };
  const updateGroupLabelBtn = () => {
    const formatter = grid.configManager.get().grouping?.groupLabelFormatter;
    btnGroupLabel.textContent = `Label groupe: ${typeof formatter === 'function' ? 'custom' : 'par défaut'}`;
  };
  btnGroupLabel.addEventListener('click', () => {
    const grouping = grid.configManager.get().grouping || {};
    const has = typeof grouping.groupLabelFormatter === 'function';
    grid.updateConfig({
      grouping: {
        ...grouping,
        groupLabelFormatter: has ? null : customFormatter
      }
    });
    updateGroupLabelBtn();
  });
  updateGroupLabelBtn();
  insertBeforeAnchor(btnGroupLabel);

  // 8) Toggle header export (toolbar)
  const btnToolbar = document.createElement('button');
  btnToolbar.id = 'toggle-export-toolbar';
  const updateToolbarLabel = () => {
    const visible = grid.configManager.get().toolbar?.visible === true;
    btnToolbar.textContent = `Header export: ${visible ? 'ON' : 'OFF'}`;
  };
  btnToolbar.addEventListener('click', () => {
    const visible = grid.configManager.get().toolbar?.visible === true;
    if (visible) {
      grid.hideToolbar?.();
    } else {
      grid.showToolbar?.();
    }
    updateToolbarLabel();
  });
  updateToolbarLabel();
  insertBeforeAnchor(btnToolbar);

  // 9) Group filter options: normalize & fields
  const normSelect = document.createElement('select');
  normSelect.id = 'group-filter-normalize';
  normSelect.innerHTML = `
    <option value="none">Filtre: normal</option>
    <option value="diacritics">Filtre: sans accents</option>
  `;
  const updateNormSelect = () => {
    const v = grid.configManager.get().grouping?.filterNormalize || 'none';
    normSelect.value = v;
  };
  normSelect.addEventListener('change', () => {
    grid.updateConfig({ grouping: { ...grid.configManager.get().grouping, filterNormalize: normSelect.value } });
  });
  updateNormSelect();
  insertBeforeAnchor(normSelect);

  const fieldsWrapper = document.createElement('div');
  fieldsWrapper.style.display = 'grid';
  fieldsWrapper.style.gridTemplateColumns = 'repeat(3, auto)';
  fieldsWrapper.style.gap = '6px 12px';
  const mkCheck = (id, label, value) => {
    const wrap = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = id;
    input.value = value;
    input.style.marginRight = '6px';
    wrap.appendChild(input);
    wrap.appendChild(document.createTextNode(label));
    return { wrap, input };
  };
  const c1 = mkCheck('gf-label', 'Filtrer label', 'label');
  const c2 = mkCheck('gf-value', 'Filtrer valeur', 'value');
  const c3 = mkCheck('gf-agg', 'Filtrer agrégats', 'aggregates');
  fieldsWrapper.appendChild(c1.wrap);
  fieldsWrapper.appendChild(c2.wrap);
  fieldsWrapper.appendChild(c3.wrap);
  const syncFields = () => {
    const fields = grid.configManager.get().grouping?.filterBy || ['label', 'value'];
    c1.input.checked = fields.includes('label');
    c2.input.checked = fields.includes('value');
    c3.input.checked = fields.includes('aggregates');
  };
  [c1.input, c2.input, c3.input].forEach((el) => {
    el.addEventListener('change', () => {
      const fields = [];
      if (c1.input.checked) fields.push('label');
      if (c2.input.checked) fields.push('value');
      if (c3.input.checked) fields.push('aggregates');
      grid.updateConfig({ grouping: { ...grid.configManager.get().grouping, filterBy: fields } });
    });
  });
  syncFields();
  insertBeforeAnchor(fieldsWrapper);
};

attachAdvancedGroupingControls();
