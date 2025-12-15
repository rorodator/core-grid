const grid = document.getElementById('grid');

function randomWord(min = 3, max = 12) {
  const len = Math.floor(Math.random() * (max - min + 1)) + min;
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  let s = '';
  for (let i = 0; i < len; i += 1) s += letters[Math.floor(Math.random() * letters.length)];
  return s;
}

function makeRow(i) {
  const company = `${randomWord(5, 10)} ${randomWord(3, 7)} ${i}`;
  const country = ['FR','DE','ES','IT','NL','BE','US','UK','CH','SE'][i % 10];
  return {
    id: `row-${i}`,
    company,
    contact: `${randomWord(4, 8)}.${randomWord(5, 9)}@example.com`,
    country,
    price: Math.round(Math.random() * 100000) / 100,
    notes: Math.random() < 0.15 ? `${randomWord(8, 16)} ${randomWord(12, 20)} ${randomWord(8, 16)}` : randomWord(4, 10)
  };
}

function makeRows(from, count) {
  return Array.from({ length: count }, (_, k) => makeRow(from + k));
}

const columns = [
  { field: 'company', headerName: 'Entreprise' },
  { field: 'contact', headerName: 'Contact' },
  { field: 'country', headerName: 'Pays', width: 100, align: 'center' },
  { field: 'price', headerName: 'Prix', formatter: ({ value }) => value == null ? '' : `€ ${Number(value).toFixed(2)}` },
  { field: 'notes', headerName: 'Notes' }
];

customElements.whenDefined('core-grid').then(() => {
  grid.setConfig({
    columns,
    data: makeRows(0, 200),
    columnAutoResize: true,
    pagination: { enabled: false },
    infiniteScroll: { enabled: true, pageSize: 200, thresholdPx: 400 },
    selection: { mode: 'single', showCheckboxes: false },
    edit: { enabled: true }
  });
});

// Infinite scroll demo: respond to data-request by appending more rows
let maxRows = 5000; // stop after 5k to éviter une page infinie
grid.addEventListener('data-request', async (e) => {
  const { offset, limit } = e.detail;
  if (offset >= maxRows) {
    // rien à charger
    grid.appendRows([], { done: true });
    return;
  }
  // faux délai réseau
  await new Promise((r) => setTimeout(r, 250));
  const count = Math.min(limit, maxRows - offset);
  const rows = makeRows(offset, count);
  grid.appendRows(rows, { done: true });
});


