import { ConfigManager } from '../src/core/config-manager.js';
import { GridLogger } from '../src/core/logger.js';
import { DataController } from '../src/controllers/data-controller.js';
import { FilterOperatorRegistry } from '../src/services/filter-registry.js';

const createController = () => {
  const configManager = new ConfigManager({
    columns: [
      { field: 'symbol', headerName: 'Symbole' },
      { field: 'price', headerName: 'Prix' }
    ],
    pagination: { page: 1, pageSize: 2 }
  });
  const logger = new GridLogger({ emit: jest.fn() });
  const operatorRegistry = new FilterOperatorRegistry();
  return new DataController({ configManager, logger, operatorRegistry });
};

describe('DataController', () => {
  it('applique tri et filtrage côté client', () => {
    const controller = createController();
    controller.setRows([
      { symbol: 'ABC', price: 2 },
      { symbol: 'XYZ', price: 10 },
      { symbol: 'AAA', price: 5 }
    ]);

    controller.setSortModel([{ field: 'price', direction: 'desc' }]);
    expect(controller.getRows()[0].price).toBe(10);

    controller.setFilterModel({ symbol: { value: 'A' } });
    const filtered = controller.getRows();
    expect(filtered).toHaveLength(2);
    expect(filtered.map((row) => row.symbol)).toEqual(expect.arrayContaining(['ABC', 'AAA']));
  });

  it('supporte les opérateurs personnalisés', () => {
    const controller = createController();
    controller.setRows([
      { symbol: 'A', price: 10 },
      { symbol: 'B', price: 30 }
    ]);
    controller.setFilterModel({ price: { value: 20, operator: 'greaterThan' } });
    const filtered = controller.getRows();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].price).toBe(30);
  });

  it('retourne la page demandée en mode managed', () => {
    const controller = createController();
    controller.setRows([
      { symbol: 'A', price: 1 },
      { symbol: 'B', price: 2 },
      { symbol: 'C', price: 3 }
    ]);
    const page = controller.getPage(2, 1);
    expect(page).toHaveLength(1);
    expect(page[0].symbol).toBe('B');
  });

  it('conserve l’ordre des lignes en mode sort controlled', () => {
    const configManager = new ConfigManager({
      columns: [
        { field: 'symbol', headerName: 'Symbole' },
        { field: 'price', headerName: 'Prix' }
      ],
      sortMode: 'controlled',
      pagination: { page: 1, pageSize: 50 }
    });
    const logger = new GridLogger({ emit: jest.fn() });
    const operatorRegistry = new FilterOperatorRegistry();
    const controller = new DataController({ configManager, logger, operatorRegistry });
    controller.setRows([
      { symbol: 'ABC', price: 2 },
      { symbol: 'XYZ', price: 10 },
      { symbol: 'AAA', price: 5 }
    ]);
    controller.setSortModel([{ field: 'price', direction: 'desc' }]);
    expect(controller.getSortModel()).toEqual([{ field: 'price', direction: 'desc' }]);
    expect(controller.getRows().map((row) => row.symbol)).toEqual(['ABC', 'XYZ', 'AAA']);
  });
});

