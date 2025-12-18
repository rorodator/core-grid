# Theming & Tokens

MyGRID exposes CSS variables for a consistent theme. Use presets or override tokens.

## Presets

```js
grid.setThemePreset('light'); // 'dark' | 'bnp'
```

## Override tokens

```js
grid.setTheme({
  '--core-grid-bg': '#fff',
  '--core-grid-header-bg': '#e1e5ec',
  '--core-grid-accent': '#2563eb'
});
```

Key tokens:

- `--core-grid-bg`, `--core-grid-header-bg`, `--core-grid-header-color`, `--core-grid-text-color`
- Row: `--core-grid-row-bg`, `--core-grid-row-hover-bg`, `--core-grid-row-selected-bg`
- Borders: `--core-grid-border-color`
- Accents & pins: `--core-grid-accent`, `--core-grid-pin-color`
- Filters/Popups: `--core-grid-filter-*`, `--core-grid-popup-*`
- Grouping: `--core-grid-group-*`
- Detail: `--core-grid-detail-*`



