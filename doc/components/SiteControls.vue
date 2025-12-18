<template>
  <div class="site-controls">
    <label style="font-size:12px;color:var(--site-muted)">Lang</label>
    <select v-model="lang">
      <option value="en">English</option>
      <option value="fr">Français</option>
    </select>
    <label style="font-size:12px;color:var(--site-muted)">Theme</label>
    <select v-model="theme">
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="bnp">BNP</option>
    </select>
  </div>
  </template>
<script setup lang="ts">
import { computed } from 'vue';
import { useSiteState } from './siteState';
const { siteLanguage, siteThemePreset } = useSiteState();
const lang = computed({
  get: () => siteLanguage.value,
  set: v => { siteLanguage.value = (v as any); }
});
const theme = computed({
  get: () => siteThemePreset.value,
  set: v => { siteThemePreset.value = (v as any); }
});
</script>



