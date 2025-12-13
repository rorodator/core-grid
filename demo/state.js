const grid = document.getElementById('grid');
const saveBtn = document.getElementById('save');
const loadBtn = document.getElementById('load');
const resetBtn = document.getElementById('reset');
const showAllBtn = document.getElementById('show-all');
const stateEl = document.getElementById('state');

const STORAGE_KEY = 'demo:grid-state';

const sectors = ['Tech', 'Finance', 'Énergie', 'Santé'];
const countries = ['France', 'USA', 'Allemagne', 'Espagne', 'Japon'];
const currencies = ['EUR', 'USD', 'JPY', 'GBP'];

const generateRows = (size = 2500) => {
  return Array.from({ length: size }).map((_, i) => {
    const price = Number((Math.random() * 200).toFixed(2));
    const change = Number(((Math.random() - 0.5) * 4).toFixed(2));
    return {
      id: i + 1,
      symbol: `SYM${String(i + 1).padStart(3, '0')}`,
      name: `Entreprise ${i + 1}`,
      sector: sectors[i % sectors.length],
      country: countries[i % countries.length],
      currency: currencies[i % currencies.length],
      price,
      change,
      volume: Math.floor(Math.random() * 1_000_000),
      pe: Number((Math.random() * 30).toFixed(2)),
      high52: Number((price + Math.random() * 50).toFixed(2)),
      low52: Number(Math.max(price - Math.random() * 50, 0).toFixed(2))
    };
  });
};

const data = generateRows(5000);

const columns = [
  { field: 'symbol', headerName: 'Symbole', width: 120, pinned: 'left', filterable: true, enablePinning: false },
  { field: 'name', headerName: 'Nom', width: 220, filterable: true },
  { field: 'sector', headerName: 'Secteur', filterable: true, filterType: 'multi-select-advanced' },
  { field: 'country', headerName: 'Pays', width: 140, filterable: true, filterType: 'multi-checkbox', filterParams: { options: countries } },
  { field: 'currency', headerName: 'Devise', width: 120, filterable: true, filterType: 'options', filterParams: { options: currencies } },
  { field: 'price', headerName: 'Prix', formatter: ({ value }) => {
    // Afficher vide si la cellule est vide (ex: après un "couper")
    if (value === '' || value === null || value === undefined) return '';
    const n = Number(value);
    return Number.isFinite(n) ? `€${n.toFixed(2)}` : '';
  }, filterable: true, filterType: 'number-range' },
  { field: 'change', headerName: 'Variation', formatter: ({ value }) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    const sign = n > 0 ? '+' : '';
    return `${sign}${n.toFixed(2)}%`;
  }, filterable: true, filterType: 'number-range' },
  { field: 'volume', headerName: 'Volume', width: 160, formatter: ({ value }) => (value ?? 0).toLocaleString('fr-FR'), filterable: true, filterParams: { operator: 'greaterThan' } },
  { field: 'pe', headerName: 'P/E', width: 120, formatter: ({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(2) : '';
  } },
  { field: 'high52', headerName: 'Plus haut 52s', width: 160 },
  { field: 'low52', headerName: 'Plus bas 52s', width: 160 }
];

const __applyInitialConfig = () => {
  grid.setConfig({
    columns,
    data,
    state: {
      persist: true,
      key: 'demo:grid-state',
      debounceMs: 300,
      include: ['columns','sorting','filters','grouping','detail','pagination','selection'],
      storage: 'local'
    },
    selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'id' },
    pagination: { page: 1, pageSize: 50, totalRows: data.length },
    locale: 'fr',
    columnAutoResize: false,
    toolbar: { visible: false },
    diagnostics: { visible: true }
  });
  // Charger l'état si disponible
  grid.loadState?.({ key: 'demo:grid-state' });
};
if (typeof grid.setConfig === 'function') {
  __applyInitialConfig();
} else {
  customElements.whenDefined('core-grid').then(() => {
    setTimeout(__applyInitialConfig, 0);
  });
}

const refreshState = () => {
  try {
    const s = grid.getState?.();
    stateEl.textContent = JSON.stringify(s, null, 2);
  } catch (e) {
    stateEl.textContent = 'State indisponible';
  }
};
refreshState();
grid.addEventListener('selection-changed', refreshState);
grid.addEventListener('group-expandedkeys-change', refreshState);
grid.addEventListener('detail-openkeys-change', refreshState);

