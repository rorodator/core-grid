# Getting Started

This page shows the quickest way to render a grid and configure basic options.

## Include the component

Use the bundled module (recommended in demos and the docs site):

```html
<script type="module" src="/dist/core-grid.js"></script>
```

Then, in HTML:

```html
<core-grid id="grid"></core-grid>
```

## Minimal configuration

```js
const grid = document.getElementById('grid');
grid.setConfig({
  columns: [
    { field: 'symbol', headerName: 'Symbol', width: 120, pinned: 'left', enablePinning: false },
    { field: 'name', headerName: 'Name', width: 220 },
    { field: 'price', headerName: 'Price', formatter: ({ value }) => `€${Number(value).toFixed(2)}` }
  ],
  data: [
    { id: 1, symbol: 'SYM001', name: 'Company 1', price: 100.00 },
    { id: 2, symbol: 'SYM002', name: 'Company 2', price: 54.20 }
  ],
  selection: { mode: 'single', showCheckboxes: false, primaryKey: 'id' }
});
```

## Next

- Explore features to enable selection, editing, filtering, grouping and more.
- Switch language and theme from the site header to preview i18n and presets.



