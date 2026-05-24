/**
 * Shared utilities for the static MyGRID documentation site.
 */

export const DOC_NAV = [
  {
    title: 'Introduction',
    items: [
      { href: '../index.html', label: 'Home', page: 'index' },
      { href: '../getting-started.html', label: 'Getting started', page: 'getting-started' }
    ]
  },
  {
    title: 'Concepts',
    items: [
      { href: '../concepts/vision.html', label: 'Vision & goals', page: 'concepts/vision' },
      { href: '../concepts/architecture.html', label: 'Architecture', page: 'concepts/architecture' },
      { href: '../concepts/managed-controlled.html', label: 'Managed vs controlled', page: 'concepts/managed-controlled' }
    ]
  },
  {
    title: 'Features',
    items: [
      { href: '../features/columns.html', label: 'Columns & formatting', page: 'features/columns' },
      { href: '../features/sorting.html', label: 'Sorting', page: 'features/sorting' },
      { href: '../features/filtering.html', label: 'Filtering', page: 'features/filtering' },
      { href: '../features/pagination.html', label: 'Pagination & virtual scroll', page: 'features/pagination' },
      { href: '../features/infinite-scroll.html', label: 'Infinite scroll', page: 'features/infinite-scroll' },
      { href: '../features/selection.html', label: 'Selection', page: 'features/selection' },
      { href: '../features/clipboard.html', label: 'Clipboard & CSV paste', page: 'features/clipboard' },
      { href: '../features/pinning.html', label: 'Pinning & sizing', page: 'features/pinning' },
      { href: '../features/grouping.html', label: 'Grouping & aggregates', page: 'features/grouping' },
      { href: '../features/master-detail.html', label: 'Master / detail', page: 'features/master-detail' },
      { href: '../features/editing.html', label: 'Inline editing', page: 'features/editing' },
      { href: '../features/export.html', label: 'Export CSV / XLS', page: 'features/export' },
      { href: '../features/summary.html', label: 'Footer summary', page: 'features/summary' },
      { href: '../features/themes-i18n.html', label: 'Themes & i18n', page: 'features/themes-i18n' },
      { href: '../features/state.html', label: 'State persistence', page: 'features/state' }
    ]
  },
  {
    title: 'Reference',
    items: [
      { href: '../api/overview.html', label: 'API overview', page: 'api/overview' },
      { href: '../api/events.html', label: 'Events', page: 'api/events' },
      { href: '../reference/jsdoc.html', label: 'JSDoc (HTML)', page: 'reference/jsdoc' }
    ]
  }
];

const STORAGE_THEME = 'mygrid-doc-theme';
const STORAGE_LOCALE = 'mygrid-doc-locale';
/** Default row count for doc demos — enough to force vertical virtual scroll. */
export const DOC_ROW_COUNT = 200;

/** @type {Set<HTMLElement>} */
const registeredGrids = new Set();

/** Deterministic pseudo-random in [0, 1) for stable demo data. */
function seeded(index, salt = 0) {
  const x = Math.sin((index + 1) * 9301 + salt * 49297) * 49297;
  return x - Math.floor(x);
}

/** @returns {string} */
export function getDocTheme() {
  return localStorage.getItem(STORAGE_THEME) || 'light';
}

/** @returns {string} */
export function getDocLocale() {
  return localStorage.getItem(STORAGE_LOCALE) || 'en';
}

/**
 * Registers a grid for global theme/locale updates.
 * @param {HTMLElement} grid
 */
export function registerDocGrid(grid) {
  if (grid) registeredGrids.add(grid);
}

/** Applies theme preset and locale to all registered grids. */
export function applyDocPreferences() {
  const theme = getDocTheme();
  const locale = getDocLocale();
  registeredGrids.forEach((grid) => {
    grid.setThemePreset?.(theme);
    grid.setLanguage?.(locale);
  });
}

/**
 * Initializes sidebar, header controls and page chrome.
 * @param {{ title: string, page: string }} options
 */
