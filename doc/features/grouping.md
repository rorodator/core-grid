# Grouping

Group by column(s), filter group labels/values, and compute aggregates for an insightful tree view.

<ClientOnly>
  <GridPlayground :controls="['grouping','theme','lang']" :showCode="true"
    :initial="{ grouping: { enabled: true, columns: ['sector'] } }" />
</ClientOnly>

```js
grouping: { enabled: true, columns: ['sector'], aggregations: { price: 'avg' } }
```

### Multiple levels

<ClientOnly>
  <GridPlayground :controls="['grouping','theme','lang']"
    :initial="{ grouping: { enabled: true, columns: ['sector','country'] } }" />
</ClientOnly>

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


