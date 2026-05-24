/* eslint-disable no-console */
// Master/Detail demo (Step 1) with light theme and caret toggle

const log = (message, meta) => {
  const el = document.getElementById('md-log');
  const line = document.createElement('div');
  const time = new Date().toLocaleTimeString();
  line.textContent = `[${time}] ${message}${meta ? ` ${JSON.stringify(meta)}` : ''}`;
  el.prepend(line);
};

const mkRows = (count = 300) => {
  const sectors = ['Finance', 'Tech', 'Energy', 'Health', 'Utilities', 'Industrial'];
  const countries = ['France', 'Germany', 'Italy', 'Spain', 'USA', 'UK'];
  const currencies = ['EUR', 'USD', 'GBP'];
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    rows.push({
      id: i + 1,
      name: `Company ${i + 1}`,
      sector: sectors[i % sectors.length],
      country: countries[i % countries.length],
      currency: currencies[i % currencies.length],
      price: Math.round((50 + Math.random() * 100) * 100) / 100,
      volume: Math.floor(1000 + Math.random() * 100000),
      beta: Math.round((0.5 + Math.random() * 1.5) * 100) / 100
    });
  }
  return rows;
};

const columns = [
  { field: 'name', headerName: 'Name', width: 180 },
  { field: 'sector', headerName: 'Sector', width: 120, groupable: true },
  { field: 'country', headerName: 'Country', width: 120, groupable: true },
  { field: 'currency', headerName: 'Currency', width: 100 },
  { field: 'price', headerName: 'Price', width: 100 },
  { field: 'volume', headerName: 'Volume', width: 120 },
  { field: 'beta', headerName: 'Beta', width: 100 }
];

const detailRenderer = ({ row, rowIndex, container }) => {
  // Example: card with key metrics + variable-height content (depends on rowIndex)
  const el = document.createElement('div');
  el.className = 'detail-card';
  const headerHtml = `
    <strong>${row.name}</strong><br/>
    Sector: ${row.sector} – Country: ${row.country} – Currency: ${row.currency}<br/>
    Price: ${row.price} – Volume: ${row.volume.toLocaleString('en-US')} – Beta: ${row.beta}
  `;
  // Deterministic variability for testing 'auto' heights
  const lines = 1 + ((rowIndex ?? row.id ?? 0) % 5); // 1..5 paragraphs
  const paragraphs = Array.from({ length: lines })
    .map((_, i) => `<p style="margin: 6px 0 0 0; line-height: 1.35;">Lorem ipsum dolor sit amet (#${i + 1}).</p>`)
    .join('');
  el.innerHTML = `${headerHtml}${paragraphs}`;
  container.appendChild(el);
  return el;
};

// Async renderer (Promise) with simulated delay and same content
const asyncDetailRenderer = ({ row, rowIndex }) => new Promise((resolve) => {
  const delay = 150 + ((rowIndex % 5) * 120); // 150..630ms
  setTimeout(() => {
    const lines = 1 + ((rowIndex ?? row.id ?? 0) % 5);
    const content = [
      `<strong>${row.name}</strong><br/>`,
      `Sector: ${row.sector} – Country: ${row.country} – Currency: ${row.currency}<br/>`,
      `Price: ${row.price} – Volume: ${row.volume.toLocaleString('en-US')} – Beta: ${row.beta}`
    ].join('');
    const paras = Array.from({ length: lines })
      .map((_, i) => `<p style="margin: 6px 0 0 0; line-height: 1.35;">Async lorem ipsum (#${i + 1}).</p>`)
      .join('');
    resolve(`<div class="detail-card">${content}${paras}</div>`);
  }, delay);
});

let useAsyncRenderer = false;

