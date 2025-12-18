# Filtering

Ship powerful filtering out‑of‑the‑box, with predictable operators and a consistent UI.

## Built‑in filter types

- text: contains / equals
- number‑range: between / greaterThan / lessThan
- date‑range: between dates (UTC‑safe parsing)
- options: single select
- multi‑select (advanced): search + select/clear all

## Operators

- contains, equals, in, between, greaterThan, lessThan, dateBetween

## Key options

- `filterable: true`
- `filterType`: 'text'|'number-range'|'date-range'|'options'|'multi-select-advanced'|'multi-checkbox'
- `filterParams`: extra options (placeholders, options list, etc.)

<ClientOnly>
  <GridPlayground :controls="['filters','theme','lang']" :showCode="true"
    :filterFields="['sector','price','change','country','name']"
    :initial="{ filters: true }" />
</ClientOnly>

```js
{ field: 'sector', filterable: true, filterType: 'multi-select-advanced' }
```

### Advanced example

<ClientOnly>
  <GridPlayground :controls="['filters','theme','lang']"
    :filterFields="['sector','price','change','country']" />
</ClientOnly>

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


