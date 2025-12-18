# Master / Detail

Display rich details below a row with a custom renderer (sync or async), control density, animation, and persistence.

## Key options

- `detail.enabled: boolean`
- `detail.rowHeight: number|'auto'`
- `detail.renderer(ctx): HTMLElement|string|Promise<HTMLElement|string>`
- `detail.showCaret: boolean`, `detail.caretColumn: boolean`, `detail.caretAffectsSelection: boolean`
- `detail.singleOpen: boolean`, `detail.persistent: boolean`, `detail.openKeys: string[]`
- `detail.onGroups: 'none'|'group-only'|'leaf-only'`
- `detail.animated: boolean`, `detail.density: 'compact'|'normal'|'relaxed'`

## Example (caret column)

```js
grid.setConfig({
  detail: {
    enabled: true,
    rowHeight: 'auto',
    showCaret: true,
    singleOpen: false,
    renderer: ({ row }) => {
      const box = document.createElement('div');
      box.style.padding = '8px';
      box.innerHTML = `<strong>${row.symbol}</strong><br/>Sector: ${row.sector}<br/>Price: €${row.price}`;
      return box;
    }
  }
});
```

<ClientOnly>
  <GridPlayground :showCode="true"
    :initial="{ detail: { enabled: true, rowHeight: 'auto', showCaret: true, caretColumn: true, singleOpen: false } }" />
</ClientOnly>

## Example (async renderer)

<ClientOnly>
  <GridPlayground :controls="['detail']"
    :initial="{ detail: { enabled: true, rowHeight: 'auto', showCaret: true, caretColumn: true, renderer: 'async', density: 'relaxed' } }" />
</ClientOnly>

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>

## Persistence

```js
grid.updateConfig({
  detail: { ...grid.configManager.get().detail, persistent: true, openKeys: ['SYM001','SYM010'] }
});
```


