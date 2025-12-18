# API Overview

This is a guided overview of the most common methods and events. For the full reference, see the JSDoc under `/api/`.

## Configuration

- `setConfig(config)` — replace current configuration
- `updateConfig(partial)` — merge changes
- `setColumns(columns)` — replace columns
- `setData(rows, { controlled? })` — replace data

## Selection

- `getSelectedKeys()` — returns selected primary keys
- `selectAllRows()`, `clearSelection()`
- Event: `selection-changed` (array of keys)

## Pagination

- `enablePagination()`, `disablePagination()`
- Managed event: `page-changed`
- Controlled event: `page-request` `{ page, pageSize }`

## Pinning & Sizing

- `pinColumn(field, 'left'|'right')`, `unpinColumn(field)`
- Auto‑fit on header handle double‑click

## Themes & i18n

- `setThemePreset('light'|'dark'|'bnp')`, `setTheme(tokens)`
- `setLanguage('en'|'fr')`

## Editing

- `registerEditor(type, renderer)`
- Events: `cell-edit-start`, `cell-edit-request` (controlled), `cell-edited`, `cell-edit-cancel`

## Export

- `export({ type: 'csv'|'xls', scope: 'all'|'page'|'selection'|'selection-page'|'grouped' })`



