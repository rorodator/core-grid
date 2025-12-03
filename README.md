# MyGRID Custom Element

Grille HTML hautes performances, livrée sous forme de CustomElement (`<core-grid>`) visant des cas d'usage financiers exigeants.

## Scripts

- `npm run dev` : lance Webpack Dev Server avec la page de démonstration (`demo/`).
- `npm run build` : produit `dist/core-grid.js` (bundle ES module) et `dist/core-grid.debug.js`.
- `npm run test` : exécute la suite Jest (unitaires).
- `npm run lint` : vérifie le code avec ESLint (Standard + Jest).

## Structure

- `src/` : code du composant, services (virtualisation, export, logging) et styles.
- `demo/` : page de démonstration interactive et documentation rapide (ouvre `demo/index.html` après `npm run dev` ou `npm run build` pour disposer de `dist/`).
- `index.html` : page de test minimale chargée directement depuis `dist/`.
- `tests/` : tests unitaires + helpers.
- `dist/` : bundles générés (non versionnés).

## Utilisation rapide

```html
<script type="module" src="./dist/core-grid.js"></script>
<core-grid id="portfolio-grid"></core-grid>
<script type="module">
  const grid = document.getElementById('portfolio-grid');
  grid.setConfig({
    columns: [
      { field: 'symbol', headerName: 'Symbole' },
      { field: 'price', headerName: 'Prix', formatter: ({ value }) => value.toFixed(2) }
    ],
    data: [{ symbol: 'ABC', price: 12.34 }]
  });
</script>
```

## Pages de test

- `demo/index.html` : démo complète client/server. Lancez `npm run dev` (qui écrit aussi dans `dist/`) ou `npm run build` avant d’ouvrir le fichier directement.
- `index.html` : page minimale. Nécessite également la présence du bundle dans `dist/` (via `npm run build`).
- `demo/grouping.html` : démo dédiée au regroupement multi-niveaux et aux agrégations.

## Modes supportés

- **Client-side (managed)** : pagination/tri/filtre opérés dans la grille avec virtualisation.
- **Server-side (controlled)** : la grille émet des requêtes (`onPageRequest`, `onFilterRequest`, `onSortRequest`) et reçoit les données déjà filtrées.
- **Configuration dynamique** : `setConfig`, `updateColumns`, `setLabels`, `setLanguage`, `setTheme`, `export({ type: 'csv' | 'xls' })`, etc.

## Internationalisation

- Locales supportées par défaut : `fr`, `en`. La langue se choisit via `locale` (setConfig) ou `grid.setLanguage('en')`.
- Les libellés (pagination, filtres, exports, etc.) sont surchargeables via `setLabels`.
- Exemple :
```js
grid.setConfig({
  locale: 'en',
  labels: {
    exportCSV: 'Download CSV'
  }
});
```

## Pagination & Virtual Scroll

- Par défaut la pagination est active (`pagination.enabled = true`). Pour virtualiser tout le dataset sans barre de pagination, passez `pagination: false` (ou `pagination: { enabled: false }`) dans `setConfig`.
- API runtime : `grid.disablePagination()` / `grid.enablePagination()` basculent le mode à chaud.

## Colonnes épinglées

- Chaque colonne peut définir `pinned: 'left' | 'right'`. Les colonnes épinglées restent visibles et utilisent `position: sticky`.
- `columnPinning.enabled` contrôle l’accès global. `columnPinning.allowedPositions` accepte `none`, `left`, `right` ou `both` pour limiter les côtés disponibles, tandis que `defaultPosition` choisit le côté utilisé par défaut par l’icône de pin.
- L’icône d’épingle déclenche un menu lorsque plusieurs actions sont possibles (pin gauche/droite, dépinglage). Si une seule action est autorisée, elle est appliquée immédiatement.
- L’API émet `column-pin-change` lors de chaque pin/unpin (`detail: { field, pinned: 'left' | 'right' | null }`). Les thèmes peuvent personnaliser les popovers via `--core-grid-pin-popover-*`.
- `enablePinning: false` sur une colonne « verrouille » son statut : elle peut être réordonnée, mais ne changera jamais de zone (ni via drag-and-drop, ni via API). Utile pour des colonnes critiques (clé primaire, boutons d’actions).
- Une icône d’épingle apparaît dans l’en-tête pour chaque colonne autorisée : elle indique visuellement la pin-capability et permet un pin/unpin rapide.
- API : `grid.pinColumn(field, 'left' | 'right')`, `grid.unpinColumn(field)`. Le drag-and-drop d’une colonne sur une colonne épinglée adopte automatiquement la zone correspondante, dans la limite des colonnes autorisées.
- Les thèmes peuvent ajuster `--core-grid-pin-color` (ainsi que `--core-grid-filter-*`) pour harmoniser les popovers et colonnes pinned.
- Sélection : `selection.showCheckboxes` ajoute une colonne dédiée (automatiquement épinglée à gauche) avec case à cocher “select all”. `selection.primaryKey` ou `selection.keyGetter(row)` déterminent la clé primaire. API associée : `grid.selectAllRows()`, `grid.clearSelection()`, `grid.getSelectedKeys()`, `grid.setSelectionKeyGetter(fn)`.
- Un indicateur optionnel (`diagnostics.visible`) s’affiche sous la table : par défaut il indique le nombre de lignes disponibles vs filtrées et peut être personnalisé via `diagnostics.formatter({ displayedRows, totalRows, pagination, filteredRows, filtered })`.
- Une toolbar intégrée peut être activée via `toolbar.visible: true` (boutons CSV/XLS alignés à droite) et contrôlée à chaud via `grid.showToolbar()` / `grid.hideToolbar()`.
- Les boutons CSV/XLS proposent automatiquement un menu lorsqu’il existe plusieurs portées possibles : dataset complet, page courante, lignes sélectionnées, sélection sur la page. L’API `grid.export({ type: 'csv' | 'xls', scope: 'all' | 'page' | 'selection' | 'selection-page' })` expose les mêmes options.

