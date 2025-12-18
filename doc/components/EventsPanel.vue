<template>
  <div class="playground-card" style="max-height:72vh;overflow:auto">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <strong>Events</strong>
      <button @click="clear" style="border:1px solid var(--site-border);border-radius:6px;padding:2px 6px;background:transparent;cursor:pointer">Clear</button>
    </div>
    <pre style="font-size:12px;white-space:pre-wrap">{{ lines.join('\\n') || 'No events yet' }}</pre>
  </div>
  </template>
<script setup lang="ts">
import { ref } from 'vue';
const lines = ref<string[]>([]);
function push(line: string) {
  lines.value.unshift(line);
  if (lines.value.length > 200) lines.value.pop();
}
function clear() { lines.value = []; }
defineExpose({ push, clear });
</script>


