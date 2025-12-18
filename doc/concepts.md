# Concepts

This page summarizes the core concepts that guide MyGRID’s design and API.

## Managed vs Controlled

- Managed: the grid performs filtering/sorting/pagination internally. You pass raw `data`, user actions mutate the view.
- Controlled: the grid emits requests (events) and expects your app to provide the new `data` + pagination meta.

```js
// Managed (default)
grid.setConfig({ dataMode: 'managed', filterMode: 'managed', sortMode: 'managed', paginationMode: 'managed' });

// Controlled
grid.setConfig({ dataMode: 'controlled', filterMode: 'controlled', sortMode: 'controlled', paginationMode: 'controlled' });
```

## Virtualization

Rows are virtualized for performance. Only visible rows are rendered; scrolling updates the window. This enables 100K+ rows with smooth UX.

## Events

Key events (listen on the element):

- `selection-changed` — selection updated (array of keys)
- `page-request` — controlled pagination request
- `filter-request` — controlled filter request `{ field, filter, model }`
- `sort-request` — controlled sort request `{ field, direction, sortModel }`
- `column-pin-change` — `{ field, pinned }`
- `page-changed` — managed pagination changed
- `grid-log` — structured diagnostics

## Themes & i18n

Use `setThemePreset('light'|'dark'|'bnp')` and `setLanguage('en'|'fr')`. All UI labels can be overridden with `setLabels`.

## Extensibility

- Editors: register custom editors for inline editing
- Filters: register custom filter renderers and operators
- Export: per‑column export renderers or default types