export function initDocPage({ title, page }) {
  document.title = `${title} — MyGRID`;

  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="doc-brand">
        <a href="${resolveHref(page, '../index.html')}">MyGRID</a>
        <p>High-performance financial data grid</p>
      </div>
      <nav class="doc-nav">${DOC_NAV.map((section) => `
        <section>
          <h4>${section.title}</h4>
          ${section.items.map((item) => `
            <a href="${resolveHref(page, item.href)}" class="${item.page === page ? 'active' : ''}">${item.label}</a>
          `).join('')}
        </section>
      `).join('')}</nav>
    `;
  }

  const header = document.getElementById('header');
  if (header) {
    header.innerHTML = `
      <h1>${title}</h1>
      <div class="doc-controls">
        <label>Grid theme
          <select id="doc-theme-select" aria-label="Grid theme">
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="bnp">BNP</option>
          </select>
        </label>
        <label>Language
          <select id="doc-locale-select" aria-label="Grid language">
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
      </div>
    `;
    const themeSelect = document.getElementById('doc-theme-select');
    const localeSelect = document.getElementById('doc-locale-select');
    themeSelect.value = getDocTheme();
    localeSelect.value = getDocLocale();
    themeSelect.addEventListener('change', () => {
      localStorage.setItem(STORAGE_THEME, themeSelect.value);
      applyDocPreferences();
    });
    localeSelect.addEventListener('change', () => {
      localStorage.setItem(STORAGE_LOCALE, localeSelect.value);
      applyDocPreferences();
    });
  }
}

/**
 * Resolves relative href from current page depth.
 * @param {string} page
 * @param {string} href
 */
function resolveHref(page, href) {
  if (page === 'index' || page === 'getting-started') {
    return href.replace('../', page === 'index' ? '' : '');
  }
  return href;
}

/**
 * Sensible defaults for every doc playground grid.
 * @returns {object}
 */
export function docGridDefaults() {
  return {
    pagination: false,
    columnAutoResize: false,
    columns: sampleColumns(),
    data: sampleRows(DOC_ROW_COUNT)
  };
}

/**
 * Estimates a column width that fits the header label plus header affordances.
 * @param {string} headerName
 * @param {{ filterable?: boolean, reserveFilter?: boolean, min?: number, dataChars?: number }} [opts]
 * @returns {number}
 */
function columnWidthForDemo(headerName, { filterable = false, reserveFilter = false, min = 72, dataChars = 0 } = {}) {
  const labelChars = Math.max(headerName.length, dataChars);
  const labelPx = Math.ceil(labelChars * 7.6);
  const chrome = 52 + ((filterable || reserveFilter) ? 30 : 0);
  return Math.max(min, labelPx + chrome);
}

/**
 * Sample portfolio rows for live demos.
 * @param {number} [count]
 * @param {number} [startIndex] — row index offset (names/symbols continue from startIndex + 1)
 */
export function sampleRows(count = DOC_ROW_COUNT, startIndex = 0) {
  const sectors = ['Tech', 'Finance', 'Energy', 'Health', 'Industrial', 'Luxury'];
  const countries = ['FR', 'US', 'DE', 'GB', 'JP', 'CH'];
  const exchanges = ['EPA', 'NASDAQ', 'NYSE', 'XETRA', 'LSE', 'TSE'];
  const currencies = ['EUR', 'USD', 'GBP', 'CHF'];
  const ratings = ['AAA', 'AA', 'A', 'BBB', 'BB'];
  const analysts = ['Goldman', 'JPMorgan', 'BNP Paribas', 'Barclays', 'UBS'];

  return Array.from({ length: count }).map((_, i) => {
    const idx = startIndex + i;
    const price = Number((20 + seeded(idx, 1) * 480).toFixed(2));
    const change = Number(((seeded(idx, 2) - 0.5) * 8).toFixed(2));
    return {
      id: idx + 1,
      symbol: `SYM${String(idx + 1).padStart(3, '0')}`,
      name: `Company ${idx + 1}`,
      sector: sectors[idx % sectors.length],
      country: countries[idx % countries.length],
      exchange: exchanges[idx % exchanges.length],
      currency: currencies[idx % currencies.length],
      price,
      change,
      volume: Math.floor(seeded(idx, 3) * 900000) + 10000,
      marketCap: Math.floor(seeded(idx, 4) * 90000000000) + 500000000,
      beta: Number((0.5 + seeded(idx, 5) * 1.8).toFixed(2)),
      peRatio: Number((8 + seeded(idx, 6) * 35).toFixed(1)),
      dividend: Number((seeded(idx, 7) * 4.5).toFixed(2)),
      rating: ratings[idx % ratings.length],
      analyst: analysts[idx % analysts.length],
      week52High: Number((price * (1 + seeded(idx, 8) * 0.35)).toFixed(2)),
      week52Low: Number((price * (1 - seeded(idx, 9) * 0.25)).toFixed(2))
    };
  });
}

/** Standard demo columns — widths sized for readable headers. */
export function sampleColumns() {
  const money = ({ value }) => `€${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const pct = ({ value }) => `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(2)}%`;
  const num = ({ value }) => Number(value).toLocaleString('en-US');

  return [
    { field: 'symbol', headerName: 'Symbol', width: columnWidthForDemo('Symbol', { min: 96 }), pinned: 'left' },
    { field: 'name', headerName: 'Name', width: columnWidthForDemo('Name', { dataChars: 16, min: 148 }) },
    { field: 'sector', headerName: 'Sector', width: columnWidthForDemo('Sector', { filterable: true, min: 108 }), filterable: true, filterType: 'options' },
    { field: 'country', headerName: 'Country', width: columnWidthForDemo('Country', { reserveFilter: true, min: 88 }) },
    { field: 'exchange', headerName: 'Exchange', width: columnWidthForDemo('Exchange', { dataChars: 6, min: 88 }) },
    { field: 'currency', headerName: 'Currency', width: columnWidthForDemo('Currency', { min: 88 }) },
    { field: 'price', headerName: 'Price', width: columnWidthForDemo('Price', { reserveFilter: true, dataChars: 12, min: 108 }), formatter: money },
    { field: 'change', headerName: 'Chg %', width: columnWidthForDemo('Chg %', { dataChars: 8, min: 92 }), formatter: pct },
    { field: 'volume', headerName: 'Volume', width: columnWidthForDemo('Volume', { dataChars: 11, min: 112 }), formatter: num },
    { field: 'marketCap', headerName: 'Market cap', width: columnWidthForDemo('Market cap', { dataChars: 18, min: 168 }), formatter: money },
    { field: 'beta', headerName: 'Beta', width: columnWidthForDemo('Beta', { min: 80 }) },
    { field: 'peRatio', headerName: 'P/E', width: columnWidthForDemo('P/E', { min: 76 }) },
    { field: 'dividend', headerName: 'Div %', width: columnWidthForDemo('Div %', { min: 92 }), formatter: pct },
    { field: 'rating', headerName: 'Rating', width: columnWidthForDemo('Rating', { reserveFilter: true, min: 100 }) },
    { field: 'analyst', headerName: 'Analyst', width: columnWidthForDemo('Analyst', { dataChars: 12, min: 132 }) },
    { field: 'week52High', headerName: '52w high', width: columnWidthForDemo('52w high', { dataChars: 14, min: 148 }), formatter: money },
    { field: 'week52Low', headerName: '52w low', width: columnWidthForDemo('52w low', { dataChars: 14, min: 144 }), formatter: money }
  ];
}

/**
 * Scrolls to a row and activates a cell (for clipboard / paste demos).
 * @param {HTMLElement} grid
 * @param {number} rowIndex — 0-based data row index
 * @param {string} field
 * @returns {Promise<string>}
 */
export async function focusGridCell(grid, rowIndex, field) {
  const scroll = grid.shadowRoot?.querySelector('.grid-scroll');
  if (!scroll) return 'Could not find scroll container';
  const cfg = grid.configManager.get();
  const rowHeight = cfg.rowHeight || 36;
  scroll.scrollTop = Math.max(0, rowIndex * rowHeight - rowHeight);
  scroll.dispatchEvent(new Event('scroll', { bubbles: true }));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const ordered = cfg.columns || [];
  let colIndex = 1;
  if (cfg.selection?.mode === 'multi' && cfg.selection?.showCheckboxes) colIndex += 1;
  if (cfg.detail?.enabled && cfg.detail?.caretColumn) colIndex += 1;
  const fieldIdx = ordered.findIndex((c) => c.field === field);
  if (fieldIdx < 0) return `Unknown field: ${field}`;
  colIndex += fieldIdx;
  const row = grid.shadowRoot.querySelector(`.grid-row[aria-rowindex="${rowIndex + 1}"]`);
  const cell = row?.querySelector(`.grid-cell[aria-colindex="${colIndex}"]`);
  if (!cell) return `Cell not visible — try scrolling near row ${rowIndex + 1}`;
  cell.click();
  grid.focus?.();
  return `Active cell: row ${rowIndex + 1}, column "${field}" — use Ctrl+C / Ctrl+V (Cmd on Mac)`;
}

/**
 * Mounts a grid in a playground container with doc defaults.
 * @param {string} id
 * @param {object} config
 * @returns {HTMLElement|null}
 */
export function mountGrid(id, config = {}) {
  const el = document.getElementById(id);
  if (!el) return null;
  el.setConfig({
    locale: getDocLocale(),
    ...docGridDefaults(),
    ...config
  });
  registerDocGrid(el);
  applyDocPreferences();
  return el;
}

/**
 * Renders interactive demo action buttons above the playground.
 * @param {Array<{ label: string, onClick: () => (void|string|Promise<void|string>) }>} actions
 */
export function renderDemoActions(actions) {
  const bar = document.getElementById('demo-actions');
  if (!bar) return;
  bar.innerHTML = actions.map((action, index) =>
    `<button type="button" class="doc-demo-btn" data-action="${index}">${escapeHtml(action.label)}</button>`
  ).join('');
  actions.forEach((action, index) => {
    bar.querySelector(`[data-action="${index}"]`).addEventListener('click', async () => {
      const result = await action.onClick();
      if (typeof result === 'string') setDemoStatus(result);
    });
  });
}

/**
 * Updates the status line under the playground.
 * @param {string} text
 */
export function setDemoStatus(text) {
  const el = document.getElementById('demo-status');
  if (el) el.textContent = text;
}

/**
 * Renders paired config/API code blocks.
 * @param {string} configCode
 * @param {string} apiCode
 */
export function renderCodeBlocks(configCode, apiCode) {
  const root = document.getElementById('code-blocks');
  if (!root) return;
  root.innerHTML = `
    <div class="doc-api-row">
      <div class="doc-code">
        <div class="doc-code-header">Declaration (setConfig)</div>
        <pre>${escapeHtml(configCode.trim())}</pre>
      </div>
      <div class="doc-code">
        <div class="doc-code-header">Runtime API</div>
        <pre>${escapeHtml(apiCode.trim())}</pre>
      </div>
    </div>
  `;
}

/** @param {string} text */
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