const grid = document.getElementById('md-grid');
grid.setConfig({
  columns,
  data: mkRows(300),
  pagination: { enabled: false, pageSize: 50 },
  // Light theme tokens
  theme: {
    '--core-grid-bg': '#ffffff',
    '--core-grid-header-bg': '#f7f8fa',
    '--core-grid-header-color': '#0e1116',
    '--core-grid-row-bg': '#ffffff',
    '--core-grid-row-alt-bg': '#fafbfc',
    '--core-grid-row-hover-bg': '#f2f4f7',
    '--core-grid-row-selected-bg': '#e6f7f1',
    '--core-grid-border-color': '#e5e7eb',
    '--core-grid-filter-bg': '#ffffff',
    '--core-grid-filter-color': '#0e1116',
    '--core-grid-filter-border': '#e5e7eb',
    '--core-grid-accent': '#0ea5e9',
    '--core-grid-group-caret-color': '#0e1116',
    '--core-grid-group-label-color': '#0e1116',
    '--core-grid-group-panel-bg': '#ffffff',
    '--core-grid-group-panel-border': '#e5e7eb',
    '--core-grid-group-dropzone-border': '#e5e7eb',
    '--core-grid-group-placeholder-color': '#64748b',
    '--core-grid-group-chip-border': '#e5e7eb',
    '--core-grid-group-chip-color': '#0e1116',
    // Detail tokens
    '--core-grid-detail-bg': '#f8fafc',
    '--core-grid-detail-border': '#e2e8f0',
    '--core-grid-detail-radius': '8px',
    '--core-grid-detail-padding': '12px',
    '--core-grid-detail-skeleton-color': '#e5e7eb',
    '--core-grid-detail-skeleton-radius': '6px'
  },
  detail: {
    enabled: false,
    rowHeight: 'auto',
    openOnRowClick: false,
    showCaret: false,
    renderer: detailRenderer,
    density: 'normal'
  }
});

// Controls
const toggleDetailBtn = document.getElementById('toggle-detail');
const openFirstBtn = document.getElementById('open-first');
const closeAllBtn = document.getElementById('close-all');
const toggleOpenOnClickBtn = document.getElementById('toggle-openOnClick');
const toggleCaretBtn = document.getElementById('toggle-caret');

// Add toggles for singleOpen and persistent (if not present)
(() => {
  const panel = document.querySelector('.panel');
  if (!panel) return;
  const logs = document.getElementById('md-log');
  if (!document.getElementById('toggle-singleOpen')) {
    const btn = document.createElement('button');
    btn.id = 'toggle-singleOpen';
    btn.textContent = 'Single open: OFF';
    panel.insertBefore(btn, logs);
  }
  if (!document.getElementById('toggle-persistent')) {
    const btn = document.createElement('button');
    btn.id = 'toggle-persistent';
    btn.textContent = 'Persistent: OFF';
    panel.insertBefore(btn, logs);
  }
  // Row selection toggle (checkbox per row)
  if (!document.getElementById('toggle-row-checkboxes')) {
    const btn = document.createElement('button');
    btn.id = 'toggle-row-checkboxes';
    btn.textContent = 'Row checkboxes: OFF';
    panel.insertBefore(btn, logs);
  }
})();

// Add toggles for animation and caretColumn
(() => {
  const panel = document.querySelector('.panel');
  if (!panel) return;
  const btnAnim = document.createElement('button');
  btnAnim.id = 'toggle-detail-anim';
  btnAnim.textContent = 'Detail animation: ON';
  panel.insertBefore(btnAnim, document.getElementById('md-log'));
  const btnCaretCol = document.createElement('button');
  btnCaretCol.id = 'toggle-detail-caretcol';
  btnCaretCol.textContent = 'Caret column: OFF';
  panel.insertBefore(btnCaretCol, document.getElementById('md-log'));
  const btnAsync = document.createElement('button');
  btnAsync.id = 'toggle-detail-async';
  btnAsync.textContent = 'Async renderer: OFF';
  panel.insertBefore(btnAsync, document.getElementById('md-log'));
  const densitySelect = document.createElement('select');
  densitySelect.id = 'detail-density';
  densitySelect.innerHTML = `
    <option value="compact">Detail density: compact</option>
    <option value="normal" selected>Detail density: normal</option>
    <option value="relaxed">Detail density: relaxed</option>
  `;
  panel.insertBefore(densitySelect, document.getElementById('md-log'));
})();

