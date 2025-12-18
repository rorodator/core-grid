# Sorting & Pagination

Choose managed or controlled modes. Enable pagination, change the page size, and sort by columns (multi‑criteria).

## Managed pagination

- Enable/disable at runtime.
- Change `pageSize` and current page.

<ClientOnly>
  <GridPlayground :controls="['pageSize','status']" :showCode="true"
                  :initial="{ diagnosticsVisible: true }" />
</ClientOnly>

```js
pagination: { enabled: true, page: 1, pageSize: 50 }
```

## Controlled mode

```js
grid.setConfig({ paginationMode: 'controlled' });
grid.addEventListener('page-request', (e) => {
  const { page, pageSize } = e.detail;
  // fetch data, then:
  grid.setData(rows, { controlled: true });
  grid.updateConfig({ pagination: { page, pageSize, totalRows } });
});
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