## Grouping (expérimental)

- `grouping.enabled`, `grouping.columns`, `grouping.mode (managed|controlled)`, `collapseDefault` et agrégations (`sum`, `avg`, `min`, `max`).
- Incompatible avec le pinning et la pagination client (celle-ci est masquée automatiquement).
- API : `grid.expandAllGroups()`, `grid.collapseAllGroups()`, configuration dynamique via `grid.updateConfig({ grouping: { ... } })`.
- Les lignes de groupe affichent un gutter (caret + indentation) et peuvent exposer des agrégations pour les colonnes numériques.
- Démo : `demo/grouping.html`.

## Largeurs de colonnes

- Par défaut (`columnAutoResize: true`), les colonnes se réajustent pour occuper toute la largeur disponible.
- Passez `columnAutoResize: false` pour conserver strictement les `width` configurées (avec scroll horizontal si nécessaire).
- Lorsque la grille est plus large que son parent, seule la zone centrale devient scrollable horizontalement ; les colonnes épinglées restent visibles.

## Filtres avancés

- Activation colonne par colonne (`filterable`, `filterType`, `filterParams`, `filterTrigger`).
- Popover entonnoir (style Excel) ouvrable depuis l’entête.
- API de pilotage : `setFilterModel(model)`, `getFilterModel()`, `clearFilter(field)`, `clearAllFilters()`, `saveFilterPreset(name)`, `loadFilterPreset(name)`.
- Événements : `filter-open`, `filter-close`, `filter-apply`, `filter-clear`, `filter-request` (mode contrôlé) pour brancher des analytics ou un backend.

### Rendus intégrés

| `filterType`            | Description                                                                                             | `filterParams` clés                                                                                                       |
|-------------------------|---------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| `text` (défaut)         | Champ texte simple avec opérateur (`contains` par défaut).                                              | `operator`, `placeholder`, `inputType`.                                                                                   |
| `number-range`          | Double champ min / max ⇒ opérateur `between`.                                                           | Aucun requis (placeholders issus des labels), possibilité de surcharger `filterParams` pour personnaliser le comportement.|
| `date-range`            | Deux inputs `type="date"` ⇒ opérateur `dateBetween`.                                                    | -                                                                                                                         |
| `options`               | Dropdown classique avec une valeur `All`.                                                               | `options` (tableau de strings/objets). Si absent, la grille dérive automatiquement les valeurs uniques du dataset.        |
| `multi-select-advanced` | Sélecteur multi « style Excel » : recherche texte, “select all / clear all”, cases à cocher filtrables. | `options` optionnel (fallback = valeurs uniques du dataset).                                                              |
| `multi-checkbox`        | Liste compacte de cases à cocher, pensée pour des listes courtes (sélecteur simple).                    | `options` optionnel (fallback = valeurs uniques du dataset).                                                              |

Tous les filtres intégrés supportent les labels i18n (`labels.filter.*`), y compris : `title`, `apply`, `clear`, `min`, `max`, `from`, `to`, `all`, `search`, `selectAll`, `clearAll`.

### Extensibilité

`registerRenderer('filter', 'type', renderer)` permet d’ajouter vos propres composants. Le renderer reçoit maintenant le contexte :

```
{ column, currentValue, params, rows, allRows, apply, clear, close, labels }
```

- `rows` = lignes visibles (après pagination / virtual scroll).
- `allRows` = dataset complet (après filtres si mode géré).

Couplé à `registerFilterOperator('nom', handler)`, cela permet de brancher une logique métier complète.

Exemple de filtre custom (select) :

```js
grid.registerRenderer('filter', 'sector-select', ({ currentValue, params, apply, clear, close }) => {
  const wrapper = document.createElement('div');
  wrapper.className = 'filter-popover';
  const select = document.createElement('select');
  [''].concat(params.options || []).forEach((option) => {
    const opt = document.createElement('option');
    opt.value = option;
    opt.textContent = option || 'Tous';
    select.appendChild(opt);
  });
  select.value = currentValue?.value ?? '';
  select.addEventListener('change', () => {
    if (!select.value) {
      clear();
      close();
      return;
    }
    apply({ value: select.value, operator: 'equals', type: 'select' });
    close();
  });
  wrapper.appendChild(select);
  return wrapper;
});
```

La roadmap inclut grouping, accessibilité avancée et presets mobiles.

