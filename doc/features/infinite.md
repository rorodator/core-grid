# Infinite Scroll

Load data on demand as the user scrolls near the bottom of the viewport.

## Key options

- `infiniteScroll.enabled: true`
- `infiniteScroll.pageSize`: requested batch size
- `infiniteScroll.thresholdPx`: distance to bottom to trigger a request

## How it works

- The grid emits `data-request` with `{ offset, limit }` when approaching bottom.
- Your app fetches data and calls `appendRows(rows, { done: true })`.

<ClientOnly>
  <GridPlayground :controls="['theme','lang']" :showCode="true" />
</ClientOnly>

```js
infiniteScroll: { enabled: true, pageSize: 200, thresholdPx: 400 }
```

```js
grid.addEventListener('data-request', async (e) => {
  const { offset, limit } = e.detail;
  const rows = await fetch(`/api/rows?offset=${offset}&limit=${limit}`).then(r=>r.json());
  grid.appendRows(rows, { done: true });
});
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


