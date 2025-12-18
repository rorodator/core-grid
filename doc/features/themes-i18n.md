# Themes & i18n

Make the grid feel at home in your application with presets and token overrides; switch language at runtime.

## Key options

- `setThemePreset('light'|'dark'|'bnp')`
- `setTheme(tokens)` — override CSS variables
- `setLanguage('en'|'fr')`

<ClientOnly>
  <GridPlayground :controls="['theme','lang']" :showCode="true" />
</ClientOnly>

```js
grid.setThemePreset('light' /* or 'dark'|'bnp' */)
grid.setLanguage('en' /* or 'fr' */)
```

### Tokens

```js
grid.setTheme({
  '--core-grid-bg': '#fff',
  '--core-grid-header-bg': '#e1e5ec',
  '--core-grid-accent': '#2563eb'
});
```

<script setup>
import GridPlayground from '../components/GridPlayground.vue'
</script>