const toggleSingleBtn = document.getElementById('toggle-singleOpen');
const togglePersistBtn = document.getElementById('toggle-persistent');
const toggleRowCheckboxBtn = document.getElementById('toggle-row-checkboxes');
const toggleAnimBtn = document.getElementById('toggle-detail-anim');
const toggleCaretColBtn = document.getElementById('toggle-detail-caretcol');
const toggleAsyncBtn = document.getElementById('toggle-detail-async');
const densitySelect = document.getElementById('detail-density');

const refreshButtons = () => {
  const detail = grid.configManager.get().detail || {};
  toggleDetailBtn.textContent = `Detail: ${detail.enabled ? 'ON' : 'OFF'}`;
  toggleOpenOnClickBtn.textContent = `Open on row click: ${detail.openOnRowClick ? 'ON' : 'OFF'}`;
  toggleCaretBtn.textContent = `Caret: ${detail.showCaret ? 'ON' : 'OFF'}`;
  if (toggleSingleBtn) toggleSingleBtn.textContent = `Single open: ${detail.singleOpen ? 'ON' : 'OFF'}`;
  if (togglePersistBtn) togglePersistBtn.textContent = `Persistent: ${detail.persistent ? 'ON' : 'OFF'}`;
  if (toggleAnimBtn) toggleAnimBtn.textContent = `Detail animation: ${detail.animated !== false ? 'ON' : 'OFF'}`;
  if (toggleCaretColBtn) toggleCaretColBtn.textContent = `Caret column: ${detail.caretColumn ? 'ON' : 'OFF'}`;
  if (toggleAsyncBtn) toggleAsyncBtn.textContent = `Async renderer: ${useAsyncRenderer ? 'ON' : 'OFF'}`;
  if (densitySelect) densitySelect.value = detail.density || 'normal';
};

toggleDetailBtn.addEventListener('click', () => {
  const detail = grid.configManager.get().detail || {};
  grid.updateConfig({ detail: { ...detail, enabled: !detail.enabled } });
  refreshButtons();
});

toggleOpenOnClickBtn.addEventListener('click', () => {
  const detail = grid.configManager.get().detail || {};
  grid.updateConfig({ detail: { ...detail, openOnRowClick: !detail.openOnRowClick } });
  refreshButtons();
});

toggleCaretBtn.addEventListener('click', () => {
  const detail = grid.configManager.get().detail || {};
  grid.updateConfig({ detail: { ...detail, showCaret: !detail.showCaret } });
  refreshButtons();
});

if (toggleSingleBtn) {
  toggleSingleBtn.addEventListener('click', () => {
    const detail = grid.configManager.get().detail || {};
    grid.updateConfig({ detail: { ...detail, singleOpen: !detail.singleOpen } });
    refreshButtons();
  });
}

if (toggleAnimBtn) {
  toggleAnimBtn.addEventListener('click', () => {
    const detail = grid.configManager.get().detail || {};
    const next = !(detail.animated === false);
    grid.updateConfig({ detail: { ...detail, animated: next ? false : true } });
    refreshButtons();
  });
}

if (toggleCaretColBtn) {
  toggleCaretColBtn.addEventListener('click', () => {
    const detail = grid.configManager.get().detail || {};
    grid.updateConfig({ detail: { ...detail, caretColumn: !detail.caretColumn } });
    refreshButtons();
  });
}

if (toggleAsyncBtn) {
  toggleAsyncBtn.addEventListener('click', () => {
    useAsyncRenderer = !useAsyncRenderer;
    const detail = grid.configManager.get().detail || {};
    grid.setDetailRenderer?.(useAsyncRenderer ? asyncDetailRenderer : detailRenderer);
    refreshButtons();
  });
}

