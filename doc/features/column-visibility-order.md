# Column Visibility & Order

Make columns appear/disappear without losing their configuration, reorder them at runtime, and pin left/right for compact layouts.

## Key options

- `columns[].hidden`: hide without removing the column
- `updateColumns(newColumns)`: atomic update to order/visibility/pin
- `columns[].pinned`: `'left'|'right'` to stick columns to edges

## Example: quick toggle & pin

<ClientOnly>
  <GridPlayground :controls="['columns','pin','theme','lang']"
                  :initial="{ selectionMode: 'single' }"
                  :showCode="true" />
</ClientOnly>

## Example: batch hide, reorder, and pin both sides

<ClientOnly>
  <ColumnVisibilityDemo />
</ClientOnly>

### Notes

- Reordering is done by passing a fully ordered columns array to `updateColumns`.
- For best UX, prefer atomic updates (visibility + order + pin) in one call.
- Pinned columns remain visible when horizontally scrolling; the header and body stay aligned in “compact” mode.

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
import ColumnVisibilityDemo from '../components/ColumnVisibilityDemo.vue'
</script>


