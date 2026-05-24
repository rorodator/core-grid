/**
 * Default i18n labels by locale for the grid UI (FR/EN).
 */
export const defaultLabelsByLocale = {
  fr: {
    noRows: 'Aucune donnée à afficher',
    rowsPerPage: 'Lignes par page',
    page: 'Page',
    of: 'sur',
    exportCSV: 'Exporter CSV',
    exportXLS: 'Exporter XLS',
    loading: 'Chargement...',
    diagnostics: {
      available: 'lignes disponibles',
      filtered: 'lignes filtrées',
      selected: 'sélectionnée',
      selectedPlural: 'sélectionnées'
    },
    exportMenu: {
      all: 'Toutes les lignes',
      page: 'Page courante',
      selection: 'Lignes sélectionnées',
      selectionPage: 'Sélection sur la page',
      grouped: 'Export groupé'
    },
    filter: {
      title: 'Filtre',
      apply: 'Appliquer',
      clear: 'Effacer',
      min: 'Min',
      max: 'Max',
      from: 'Du',
      to: 'Au',
      all: 'Toutes',
      search: 'Rechercher…',
      selectAll: 'Tout sélectionner',
      clearAll: 'Tout effacer'
    },
    grouping: {
      panelPlaceholder: 'Glissez une colonne ici pour grouper',
      filterPlaceholder: 'Filtrer les groupes…',
      removeChip: 'Retirer'
    },
    selectionMenu: {
      selectAll: 'Tout sélectionner',
      unselectAll: 'Tout désélectionner',
      selectPage: 'Sélectionner la page',
      unselectPage: 'Désélectionner la page'
    },
    summary: {
      total: 'Total'
    }
  },
  en: {
    noRows: 'No rows to display',
    rowsPerPage: 'Rows per page',
    page: 'Page',
    of: 'of',
    exportCSV: 'Export CSV',
    exportXLS: 'Export XLS',
    loading: 'Loading...',
    diagnostics: {
      available: 'rows available',
      filtered: 'rows filtered',
      selected: 'selected',
      selectedPlural: 'selected'
    },
    exportMenu: {
      all: 'All rows',
      page: 'Current page',
      selection: 'Selected rows',
      selectionPage: 'Selected rows (page)',
      grouped: 'Grouped export'
    },
    filter: {
      title: 'Filter',
      apply: 'Apply',
      clear: 'Clear',
      min: 'Min',
      max: 'Max',
      from: 'From',
      to: 'To',
      all: 'All',
      search: 'Search…',
      selectAll: 'Select all',
      clearAll: 'Clear all'
    },
    grouping: {
      panelPlaceholder: 'Drag columns here to group',
      filterPlaceholder: 'Filter groups…',
      removeChip: 'Remove'
    },
    selectionMenu: {
      selectAll: 'Select all rows',
      unselectAll: 'Unselect all rows',
      selectPage: 'Select current page',
      unselectPage: 'Unselect current page'
    },
    summary: {
      total: 'Total'
    }
  }
};

/**
 * Default configuration for the grid component.
 * See README for option semantics.
 */
const defaultConfig = {
  columns: [],
  data: [],
  dataMode: 'managed', // managed | controlled
  filterMode: 'managed',
  sortMode: 'managed',
  paginationMode: 'managed',
  selection: {
    mode: 'single', // single | multi
    showCheckboxes: false,
    primaryKey: null,
    keyGetter: null,
    groupBehavior: 'none', // 'none' | 'toggle-descendants'
    columnWidth: 44,
    rubberBand: false
  },
  columnPinning: {
    enabled: true,
    allowedPositions: 'both',
    defaultPosition: 'left'
  },
  diagnostics: {
    visible: false,
    formatter: null
  },
  toolbar: {
    visible: false
  },
  pagination: {
    page: 1,
    pageSize: 50,
    totalRows: 0,
    enabled: true
  },
  grouping: {
    enabled: false,
    columns: [],
    mode: 'managed',
    collapseDefault: 'expanded',
    aggregations: {},
    groupable: true,
    filterable: true,
    animated: true,
    groupLabelFormatter: null,
    filterNormalize: 'none', // 'none' | 'diacritics'
    filterBy: ['label', 'value'], // can include 'aggregates'
    showGrandTotal: false,
    totalLabel: 'Total',
    persistent: false,
    expandedKeys: [],
    filterText: ''
  },
  rowHeight: 36,
  bufferSize: 5,
  filterTrigger: 'blur',
  filterPresets: {},
  theme: {},
  locale: 'fr',
  labels: defaultLabelsByLocale.fr,
  columnAutoResize: true,
  defaultColumnWidth: 160,
  debug: false,
  summary: {
    enabled: false,
    scope: 'filtered' // 'filtered' | 'page' | 'selection'
  },
  infiniteScroll: {
    enabled: false,
    threshold: 200,
    blockSize: 50,
    hasMore: true,
    loading: false
  },
  edit: {
    enabled: true,
    mode: 'managed',
    fillHandle: false,
    undo: true
  },
  clipboard: {
    enabled: true
  },
  featureColumns: {
    rowNumbers: {
      enabled: false,
      headerName: '#',
      width: 48,
      pinned: 'left',
      startAt: 1
    }
  },
  frozenRows: {
    top: 0
  }
};

export default defaultConfig;

