# Pinning & Sizing

Keep important columns visible and control how widths are computed.

## Key options

- `pinned`: 'left'|'right'
- `columnPinning.enabled`, `columnPinning.allowedPositions`: 'none'|'left'|'right'|'both'
- `columnAutoResize`: true (spread to fill width) | false (respect widths)
- Auto‑fit on header handle double‑click
- `enablePinning: false` on a column: lock pin state

<ClientOnly>
  <GridPlayground :controls="['pin','theme','lang']" :showCode="true" />
</ClientOnly>

```js
columnPinning: { enabled: true, allowedPositions: 'both' }
```

### Example: programmatic pin/unpin

```js
grid.pinColumn('price','right');
// later...
grid.unpinColumn('price');
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


