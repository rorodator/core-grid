# Selection

Choose between single and multi selection, select contiguous ranges with the rectangle overlay, and retrieve selected keys.

Multi selection is designed for power workflows:
- Select multiple disjoint rows with Ctrl/Cmd + Click.
- Extend by rows or columns with Shift + Arrows.
- Drag to draw a rectangle across many rows/columns.

## How it works

- Click to focus a cell; use Arrow keys to move.
- Shift + Arrow extends the selection by row/column.
- Drag with the mouse to draw a rectangle; use handles to adjust.
- `getSelectedKeys()` returns the primary keys of selected rows.

## Key options

- `selection.mode`: 'single' | 'multi'
- `selection.showCheckboxes`: show a checkbox column (pinned left)
- `selection.primaryKey` (or `selection.keyGetter(row)`): unique key

## Copy / Paste

- Ctrl/Cmd + C: copy the selection as TSV (compatible with Excel/Sheets).
- Ctrl/Cmd + V: paste TSV/CSV back into the grid (validated by editors).

<ClientOnly>
  <!-- Multi selection + row checkboxes (pinned left) + status line -->
  <GridPlayground :controls="['checkboxes','status']"
                  :showCode="true"
                  :initial="{ selectionMode: 'multi', showCheckboxes: true, diagnosticsVisible: true }" />
</ClientOnly>

### Another example: keyboard + rectangle focus

<ClientOnly>
  <!-- Start in multi mode without checkboxes to showcase keyboard/rectangle; status visible to show counts -->
  <GridPlayground :controls="['status']"
                  :initial="{ selectionMode: 'multi', diagnosticsVisible: true }" />
</ClientOnly>

## API

- `selection.mode`: `'single'|'multi'`
- `getSelectedKeys()`: returns selected primary keys
- Events: `selection-changed`

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