if (densitySelect) {
  densitySelect.addEventListener('change', () => {
    const detail = grid.configManager.get().detail || {};
    grid.updateConfig({ detail: { ...detail, density: densitySelect.value } });
    refreshButtons();
  });
}

if (toggleRowCheckboxBtn) {
  toggleRowCheckboxBtn.addEventListener('click', () => {
    const sel = grid.configManager.get().selection || {};
    grid.updateConfig({ selection: { ...sel, mode: 'multi', showCheckboxes: !sel.showCheckboxes } });
    refreshButtons();
  });
}

// Persistence: flags + openKeys
const MD_PERSIST = 'demo:md-persistent';
const MD_OPEN_KEYS = 'demo:md-openKeys';

// Restore persistence and openKeys on load
(() => {
  const persistent = localStorage.getItem(MD_PERSIST) === '1';
  let openKeys = [];
  try { openKeys = JSON.parse(localStorage.getItem(MD_OPEN_KEYS) || '[]'); } catch {}
  if (!persistent) return;
  const restore = () => {
    const detail = grid.configManager.get().detail || {};
    grid.updateConfig({ detail: { ...detail, persistent: true, enabled: true, openKeys } });
    // refresh labels after applying
    try { refreshButtons(); } catch {}
  };
  // If grid already ready, apply immediately; else wait for event
  if (grid && typeof grid.addEventListener === 'function') {
    let applied = false;
    const onReady = () => { if (!applied) { applied = true; restore(); } };
    grid.addEventListener('grid-ready', onReady, { once: true });
    // Fallback if event already fired
    setTimeout(() => { if (!applied) restore(); }, 0);
  } else {
    // Last resort
    setTimeout(restore, 0);
  }
})();

// Save openKeys when they change (only if persistent)
const saveOpenKeys = () => {
  const detail = grid.configManager.get().detail || {};
  if (detail.persistent) {
    // Compute current open keys directly from grid state
    const rows = (grid.dataController?.getRows?.() || []).filter((r) => r && !r.__group);
    const openKeysNow = rows
      .map((r) => grid.selectionController?.getKey?.(r))
      .filter((k) => k !== undefined && k !== null && grid.isDetailOpen?.(k));
    localStorage.setItem(MD_OPEN_KEYS, JSON.stringify(openKeysNow));
  }
};

if (togglePersistBtn) {
  togglePersistBtn.addEventListener('click', () => {
    const detail = grid.configManager.get().detail || {};
    const nextPersistent = !detail.persistent;
    grid.updateConfig({ detail: { ...detail, persistent: nextPersistent } });
    // Save flag
    localStorage.setItem(MD_PERSIST, nextPersistent ? '1' : '0');
    // If turning on, save current openKeys immediately
    if (nextPersistent) {
      localStorage.setItem(MD_OPEN_KEYS, JSON.stringify(detail.openKeys || []));
    }
    refreshButtons();
  });
}

openFirstBtn.addEventListener('click', () => {
  const row = grid.dataController?.getRow?.(0);
  if (!row) return;
  const key = grid.selectionController?.getKey?.(row);
  grid.openRowDetail?.(key, row, 0);
  log('Requested openRowDetail', { key });
});

closeAllBtn.addEventListener('click', () => {
  grid.closeAllDetails?.();
  log('Requested closeAllDetails');
});

grid.addEventListener('detail-open', (e) => log('detail-open', e.detail));
grid.addEventListener('detail-close', (e) => log('detail-close', e.detail));
grid.addEventListener('detail-rendered', (e) => log('detail-rendered', e.detail));
grid.addEventListener('detail-resize', (e) => log('detail-resize', e.detail));
// Persist from explicit openKeys-change event as well (more robust)
grid.addEventListener('detail-openkeys-change', (e) => {
  const detail = grid.configManager.get().detail || {};
  if (detail.persistent) {
    try { localStorage.setItem(MD_OPEN_KEYS, JSON.stringify(e.detail?.openKeys || [])); } catch {}
  }
});

refreshButtons();


