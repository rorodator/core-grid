/* eslint-disable no-console */
const grid = document.getElementById('edit-grid');

const rows = Array.from({ length: 200 }).map((_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  qty: (i % 7) + 1,
  price: Number((10 + Math.random() * 90).toFixed(2)),
  status: ['New', 'In Progress', 'Done'][i % 3],
  priority: ['Low', 'Medium', 'High'][i % 3],
  market: ['EURONEXT', 'NASDAQ', 'NYSE'][i % 3]
}));

const columns = [
  { field: 'name', headerName: 'Name', width: 200, editable: true, editor: 'text' },
  {
    field: 'qty',
    headerName: 'Qty',
    width: 100,
    editable: true,
    editor: 'text',
    editorParams: { textType: 'integer' },
    align: 'right'
  },
  {
    field: 'price',
    headerName: 'Price',
    width: 120,
    editable: true,
    editor: 'text',
    editorParams: { textType: 'number' },
    align: 'right'
  },
  { field: 'active', headerName: 'Active', width: 100, editable: true, editor: 'checkbox' },
  { field: 'startDate', headerName: 'Start', width: 180, editable: true, editor: 'date', editorParams: { format: 'DD/MM/YYYY', calendar: 'popup' }, filterType: 'date-range', align: 'center' },
  { field: 'updatedAt', headerName: 'Updated', width: 200, editable: true, editor: 'datetime', editorParams: { format: 'DD/MM/YYYY HH:mm' }, align: 'center' },
  { field: 'notes', headerName: 'Notes', width: 240, editable: true, editor: 'textarea', editorParams: { rows: 3 } },
  {
    field: 'status',
    headerName: 'Status',
    width: 140,
    editable: true,
    editor: 'select',
    editorParams: { options: ['New','In Progress','Done'] }
  },
  {
    field: 'priority',
    headerName: 'Priority',
    width: 140,
    editable: true,
    editor: 'select',
    editorParams: { options: ['Low','Medium','High'] }
  },
  {
    field: 'market',
    headerName: 'Market',
    width: 160,
    editable: true,
    editor: 'select',
    editorParams: { options: [{ value: 'EURONEXT', label: 'Euronext' }, { value: 'NASDAQ' }, { value: 'NYSE' }] }
  }
];

grid.setConfig({
  columns,
  data: rows,
  selection: { mode: 'multi', showCheckboxes: false, primaryKey: 'id' },
  edit: { enabled: true }
});

// Expose for console
window.grid = grid;

// Controls
const toggleEditBtn = document.getElementById('toggle-edit');
const registerPriorityBtn = document.getElementById('register-priority');
const setPriorityColBtn = document.getElementById('set-priority-column');
const exportCsvBtn = document.getElementById('export-csv');
const enterBehaviorSel = document.getElementById('enter-behavior');
const escBehaviorSel = document.getElementById('esc-behavior');

// Controlled mode toggle
(() => {
  const panel = document.querySelector('.panel .stack');
  if (!panel) return;
  const btn = document.createElement('button');
  btn.id = 'toggle-controlled-edit';
  btn.textContent = 'Mode contrôlé: OFF';
  panel.insertBefore(btn, exportCsvBtn);
})();
const toggleControlledBtn = document.getElementById('toggle-controlled-edit');

const refreshButtons = () => {
  const edit = grid.configManager.get().edit || {};
  toggleEditBtn.textContent = `Édition: ${edit.enabled !== false ? 'ON' : 'OFF'}`;
  if (toggleControlledBtn) toggleControlledBtn.textContent = `Mode contrôlé: ${edit.mode === 'controlled' ? 'ON' : 'OFF'}`;
  const post = edit.postEditNavigation || { enter: 'stay', esc: 'stay' };
  if (enterBehaviorSel) enterBehaviorSel.value = post.enter || 'stay';
  if (escBehaviorSel) escBehaviorSel.value = post.esc || 'stay';
};

if (toggleControlledBtn) {
  toggleControlledBtn.addEventListener('click', () => {
    const edit = grid.configManager.get().edit || {};
    const nextMode = edit.mode === 'controlled' ? 'managed' : 'controlled';
    grid.updateConfig({ edit: { ...edit, mode: nextMode } });
    refreshButtons();
  });
}

toggleEditBtn.addEventListener('click', () => {
  const edit = grid.configManager.get().edit || {};
  grid.updateConfig({ edit: { ...edit, enabled: !(edit.enabled !== false) } });
  refreshButtons();
});

registerPriorityBtn.addEventListener('click', () => {
  grid.registerEditor?.('priority', ({ value, commit, cancel }) => {
    const select = document.createElement('select');
    ['Low','Medium','High'].forEach(v => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v; select.appendChild(o);
    });
    select.value = value ?? 'Medium';
    select.addEventListener('change', () => commit({ value: select.value }));
    select.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancel();
      if (e.key === 'Enter') commit({ value: select.value });
      if (e.key === 'Tab') { e.preventDefault(); commit({ value: select.value, navigate: { tab: true, shift: e.shiftKey === true } }); }
    });
    setTimeout(() => select.focus(), 0);
    return select;
  });
  registerPriorityBtn.disabled = true;
});

setPriorityColBtn.addEventListener('click', () => {
  const cols = grid.configManager.getColumns().map((c) => (c.field === 'priority' ? { ...c, editor: 'priority' } : c));
  grid.setColumns(cols);
});

exportCsvBtn.addEventListener('click', () => {
  grid.export({ type: 'csv', scope: 'page' });
});

// Post-edit navigation selectors
if (enterBehaviorSel) {
  enterBehaviorSel.addEventListener('change', () => {
    const val = enterBehaviorSel.value === 'move' ? 'move' : 'stay';
    grid.setEditNavigation?.({ enter: val });
    refreshButtons();
  });
}
if (escBehaviorSel) {
  escBehaviorSel.addEventListener('change', () => {
    const val = escBehaviorSel.value === 'move' ? 'move' : 'stay';
    grid.setEditNavigation?.({ esc: val });
    refreshButtons();
  });
}

// Simulated async validation for controlled mode
const shouldReject = (field, value) => {
  // Example rule: reject if name === 'forbid' or qty < 0
  if (field === 'name' && String(value).toLowerCase() === 'forbid') return true;
  if (field === 'qty' && Number(value) < 0) return true;
  return false;
};

grid.addEventListener('cell-edit-request', (e) => {
  const { rowIndex, field, value, commit, reject } = e.detail;
  log('cell-edit-request', { rowIndex, field, value });
  setTimeout(() => {
    if (shouldReject(field, value)) {
      log('reject-edit', { field, value });
      reject && reject('Validation error');
      return;
    }
    log('commit-edit', { field, value });
    commit && commit();
  }, 300);
});

// Log events
const log = (label, detail = {}) => {
  const el = document.getElementById('edit-log');
  const line = document.createElement('div');
  line.textContent = `[${new Date().toLocaleTimeString()}] ${label} ${JSON.stringify(detail)}`;
  el.prepend(line);
  while (el.children.length > 60) el.removeChild(el.lastChild);
};
grid.addEventListener('cell-edit-start', (e) => log('cell-edit-start', e.detail));
grid.addEventListener('cell-edit-cancel', (e) => log('cell-edit-cancel', e.detail));
grid.addEventListener('cell-edited', (e) => log('cell-edited', e.detail));
grid.addEventListener('cell-edit-request', (e) => log('cell-edit-request', e.detail));

refreshButtons();


