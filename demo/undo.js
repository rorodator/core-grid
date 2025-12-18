/* eslint-disable no-console */
const grid = document.getElementById('undo-grid');

const rows = Array.from({ length: 50 }).map((_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  qty: (i % 7) + 1,
  price: Number((10 + Math.random() * 90).toFixed(2)),
  startDate: '12/12/2024',
  updatedAt: '12/12/2024 09:30'
}));

const columns = [
  { field: 'name', headerName: 'Name', width: 180, editable: true, editor: 'text' },
  { field: 'qty', headerName: 'Qty', width: 100, editable: true, editor: 'text', editorParams: { textType: 'integer' }, align: 'right' },
  { field: 'price', headerName: 'Price', width: 120, editable: true, editor: 'text', editorParams: { textType: 'number' }, align: 'right' },
  { field: 'startDate', headerName: 'Start', width: 160, editable: true, editor: 'date', editorParams: { format: 'DD/MM/YYYY', calendar: 'popup' }, align: 'center' },
  { field: 'updatedAt', headerName: 'Updated', width: 200, editable: true, editor: 'datetime', editorParams: { format: 'DD/MM/YYYY HH:mm' }, align: 'center' }
];

grid.setConfig({
  columns,
  data: rows,
  selection: { mode: 'single', primaryKey: 'id' },
  edit: {
    enabled: true,
    mode: 'managed',
    postEditNavigation: { enter: 'stay', esc: 'stay' },
    undo: { enabled: true, maxDepth: 200 }
  }
});

const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');

const refreshButtons = () => {
  undoBtn.disabled = !grid.canUndo?.();
  redoBtn.disabled = !grid.canRedo?.();
};

undoBtn.addEventListener('click', () => { grid.undo?.(); refreshButtons(); });
redoBtn.addEventListener('click', () => { grid.redo?.(); refreshButtons(); });

grid.addEventListener('cell-edited', refreshButtons);

// expose for console
window.grid = grid;
refreshButtons();





