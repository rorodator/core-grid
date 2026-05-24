import { EditHistory } from '../src/services/edit-history.js';

describe('EditHistory', () => {
  it('undo/redo restaure les entrées', () => {
    const history = new EditHistory();
    history.push({ rowIndex: 0, field: 'name', oldValue: 'A', newValue: 'B' });
    const undone = history.undo();
    expect(undone.newValue).toBe('B');
    const redone = history.redo();
    expect(redone.oldValue).toBe('A');
  });
});
