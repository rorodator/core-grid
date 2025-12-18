# Cookbook

Practical recipes combining multiple features.

## Grouping + Filters + Export

```js
grid.setConfig({
  grouping: { enabled: true, columns: ['sector'], aggregations: { price: 'avg' } },
  toolbar: { visible: true }
});
// user filters then:
grid.export({ type: 'xls', scope: 'grouped', includeAggregates: true, includeTotals: true });
```

## Controlled pagination + server filters

```js
grid.setConfig({
  dataMode: 'controlled', filterMode: 'controlled', sortMode: 'controlled', paginationMode: 'controlled',
  pagination: { enabled: true, page: 1, pageSize: 50 }
});
grid.addEventListener('page-request', ({ detail }) => fetchPage(detail));
grid.addEventListener('filter-request', ({ detail }) => serverFilter(detail));
grid.addEventListener('sort-request', ({ detail }) => serverSort(detail));
```

## Inline editing (controlled)

```js
grid.updateConfig({ edit: { mode: 'controlled' } });
grid.addEventListener('cell-edit-request', async (e) => {
  const { rowIndex, field, value, commit, reject } = e.detail;
  try { await api.save({ rowIndex, field, value }); commit(); } catch (err) { reject(String(err)); }
});
```



