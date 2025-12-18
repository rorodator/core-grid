# Editing

Enable inline editing and choose editor types (text, select, checkbox, date). Undo/redo supported, with optional validation.

## Editors

- text: plain text, numeric, integer, custom parsing/validation
- select: predefined options
- checkbox: boolean
- date: formatted date input + calendar popup

<ClientOnly>
  <GridPlayground :controls="['edit','theme','lang']" :showCode="true" />
</ClientOnly>

```js
edit: { enabled: true, undo: { enabled: true, maxDepth: 200 } }
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


