# Diagnostics & Toolbar

## Diagnostics line

Display a concise status line under the grid with counts (total, filtered, selected).

```js
grid.setConfig({
  diagnostics: { visible: true }
});
```

Custom formatter:

```js
grid.updateConfig({
  diagnostics: {
    visible: true,
    formatter: ({ filteredRows, totalRows, filtered }) =>
      filtered ? `${filteredRows} filtered / ${totalRows} available` : `${totalRows} rows available`
  }
});
```

## Toolbar (export)

Enable an export toolbar with CSV/XLS options (scopes: all/page/selection/selection-page/grouped).

```js
grid.updateConfig({
  toolbar: { visible: true }
});
```

Export:

```js
grid.export({ type: 'csv', scope: 'page' });
grid.export({ type: 'xls', scope: 'grouped', includeAggregates: true, includeTotals: true });
```



