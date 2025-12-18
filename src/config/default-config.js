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
    },
    selection: {
      headerMenu: 'Sélection',
      headerMenuAria: 'Actions de sélection',
      selectAll: 'Tout sélectionner',
      unselectAll: 'Tout désélectionner',
      selectPage: 'Sélectionner la page',
      unselectPage: 'Désélectionner la page',
      headerCheckboxAria: 'Afficher les actions de sélection',
      rowCheckboxAria: 'Sélectionner la ligne',
      groupCheckboxAria: 'Sélectionner le groupe'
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
    },
    selection: {
      headerMenu: 'Selection',
      headerMenuAria: 'Selection actions',
      selectAll: 'Select all rows',
      unselectAll: 'Unselect all rows',
      selectPage: 'Select current page',
      unselectPage: 'Unselect current page',
      headerCheckboxAria: 'Open selection actions',
      rowCheckboxAria: 'Select row',
      groupCheckboxAria: 'Select group'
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
  clipboard: {
    enabled: true
  },
  selection: {
    mode: 'single', // single | multi
    showCheckboxes: false,
    primaryKey: null,
    keyGetter: null,
    /**
     * When true, clicking a data row selects it (additive with Ctrl/Cmd).
     * Default: false (explicit opt-in via config/API).
     */
    clickToSelect: false,
    groupBehavior: 'none', // 'none' | 'toggle-descendants'
    columnWidth: 44
  },
  /**
   * Rectangle selection overlay and behavior.
   */
  selectionRange: {
    enabled: true,
    /**
     * Where to keep the active focus after extending the rectangle via handles/keyboard.
     * - 'anchor' (Excel-like): keep focus on the anchor cell (start of selection)
     * - 'topLeft': move focus to the top-left cell of the rectangle
     * - 'bottomRight': move focus to the bottom-right cell of the rectangle
     */
    activeFocus: 'anchor'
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
  /**
   * Inline editing defaults.
   */
  edit: {
    enabled: true,
    mode: 'managed', // 'managed' | 'controlled'
    /**
     * Post-edit navigation behavior.
     * - enter: 'stay' | 'move' (default: 'stay')
     * - esc:   'stay' | 'move' (default: 'stay')
     */
    postEditNavigation: {
      enter: 'stay',
      esc: 'stay'
    },
    /**
     * Basic undo/redo for managed mode only.
     */
    undo: {
      enabled: true,
      maxDepth: 200,
      /**
       * Enable Ctrl/Cmd+Z (undo), Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y (redo)
       */
      hotkeys: true
    }
  },
  /**
   * Master/Detail defaults.
   */
  detail: {
    enabled: false,
    rowHeight: 36,              // number | 'auto'
    showCaret: false,
    caretColumn: false,
    caretAffectsSelection: false,
    singleOpen: false,
    persistent: false,
    openKeys: [],
    onGroups: 'leaf-only',      // 'none' | 'group-only' | 'leaf-only'
    maxOpen: null,              // null = unlimited
    animated: true,
    density: 'normal',          // 'compact' | 'normal' | 'relaxed'
    export: 'none',             // 'none' | 'text' | 'html'
    exportExtractor: null
  },
  /**
   * Infinite scroll minimal mode (append-on-demand).
   */
  infiniteScroll: {
    enabled: false,
    pageSize: 200,
    thresholdPx: 400
  },
  rowHeight: 36,
  bufferSize: 5,
  filterTrigger: 'blur',
  filterPresets: {},
  theme: {},
  themePreset: 'light',
  /**
   * UI state persistence configuration.
   */
  state: {
    persist: false,
    include: null,          // null => all sections
    exclude: null,          // array of sections to exclude
    key: 'core-grid:state',
    debounceMs: 250,
    storage: 'local',       // 'local' | 'custom'
    save: null,             // async (snapshot, { key }) => void
    load: null              // async ({ key }) => snapshot|null
  },
  locale: 'fr',
  labels: defaultLabelsByLocale.fr,
  columnAutoResize: true,
  defaultColumnWidth: 160,
  debug: false
};

export default defaultConfig;

