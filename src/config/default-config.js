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
    columnManager: {
      title: 'Colonnes',
      apply: 'Appliquer',
      close: 'Fermer',
      visible: 'Visible',
      pin: 'Épingler',
      pinNone: 'Aucune',
      pinLeft: 'Gauche',
      pinRight: 'Droite'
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
    columnManager: {
      title: 'Columns',
      apply: 'Apply',
      close: 'Close',
      visible: 'Visible',
      pin: 'Pin',
      pinNone: 'None',
      pinLeft: 'Left',
      pinRight: 'Right'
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
    columnWidth: 44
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
  debug: false
};

export default defaultConfig;

