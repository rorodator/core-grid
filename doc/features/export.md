# Export

Export visible data as CSV or XLSX, with per‑column control over how values are serialized.

## Key options

- `export({ type: 'csv'|'xls', scope })`: 'all'|'page'|'selection'|'selection-page'|'grouped'
- Column‑level: `export.active`, `export.type`, `export.renderer`, `export.options`

<ClientOnly>
  <!-- Toolbar + Status line (default content) -->
  <GridPlayground :showCode="true" :controls="['status']"
                  :initial="{ toolbarVisible: true, diagnosticsVisible: true }" />
</ClientOnly>

### Custom status content

<ClientOnly>
  <GridPlayground :controls="['status']"
                  :initial="{ diagnosticsVisible: true, diagnosticsCustom: true }" />
</ClientOnly>

```js
// column.export.type: 'text'|'number'|'integer'|'currency'|'percent'|'boolean'|'date'|'datetime'
```

### Examples

```js
grid.export({ type: 'csv', scope: 'page' });
grid.export({ type: 'xls', scope: 'grouped', includeAggregates: true, includeTotals: true });
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>

### Notes

- The toolbar is optional and can be toggled by configuration:

```js
grid.updateConfig({ toolbar: { visible: true } });
grid.updateConfig({ diagnostics: { visible: true } }); // default content
grid.updateConfig({
  diagnostics: {
    visible: true,
    formatter: ({ displayedRows, filteredRows, totalRows, pagination, selectedRows }) =>
      `Showing ${displayedRows} · ${filteredRows}/${totalRows} · page ${pagination?.page || 1}×${pagination?.pageSize || 50} · selected ${selectedRows}`
  }
}); // custom content
```

It adds convenient export buttons (CSV/XLS) on top of the grid; you can also call `grid.export({ type: 'csv'|'xls', scope })` programmatically.


