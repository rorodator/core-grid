# Events Catalog

This page lists the most important events and payloads. Listen on the `<core-grid>` element.

## Selection

- `selection-changed`: `string[]` (selected keys)

## Pagination

- `page-request` (controlled): `{ page, pageSize }`
- `page-changed` (managed): `{ page, pageSize, totalRows, maxPage }`

## Filtering & Sorting

- `filter-request`: `{ field, filter, model }`
- `sort-request`: `{ field, direction, sortModel }`

## Columns

- `column-pin-change`: `{ field, pinned }`
- `column-resize`: `{ columns }`
- `columns-model-change`: `{ columns }`

## Grouping

- `grouping-change`: `{ columns, enabled }`
- `group-filter-options-change`: `{ filterNormalize, filterBy }`
- `group-open` / `group-close`: `{ key, field, value, level, expanded }`

## Diagnostics

- `grid-log`: `{ level, message, meta, timestamp }`



