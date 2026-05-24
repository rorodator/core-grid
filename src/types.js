/**
 * @typedef {Object} ColumnDef
 * @property {string} field
 * @property {string} [headerName]
 * @property {number} [width]
 * @property {'left'|'right'} [pinned]
 * @property {boolean} [groupable]
 * @property {boolean} [filterable]
 * @property {Function} [formatter]
 * @property {string} [filterType]
 * @property {Object} [filterParams]
 */

/**
 * @typedef {Object} GroupingOptions
 * @property {boolean} enabled
 * @property {string[]} columns
 * @property {'managed'|'controlled'} [mode]
 * @property {'expanded'|'collapsed'} [collapseDefault]
 * @property {Object<string,'sum'|'avg'|'min'|'max'|Function>} [aggregations]
 * @property {boolean} [groupable]
 * @property {boolean} [filterable]
 * @property {'none'|'diacritics'} [filterNormalize]
 * @property {Array<'label'|'value'|'aggregates'>} [filterBy]
 * @property {boolean} [animated]
 * @property {boolean} [persistent]
 * @property {string[]} [expandedKeys]
 * @property {string} [filterText]
 * @property {Function} [groupLabelFormatter]
 * @property {string|Object|Array} [groupSort]
 */

/**
 * @typedef {Object} ExportOptions
 * @property {'csv'|'xls'} [type]
 * @property {'all'|'page'|'selection'|'selection-page'|'grouped'} [scope]
 * @property {boolean} [includeAggregates]
 * @property {boolean} [includeTotals]
 */

/**
 * @typedef {Object} ColumnPinChangeEventPayload
 * @property {string} field
 * @property {'left'|'right'|null} pinned
 */

/**
 * @typedef {Object} ColumnsModelChangeEventPayload
 * @property {Array<ColumnDef>} columns
 */

/**
 * @typedef {Object} GroupingChangeEventPayload
 * @property {Array<string>} columns
 * @property {boolean} enabled
 */

/**
 * @typedef {Object} PageRequestEventPayload
 * @property {number} page
 * @property {number} pageSize
 */

/**
 * @typedef {Object} PageSizeRequestEventPayload
 * @property {number} pageSize
 */

/**
 * @typedef {Object} GridLogEventPayload
 * @property {'error'|'warn'|'info'|'debug'} level
 * @property {string} message
 * @property {object} [meta]
 */

/**
 * @typedef {Object} SortModelEntry
 * @property {string} field
 * @property {'asc'|'desc'} [direction]
 */

/**
 * @typedef {Object} SortRequestEventPayload
 * @property {string} field - Column field that was clicked
 * @property {'asc'|'desc'|null} direction - Next direction for that column (null = removed)
 * @property {SortModelEntry[]} sortModel - Full multi-column sort model after the click
 * @property {SortModelEntry[]} model - Alias of `sortModel` (filter-request parity)
 */


