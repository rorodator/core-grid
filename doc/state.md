# State & Persistence

Persist user state (columns order/widths, sorting, filters, grouping, pagination, selection…) across sessions.

## Quick start (localStorage)

```js
grid.setConfig({
  state: {
    persist: true,
    key: 'portfolio:grid',
    include: ['columns','sorting','filters','grouping','pagination','selection'],
    debounceMs: 300,
    storage: 'local'
  }
});
```

## Custom backend

```js
grid.setConfig({
  state: {
    persist: true,
    key: `grid:${userId}`,
    storage: 'custom',
    async save(snapshot, { key }) { await api.saveUserGridState(key, snapshot); },
    async load({ key }) { return await api.loadUserGridState(key); }
  }
});
```

## Runtime APIs

- `saveState({ key? })`, `loadState({ key? })`
- `setStatePolicy({ persist, include, exclude, debounceMs, storage, save, load })`
- Event: `state-change`, `state-save`, `state-load`



