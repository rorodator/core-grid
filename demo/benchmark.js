const grid = document.getElementById('grid');
const runBtn = document.getElementById('run');
const sizeInput = document.getElementById('size');
const logEl = document.getElementById('log');

const columns = [
  { field: 'symbol', headerName: 'Symbole', width: 120 },
  { field: 'price', headerName: 'Prix', width: 100, summary: 'avg' },
  { field: 'volume', headerName: 'Volume', width: 140, summary: 'sum' }
];

const buildRows = (size) =>
  Array.from({ length: size }).map((_, index) => ({
    id: index + 1,
    symbol: `SYM${index}`,
    price: Number((Math.random() * 200).toFixed(2)),
    volume: Math.floor(Math.random() * 1_000_000)
  }));

const log = (message) => {
  logEl.textContent = `${logEl.textContent}${message}\n`;
};

runBtn.addEventListener('click', () => {
  const size = Math.max(1000, Number(sizeInput.value) || 100000);
  logEl.textContent = '';
  const rows = buildRows(size);
  const t0 = performance.now();
  grid.setConfig({
    columns,
    data: rows,
    pagination: false,
    featureColumns: { rowNumbers: { enabled: true } },
    summary: { enabled: true },
    selection: { mode: 'multi', showCheckboxes: true, primaryKey: 'id', rubberBand: true },
    diagnostics: { visible: true }
  });
  const t1 = performance.now();
  log(`setConfig(${size.toLocaleString()} rows): ${(t1 - t0).toFixed(1)} ms`);
  requestAnimationFrame(() => {
    const t2 = performance.now();
    grid.repaint();
    const t3 = performance.now();
    log(`repaint(): ${(t3 - t2).toFixed(1)} ms`);
    log(`total: ${(t3 - t0).toFixed(1)} ms`);
  });
});
