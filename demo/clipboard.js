const grid = document.getElementById('grid');

const rows = Array.from({ length: 200 }, (_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  qty: (i % 7) + 1,
  price: Number((Math.random() * 100).toFixed(2)),
  startDate: ''
}));

const columns = [
  { field: 'name', headerName: 'Name', width: 200, editable: true, editor: 'text' },
  { field: 'qty', headerName: 'Qty', width: 80, align: 'right', editable: true, editor: 'text', editorParams: { textType: 'integer' } },
  { field: 'price', headerName: 'Price', width: 120, align: 'right', editable: true, editor: 'text', editorParams: { textType: 'number' } },
  { field: 'startDate', headerName: 'Start', width: 160, align: 'center', editable: true, editor: 'date', editorParams: { format: 'DD/MM/YYYY' } }
];

customElements.whenDefined('core-grid').then(() => {
  grid.setConfig({
    themePreset: 'light',
    data: rows,
    columns,
    selection: { mode: 'single', showCheckboxes: false, primaryKey: 'id' },
    edit: { enabled: true, mode: 'managed', postEditNavigation: { enter: 'stay', esc: 'stay' }, undo: { enabled: true, maxDepth: 200 } },
    clipboard: { enabled: true },
    pagination: { enabled: false },
    toolbar: { visible: false }
  });
});

// Expose for console
window.grid = grid;

// Undo/Redo buttons
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const status = document.getElementById('status');

const refreshButtons = () => {
  btnUndo.disabled = !grid.canUndo();
  btnRedo.disabled = !grid.canRedo();
};
btnUndo.addEventListener('click', () => { grid.undo(); refreshButtons(); });
btnRedo.addEventListener('click', () => { grid.redo(); refreshButtons(); });

grid.addEventListener('cell-edited', refreshButtons);
document.addEventListener('DOMContentLoaded', refreshButtons);


