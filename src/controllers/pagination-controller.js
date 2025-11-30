export class PaginationController {
  constructor({ configManager, dataController, logger, dispatch }) {
    this.configManager = configManager;
    this.dataController = dataController;
    this.logger = logger;
    this.dispatch = dispatch;
  }

  get mode() {
    return this.configManager.get().paginationMode || 'managed';
  }

  get pagination() {
    return this.configManager.get().pagination;
  }

  setPage(page) {
    if (this.pagination.enabled === false) {
      return;
    }
    const config = this.configManager.get();
    if (this.mode === 'controlled') {
      this.dispatch('page-request', { page, pageSize: config.pagination.pageSize });
      return;
    }
    const maxPage = this.#getMaxPage();
    const nextPage = Math.min(Math.max(1, page), maxPage);
    this.configManager.update({
      pagination: { ...config.pagination, page: nextPage }
    });
    this.dispatch('page-changed', this.pagination);
  }

  setPageSize(pageSize) {
    if (this.pagination.enabled === false) {
      return;
    }
    const config = this.configManager.get();
    if (this.mode === 'controlled') {
      this.dispatch('page-size-request', { pageSize });
      return;
    }
    this.configManager.update({
      pagination: { ...config.pagination, pageSize, page: 1 }
    });
    this.dispatch('page-changed', this.pagination);
  }

  getPageRows() {
    const pagination = this.pagination;
    if (pagination.enabled === false) {
      return this.dataController.getRows();
    }
    const { page, pageSize } = pagination;
    return this.dataController.getPage(page, pageSize);
  }

  getStats() {
    const pagination = this.pagination;
    if (pagination.enabled === false) {
      const totalRows = this.#getTotalRows();
      return {
        page: 1,
        pageSize: totalRows,
        totalRows,
        maxPage: 1,
        enabled: false
      };
    }
    const totalRows = this.#getTotalRows();
    const maxPage = this.#getMaxPage();
    return {
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalRows,
      maxPage,
      enabled: pagination.enabled !== false
    };
  }

  #getTotalRows() {
    const config = this.configManager.get();
    const pagination = config.pagination || {};
    if (typeof pagination.totalRows === 'number' && pagination.totalRows >= 0) {
      return pagination.totalRows;
    }
    if (this.mode === 'managed' && typeof this.dataController.getRows === 'function') {
      return this.dataController.getRows().length;
    }
    return 0;
  }

  #getMaxPage() {
    const config = this.configManager.get();
    const pageSize = config.pagination?.pageSize || 1;
    const totalRows = this.#getTotalRows();
    const computed = Math.ceil((totalRows || 0) / pageSize);
    return Math.max(1, computed || 1);
  }
}

