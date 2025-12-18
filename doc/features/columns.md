# Columns & Formatting

Tell the grid what to render and how to render it.

## Key options

- `field` (required): row property name
- `headerName`: column label
- `width`: fixed width (px)
- `formatter({ value, row, column })`: display value
- `align`: left|center|right
- `hidden`: hide/show without removing column
- `pinned`: left|right, `enablePinning`: lock/unlock pin capability
- `editable`, `editor`, `editorParams`: inline editing
- `filterable`, `filterType`, `filterParams`: filtering
- `export`: export behavior (type/renderer/options)

<ClientOnly>
  <GridPlayground :controls="['filters','theme','lang']" :showCode="true" />
</ClientOnly>

```js
{ field: 'price', headerName: 'Price', formatter: ({ value }) => `€${Number(value).toFixed(2)}` }
```

### Example: currency + alignment

```js
grid.updateConfig({
  columns: grid.configManager.getColumns().map(c =>
    c.field === 'price' ? { ...c, align: 'right',
      formatter: ({ value }) => value == null ? '' : `€${Number(value).toFixed(2)}`
    } : c
  )
});
```

### Visibility & Pinned demo

Hide/show a column without removing it from the model, and quickly pin/unpin another to the right.

<ClientOnly>
  <GridPlayground :controls="['columns','pin','theme','lang']"
                  :initial="{ selectionMode: 'single' }" />
</ClientOnly>

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