saveBtn.addEventListener('click', () => {
  grid.saveState?.({ key: STORAGE_KEY });
  alert('État sauvegardé');
});

loadBtn.addEventListener('click', () => {
  grid.loadState?.({ key: STORAGE_KEY });
  setTimeout(refreshState, 0);
});

resetBtn.addEventListener('click', () => {
  grid.setConfig({ columns, data });
  localStorage.removeItem(STORAGE_KEY);
  refreshState();
});

showAllBtn.addEventListener('click', () => {
  const fields = (grid.configManager.get().columns || []).map((c) => c.field);
  grid.showColumns(fields);
  // ensure immediate paint in case diff is noop for some columns
  grid.repaint?.();
  refreshState();
});

// A11y helpers
(() => {
  const focusBtn = document.getElementById('a11y-focus');
  const focusVisibleBtn = document.getElementById('a11y-focus-visible');
  const ariaLogBtn = document.getElementById('a11y-aria-log');
  if (focusBtn) {
    focusBtn.addEventListener('click', () => {
      const root = grid.shadowRoot;
      if (!root) return;
      // Prefer the first data cell (skip selection col) if available
      const dataCell = root.querySelector('.grid-rows .grid-row [data-colindex="2"]');
      // Fallbacks: selection checkbox → first cell → row
      const selCheckbox = root.querySelector('.grid-rows .grid-row .selection-checkbox');
      const firstCell = root.querySelector('.grid-rows .grid-row [data-colindex="1"]');
      const firstRow = root.querySelector('.grid-rows .grid-row');
      const target = dataCell || selCheckbox || firstCell || firstRow;
      if (!target) return;
      target.focus?.();
      target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  }
  if (focusVisibleBtn) {
    const STYLE_ID = 'a11y-focus-style';
    const setLabel = (on) => { try { focusVisibleBtn.textContent = on ? 'Focus visible: ON' : 'Focus visible: OFF'; } catch {} };
    setLabel(!!grid.shadowRoot?.getElementById?.(STYLE_ID));
    focusVisibleBtn.addEventListener('click', () => {
      const existing = grid.shadowRoot?.getElementById?.(STYLE_ID);
      if (existing) {
        existing.remove();
        setLabel(false);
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
      setLabel(true);
    });
  }
  if (ariaLogBtn) {
    ariaLogBtn.addEventListener('click', () => {
      const rows = grid.shadowRoot?.querySelector('.grid-rows');
      const meta = {
        role: rows?.getAttribute('role'),
        colCount: rows?.getAttribute('aria-colcount'),
        rowCount: rows?.getAttribute('aria-rowcount')
      };
      const firstRow = grid.shadowRoot?.querySelector('.grid-row');
      const sample = firstRow
        ? {
            rowRole: firstRow.getAttribute('role'),
            rowIndex: firstRow.getAttribute('aria-rowindex'),
            level: firstRow.getAttribute('aria-level'),
            expanded: firstRow.getAttribute('aria-expanded')
          }
        : null;
      // eslint-disable-next-line no-console
      console.log('[A11y]', meta, sample);
      alert('Voir la console (A11y)');
    });
  }
})();

window.grid = grid;

// Extra demo actions for Column Manager / API
(() => {
  const container = document.querySelector('.panel .actions');
  if (!container) return;
  const btnOpen = document.createElement('button');
  btnOpen.textContent = 'Ouvrir gestionnaire colonnes';
  btnOpen.addEventListener('click', () => grid.openColumnsManager());
  container.appendChild(btnOpen);

  const btnApiDemo = document.createElement('button');
  btnApiDemo.textContent = 'Démo API: cacher "Devise" et pinner "Prix" à droite';
  btnApiDemo.addEventListener('click', () => {
    grid.hideColumns(['currency']);
    grid.pinColumns(['price'], 'right');
    refreshState();
  });
  container.appendChild(btnApiDemo);
})();

// Désactiver Ctrl/Cmd+Z/Y quand on clique hors de la grille; réactiver quand la grille reprend le focus
(() => {
  const enableHotkeys = (on) => grid.setUndoHotkeys?.(!!on);
  document.addEventListener('mousedown', (e) => {
    const root = grid.shadowRoot;
    const inside = root && e.composedPath().some((n) => n === grid || (n instanceof Node && root.contains(n)));
    enableHotkeys(inside);
  }, true);
  // Réactive automatiquement quand un élément de la grille prend le focus
  grid.shadowRoot?.addEventListener('focusin', () => enableHotkeys(true), true);
})();

