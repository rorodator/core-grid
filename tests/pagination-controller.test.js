import { PaginationController } from '../src/controllers/pagination-controller.js';

const createController = ({ totalRows = 8, pageSize = 5, mode = 'managed' } = {}) => {
  const config = {
    paginationMode: mode,
    pagination: { page: 1, pageSize, totalRows }
  };
  const configManager = {
    get: () => config,
    update: (partial) => {
      if (partial.pagination) {
        config.pagination = { ...config.pagination, ...partial.pagination };
      }
    }
  };
  const dataController = {
    getPage: jest.fn().mockReturnValue([]),
    getRows: jest.fn().mockReturnValue(Array.from({ length: totalRows }))
  };
  const dispatch = jest.fn();
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  const controller = new PaginationController({
    configManager,
    dataController,
    logger,
    dispatch
  });
  return { controller, config, dispatch };
};

describe('PaginationController', () => {
  it('borne le numéro de page à la dernière page disponible', () => {
    const { controller, config } = createController({ totalRows: 8, pageSize: 5 });
    controller.setPage(5);
    expect(config.pagination.page).toBe(2);
  });

  it('fournit des statistiques cohérentes', () => {
    const { controller } = createController({ totalRows: 12, pageSize: 5 });
    const stats = controller.getStats();
    expect(stats.maxPage).toBe(3);
    expect(stats.totalRows).toBe(12);
  });
});

