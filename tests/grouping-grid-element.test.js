/**
 * @jest-environment jsdom
 */
import '../src/index.js'; // defines <core-grid>
import * as exportService from '../src/services/export-service.js';

const nextTick = () => new Promise((r) => setTimeout(r, 0));

const makeGrid = () => {
  const el = document.createElement('core-grid');
  document.body.appendChild(el);
  el.setConfig({
    columns: [
      { field: 'sector', headerName: 'Secteur', groupable: true },
      { field: 'country', headerName: 'Pays', groupable: true },
      { field: 'volume', headerName: 'Volume' }
    ],
    data: [
      { id: 1, sector: 'Tech', country: 'France', volume: 100 },
      { id: 2, sector: 'Tech', country: 'USA', volume: 200 }
    ],
    selection: { mode: 'multi', showCheckboxes: false },
    grouping: {
      enabled: true,
      columns: ['sector', 'country'],
      aggregations: { volume: 'sum' },
      persistent: true
    }
  });
  return el;
};

describe('<core-grid> grouping API/events/export', () => {
  test('persistance expandedKeys via setExpandedKeys/getExpandedKeys', async () => {
    const grid = makeGrid();
    await nextTick();
    const tree = grid.dataController.getGroupTree();
    const firstKey = tree[0].key;
    grid.setExpandedKeys([firstKey]);
    expect(grid.getExpandedKeys()).toEqual([firstKey]);
    const cfg = grid.configManager.get().grouping || {};
    expect(cfg.expandedKeys).toEqual([firstKey]);
  });

  test('évènement group-filter-change sur setGroupingFilter', async () => {
    const grid = makeGrid();
    await nextTick();
    const spy = jest.fn();
    grid.addEventListener('group-filter-change', (e) => spy(e.detail));
    grid.setGroupingFilter('tech');
    await nextTick();
    expect(spy).toHaveBeenCalled();
    const detail = spy.mock.calls[0][0];
    expect(detail.text).toBe('tech');
  });

  test('export grouped appelle exportService avec colonnes synthétiques', async () => {
    const grid = makeGrid();
    await nextTick();
    const spy = jest.spyOn(exportService, 'exportData').mockImplementation(() => {});
    grid.export({ type: 'csv', scope: 'grouped' });
    await nextTick();
    expect(spy).toHaveBeenCalled();
    const args = spy.mock.calls[0][0]; // { rows, columns, ... }
    expect(args.columns[0].field).toBe('__group'); // Colonne Group synthétique
    // Doit contenir au moins une ligne de groupe
    const hasGroupRow = args.rows.some((r) => Object.prototype.hasOwnProperty.call(r, '__group'));
    expect(hasGroupRow).toBe(true);
    spy.mockRestore();
  });
});


