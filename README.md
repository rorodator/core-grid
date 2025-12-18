# MyGRID — Core Grid

MyGRID est un Web Component moderne (`<core-grid>`) pour construire des grilles rapides et puissantes, avec une API de configuration simple et prédictible.

## Caractéristiques

- Virtualisation (scroll fluide sur gros volumes)
- Épinglage gauche/droite, auto‑resize, redimension par poignée
- Sélection single/multi + rectangle (handles)
- Édition inline (texte, nombre, select, checkbox, date), Undo/Redo
- Filtres intégrés (texte, number/date range, options, multi‑select), opérateurs prévisibles
- Tri multi‑critères et pagination (managed/controlled)
- Grouping avec agrégats et navigation en arbre
- Export CSV/XLS respectant visibilité/formatters
- Thèmes (light/dark/BNP) et i18n (en/fr)

## Scripts

- `npm run build` : produit `dist/core-grid.js`
- `npm run dev` : lance la démo sous Webpack Dev Server
- `npm run test` : tests unitaires (Jest)
- `npm run lint` : ESLint
- `npm run docs:dev` / `docs:build` / `docs:serve` : site de documentation (`/doc`)
- `npm run docs:api` : génère la référence API (JSDoc) dans `/doc/api`

## Démarrage rapide

```html
<script type="module" src="./dist/core-grid.js"></script>
<core-grid id="portfolio-grid"></core-grid>
<script type="module">
  const grid = document.getElementById('portfolio-grid');
  grid.setConfig({
    columns: [
      { field: 'symbol', headerName: 'Symbol', width: 120, pinned: 'left', enablePinning: false },
      { field: 'name', headerName: 'Name', width: 220 },
      { field: 'price', headerName: 'Price', formatter: ({ value }) => `€${Number(value).toFixed(2)}` }
    ],
    data: [{ id: 1, symbol: 'SYM001', name: 'Company 1', price: 12.34 }],
    selection: { mode: 'single', showCheckboxes: false, primaryKey: 'id' },
    themePreset: 'light',
    locale: 'en'
  });
</script>
```

## Documentation

- Site interactif (VitePress) : `npm run docs:dev` puis ouvre `http://localhost:5173`
- Build: `npm run docs:build` puis `npm run docs:serve`
- Référence API (JSDoc) : `npm run docs:api` (HTML généré dans `/doc/api`)

## API (aperçu)

- `setConfig(config)`, `updateConfig(partial)`, `setData(rows, { controlled? })`, `setColumns(cols)`
- `pinColumn(field, 'left'|'right')`, `unpinColumn(field)`
- `enablePagination()`, `disablePagination()`
- `setLanguage(locale)`, `setThemePreset('light'|'dark'|'bnp')`, `setTheme(tokens)`
- `registerEditor(type, renderer)`, `repaint()`
- `getSelectedKeys()`, `selectAllRows()`, `clearSelection()`

Événements clés : `selection-changed`, `page-request` (controlled), `page-changed`, `column-pin-change`, `column-resize`, `grid-log`.

Pour des exemples détaillés et des démos interactives, consulte la doc dans `/doc`.

## Accessibilité (A11y)

- Rôles et attributs
  - Conteneur des lignes: `role="treegrid"`, alimente `aria-colcount` et `aria-rowcount`.
  - Lignes: `role="row"`, `aria-rowindex`.
  - Lignes de groupe: `role="row"`, `aria-level` (niveau), `aria-expanded` (état).
  - Cellules: `role="gridcell"`, `aria-colindex`, navigation “roving” par `tabIndex`.
- Clavier
  - Groupes: Enter/Espace (toggle), →/← (ouvrir/fermer), ↑/↓ (ligne précédente/suivante), Home/End (première/dernière ligne).
  - Cellules: F2/Enter (éditer), ←/→ (cellule précédente/suivante), ↑/↓ (même colonne ligne précédente/suivante), Home/End (première/dernière cellule de la ligne).
- Focus management
  - Les lignes de groupe et cellules sont focusables (tabIndex géré); la navigation conserve l’alignement par `data-colindex`.
- Notes
  - Les attributs ARIA se mettent à jour lors des repaints (ex: expansion de groupes).

## Modes supportés

- **Client-side (managed)** : pagination/tri/filtre opérés dans la grille avec virtualisation.
- **Server-side (controlled)** : la grille émet des requêtes (`onPageRequest`, `onFilterRequest`, `onSortRequest`) et reçoit les données déjà filtrées.
- **Configuration dynamique** : `setConfig`, `updateColumns`, `setLabels`, `setLanguage`, `setTheme`, `export({ type: 'csv' | 'xls' })`, etc.

### Tri / Filtre en mode contrôlé

- Tri:
  - Click sur header appelle `sort-request` au lieu d’appliquer le tri.
  - Payload: `{ field, direction, sortModel }` (modèle complet proposé après clic).
  - À l’app: recalculer les données et renvoyer via `setData(rows, { controlled: true })`, puis `grid.updateConfig({ pagination: {...} })` si besoin.
- Filtres:
  - Application/clear émet `filter-request` avec `{ field, filter, model }` (modèle complet).
  - À l’app: effectuer le filtrage et renvoyer les données/pagination.

## State & persistence

- `getState()` / `setState(snapshot)` couvrent:
  - Colonnes (ordre, widths, hidden, pinned), tri (sortModel), filtres (filterModel)
  - Grouping (enabled, columns, expandedKeys, filterText, filterBy, filterNormalize)
  - Master/Detail (enabled, openKeys), Pagination (enabled, page, pageSize), Sélection (keys)
- Configuration:
  - `state.persist: boolean` active l’auto‑persistance
  - `state.include?: string[]` / `state.exclude?: string[]` sous‑ensembles: `['columns','sorting','filters','grouping','detail','pagination','selection']`
  - `state.key?: string` clé de stockage (ex: par écran/utilisateur)
  - `state.debounceMs?: number` (250 par défaut) anti‑bruit pour ne sauver qu’après la dernière interaction
  - `state.storage?: 'local'|'custom'` (défaut 'local')
  - `state.save?: (snapshot, { key }) => Promise<void>` / `state.load?: ({ key }) => Promise<snapshot|null>` si `storage='custom'`
- Événements:
  - `state-change` ({ snapshot, changed }) émis sur mutation d’état (colonnes/tri/filtres/…)
  - `state-save` ({ snapshot, key }) juste avant écriture
  - `state-load` ({ snapshot, key }) après restauration
- APIs:
  - `saveState({ key? })`, `loadState({ key? })`, `setStatePolicy({ ... })`
- Exemple (localStorage):
```js
grid.setConfig({
  state: {
    persist: true,
    key: 'portfolio:grid',
    include: ['columns','sorting','filters','grouping','pagination','selection'],
    debounceMs: 300,
    storage: 'local'
  }
});
```
- Exemple (backend custom):
```js
grid.setConfig({
  state: {
    persist: true,
    key: `grid:${userId}`,
    storage: 'custom',
    async save(snapshot, { key }) { await api.saveUserGridState(key, snapshot); },
    async load({ key }) { return await api.loadUserGridState(key); }
  }
});
```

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

### Infinite scroll (minimal)

- Activation:
  - `pagination: { enabled: false }`
  - `infiniteScroll: { enabled: true, pageSize?: 200, thresholdPx?: 400 }`
- Fonctionnement:
  - Lorsque l’utilisateur atteint `thresholdPx` pixels du bas, la grille émet `data-request` avec `{ offset, limit }`.
  - L’application charge la page suivante et appelle `grid.appendRows(rows, { done?: true })`.
  - `appendRows` concatène aux données courantes (gère managed/controlled) et réinitialise `infiniteLoading` (sauf si `done: false`).
  - Compatible virtualisation; groupings/filters contrôlés peuvent nécessiter un flux contrôlé complet selon vos besoins.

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
- Les boutons CSV/XLS proposent automatiquement un menu lorsqu’il existe plusieurs portées possibles : dataset complet, page courante, lignes sélectionnées, sélection sur la page, et (si grouping actif) export groupé.  
  API: `grid.export({ type: 'csv' | 'xls', scope: 'all' | 'page' | 'selection' | 'selection-page' | 'grouped' })`.

### Export personnalisé par colonne

- Nouveau: `column.export` (cohérent avec les autres options)
  - `export.active: boolean` (défaut: true) — permet d’exclure la colonne de l’export
  - `export.renderer({ value, row, column })` — génère la valeur exportée (prioritaire)
  - `export.type: 'text'|'number'|'integer'|'currency'|'percent'|'date'|'datetime'|'boolean'` — active un renderer par défaut de la grille
  - `export.options` — options du renderer par défaut (ex: `{ decimals: 2 }`, `{ currency: '€' }`, `{ scale: 'fraction' }`, `{ yes:'Oui', no:'Non' }`)
- Back‑compat:
  - `exportValue(ctx)` reste supporté (équivalent à `export.renderer`)
  - `exportable: false` reste supporté (équivalent à `export.active = false`)
- Exemple:
```js
grid.setConfig({
  columns: [
    {
      field: 'price',
      headerName: 'Prix',
      formatter: ({ value }) => `€${Number(value).toFixed(2)}`,
      export: {
        active: true,
        type: 'currency',
        currency: '€',
        decimals: 2
      }
    },
    {
      field: 'notes',
      headerName: 'Notes',
      export: { active: true, renderer: ({ row }) => row.notes?.replace(/\s+/g, ' ').trim() ?? '' }
    },
    {
      field: 'actions',
      headerName: 'Actions',
      export: { active: false } // exclue de l’export
    }
  ]
});
```

## Grouping (expérimental)

- Options principales:
  - `grouping.enabled`, `grouping.columns`, `grouping.mode ('managed'|'controlled')`
  - `collapseDefault: 'expanded'|'collapsed'`
  - `aggregations`: par champ (`sum`|`avg`|`min`|`max` ou fonction custom `(rows) => any`)
  - `groupable` (DnD + panneau), `filterable` (input panneau), `animated` (ouverture/fermeture smooth)
  - `persistent` + `expandedKeys`: persistance de l’état d’expansion (clé de groupe = `field:value` chaîné par `::`)
  - `groupSort`: tri des groupes par niveau
    - Chaîne: `'label'|'label:desc'|'value'|'value:desc'|'count'|'count:desc'|'aggregate:<field>'|'aggregate:<field>:desc'`
    - Objet: `{ by: 'label'|'value'|'count'|'aggregate', field?: 'volume', direction: 'asc'|'desc' }`
    - Tableau: un entry par niveau (le dernier sert de fallback)
  - `groupLabelFormatter({ node, aggregates, level })`: permet de produire un label custom (string ou Node)
  - Filtres de groupe:
    - `filterText` (texte), `filterNormalize: 'none'|'diacritics'` (ignorer les accents)
    - `filterBy: ['label','value','aggregates']` (champs ciblés)
- Incompatibilité: pinning/pagination client masqués automatiquement pendant le grouping.
- API:
  - Etat/expansion: `grid.expandAllGroups()`, `grid.collapseAllGroups()`, `grid.getExpandedKeys()`, `grid.setExpandedKeys(keys)`, `grid.expandToDepth(level)`
  - Panneau: `grid.enableGroupFilter()`, `grid.disableGroupFilter()`, `grid.enableGroupingDragDrop()`, `grid.disableGroupingDragDrop()`
  - Sélection: `selection.groupBehavior: 'toggle-descendants'` (checkbox tri‑state par groupe)
- Événements:
  - `group-open` / `group-close` ({ key, field, value, level, expanded })
  - `grouping-change` ({ columns, enabled })
  - `group-reorder` ({ order, moved, target, position })
  - `group-filter-change` ({ text, filterNormalize, filterBy })
  - `group-filter-options-change` ({ filterNormalize, filterBy })
  - `group-expand-all` / `group-collapse-all`
- Export groupé:
  - `grid.export({ type: 'csv'|'xls', scope: 'grouped', includeAggregates?: true, includeTotals?: true })`
  - Ajoute une colonne `Group` (indentée); injecte les agrégats configurés dans leurs colonnes si `includeAggregates`
- Thème:
  - Variables CSS dédiées (surchargées via `grid.setTheme({...})`):
    - `--core-grid-group-bg`, `--core-grid-group-label-color`, `--core-grid-group-caret-color`
    - `--core-grid-group-panel-bg`, `--core-grid-group-panel-border`, `--core-grid-group-dropzone-border`, `--core-grid-group-placeholder-color`
    - `--core-grid-group-chip-bg`, `--core-grid-group-chip-color`, `--core-grid-group-chip-border`, `--core-grid-group-chip-hover-border`
    - `--core-grid-group-pinned-bg`, `--core-grid-group-select-border`, `--core-grid-group-select-outline`
- Démo: `demo/grouping.html` (tri, filtres avec/ss accents, persistance, export groupé, sélection par groupe, toolbar export).

## Largeurs de colonnes

- Par défaut (`columnAutoResize: true`), les colonnes se réajustent pour occuper toute la largeur disponible.
- Passez `columnAutoResize: false` pour conserver strictement les `width` configurées (avec scroll horizontal si nécessaire).
- Lorsque la grille est plus large que son parent, seule la zone centrale devient scrollable horizontalement ; les colonnes épinglées restent visibles.
- Auto‑fit: double‑clic sur la poignée de redimension (entête) calcule automatiquement une largeur adaptée (basée sur l’en‑tête et un échantillon de valeurs visibles).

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

## Master/Detail

- Config:
  - `detail.enabled: boolean`
  - `detail.rowHeight: number|'auto'` (auto = mesure DOM + virtualisation adaptative)
  - `detail.renderer(ctx): HTMLElement|string|Promise<HTMLElement|string>` (support async)
    - `ctx = { row, rowIndex, columns, container, grid }`
  - `detail.showCaret: boolean` (affiche un caret d’ouverture par ligne)
  - `detail.caretColumn: boolean` (met le caret dans une colonne dédiée, épinglée à gauche)
  - `detail.caretAffectsSelection: boolean` (si false, le caret n’affecte jamais la sélection)
  - `detail.singleOpen: boolean` (n’autorise qu’un détail ouvert à la fois)
  - `detail.persistent: boolean` + `detail.openKeys: string[]` (persistance des détails ouverts)
  - `detail.onGroups: 'none'|'group-only'|'leaf-only'` (interop grouping)
  - `detail.maxOpen: number` (quota ouvertures simultanées; fermeture LRU au-delà du quota)
  - `detail.animated: boolean` (animations ON/OFF)
  - `detail.density: 'compact'|'normal'|'relaxed'`
  - Export/print (préparation)
    - `detail.export = 'none'|'text'|'html'` (défaut: 'none'). Si activé, une colonne synthétique "Detail" est ajoutée à l’export (scopes non-groupés) et alimentée par:
      1) `detail.exportExtractor({ row, key, html, mode })` si fourni (prioritaire)
      2) Le cache HTML du rendu détail (si disponible)
      3) Fallback vide
    - `detail.export = 'text'`: extrait un texte brut (balises retirées) ; `detail.export = 'html'`: exporte l’HTML cache.
    - Exemple:
```js
grid.updateConfig({
  detail: {
    ...grid.configManager.get().detail,
    export: 'text',
    exportExtractor: ({ row, html }) => row.notes || html?.replace(/<[^>]*>/g, '') || ''
  }
});
grid.export({ type: 'csv', scope: 'all' });
```

- API runtime:
  - `openRowDetail(key)`, `closeRowDetail(key)`, `toggleRowDetail(key)`, `isDetailOpen(key)`
  - `openDetails(keys)`, `closeDetails(keys)`, `toggleDetails(keys)`
  - `getOpenDetailKeys()`, `invalidateDetail(key)`
  - `setDetailRenderer(fn)` (switch sync/async à chaud)

- Événements:
  - `detail-open` / `detail-close` ({ key, rowIndex })
  - `detail-openkeys-change` ({ openKeys })
  - `detail-rendered` ({ key, rowIndex, height })
  - `detail-resize` ({ key, rowIndex, height })
  - `detail-loading` ({ key, rowIndex })
  - `detail-error` ({ key, rowIndex, error })

- Thème (tokens CSS):
  - `--core-grid-detail-bg`, `--core-grid-detail-border`, `--core-grid-detail-radius`, `--core-grid-detail-padding`
  - `--core-grid-detail-skeleton-color`, `--core-grid-detail-skeleton-radius`
  - `--core-grid-detail-anim-in`, `--core-grid-detail-anim-out`

- Démo: `demo/master-detail.html`
  - Toggles: caret/caret column, row checkboxes, singleOpen, persistent, async renderer, animations, densité.
  - Persistance localStorage (exemple): réouverture automatique si `persistent = ON`.

## Édition inline

- Déclencheurs:
  - Double‑clic sur une cellule; F2/Enter depuis la cellule focus
  - Escape annule; Enter valide; Tab/Shift+Tab valide et navigue
- Configuration:
  - Global: `edit.enabled` (défaut: true)
  - Colonne: `column.editable` (défaut: true)
- Événements:
  - `cell-edit-start` ({ rowIndex, field, value })
  - `cell-edit-cancel` ({ rowIndex, field, value })
  - `cell-edited` ({ rowIndex, field, value }) (mode géré: mutation immédiate)
  - `cell-edit-request` ({ rowIndex, field, value }) (mode contrôlé: à confirmer côté app)
- Contrôlé (server‑side):
  - Passez `edit.mode: 'controlled'` (global) ou `column.editMode: 'controlled'` (local). La grille n’écrit pas; elle émet `cell-edit-request` avec `commit()` et `reject(reason?)` dans le payload.
  - Exemple:
```js
grid.updateConfig({ edit: { mode: 'controlled' } });
grid.addEventListener('cell-edit-request', async (e) => {
  const { rowIndex, field, value, commit, reject } = e.detail;
  try {
    await api.save({ rowIndex, field, value });
    commit(); // mutation + repaint + cell-edited
  } catch (err) {
    reject(String(err)); // cell-edit-cancel + repaint
  }
});
```
- Repaint:
  - `grid.repaint()` force un repaint des lignes visibles (utile si vous contrôlez la mutation en externe).
- Navigation:
  - Enter/Tab peuvent déplacer à la prochaine cellule éditable (bouclage sur ligne/ligne suivante) ou rester sur place selon la préférence.
  - Préférence configurable: `edit.postEditNavigation` (défaut: `{ enter: 'stay', esc: 'stay' }`).
    - `enter: 'stay'|'move'`: comportement après validation par Enter
    - `esc: 'stay'|'move'`:   comportement après annulation par Escape
  - API à chaud: `grid.setEditNavigation({ enter?: 'stay'|'move', esc?: 'stay'|'move' })`
  - Les éditeurs signalent Enter par `navigate: { intent: 'enter' }`; la grille applique la préférence.
  - Clic extérieur: si vous cliquez hors de la cellule en cours d’édition, l’éditeur perd le focus et commit/annule selon son type; hors de la grille, les hotkeys (ex: Undo) peuvent être désactivés (voir `demo/state.html`).

### Éditeurs de cellule (extensible)
### Sélection rectangulaire (style Excel) & poignées

- Activation:
  - `selectionRange.enabled: true` (défaut)
- Utilisation:
  - Souris: cliquez une cellule (cellule active), puis faites glisser pour créer une sélection rectangulaire. Le focus reste sur l’ancre (comportement Excel).
  - Poignées: deux poignées sont affichées en haut‑gauche et bas‑droite; un drag depuis une poignée étend la zone. Par défaut, aucune copie de données n’est effectuée (extension visuelle uniquement).
  - Clavier: `Shift+↑/↓/←/→` étend la sélection depuis l’ancre, une cellule à la fois.
- Souris: `Shift+click` sur une cellule étend la sélection depuis l’ancre jusqu’à la cellule cliquée (focus reste sur l’ancre).
  - Échap: annule un drag poignée en cours ou efface la sélection; sans sélection, floute la cellule courante.
- Focus après extension:
  - `selectionRange.activeFocus: 'anchor'|'topLeft'|'bottomRight'` (défaut `'anchor'`).
    - `'anchor'`: garde le focus sur l’ancre (XL‑like).
    - `'topLeft'|'bottomRight'`: “snap” le focus au coin correspondant après un drag poignée.
- Copier / Couper:
  - `Cmd/Ctrl+C` copie la sélection rectangulaire en TSV.
  - `Cmd/Ctrl+X` vide les cellules éditables de la zone et ajoute une seule entrée “batch” à l’historique (undo/redo).
- Supprimer:
  - `Delete` ou `Backspace` (macOS): vide la zone sélectionnée; s’il n’y a pas de sélection, vide uniquement la cellule active.
  - Ignoré si un éditeur `input/textarea/select` a le focus.

### Presse‑papiers (collage multi‑cellules)

- Activation:
  - `clipboard.enabled: true` (défaut)
- Usage:
  - Cliquez une cellule pour lui donner le focus, puis collez (Cmd/Ctrl+V) un bloc depuis Excel/Sheets/texte.
  - La grille parse le texte (TSV par défaut, CSV supporté: `,` ou `;`) et projette les valeurs à partir de la cellule ancre vers un rectangle.
- Règles:
  - Respect de l’éditabilité (`column.editable === true`), colonnes dédiées (sélection/caret) ignorées.
  - Les valeurs sont appliquées cellule par cellule (mode géré) et peuvent être annulées via `grid.undo()` (pile locale).
  - Le parsing est volontairement simple (TSV prioritaire). Pour des conversions avancées, exposez des éditeurs/formatters cohérents ou implémentez en contrôlé.
  - Les validations avancées doivent être faites côté éditeur (ex. `text` avec `textType`, `validate`, `parse`) ou via un flux contrôlé.
- Démo: `demo/clipboard.html`

### Undo / Redo (pile locale, mode géré)

- Configuration:
  - `edit.undo.enabled: true` (défaut)
  - `edit.undo.maxDepth: number` (défaut: 200)
  - `edit.undo.hotkeys: true` — active les raccourcis clavier
- Comportement:
  - Timeline linéaire avec curseur: toute nouvelle action utilisateur après un Undo tronque le futur avant de pousser la nouvelle entrée.
  - Entrées: `type: 'cell'` (édition unitaire) et `type: 'batch'` (couper/supprimer sur zone).
  - APIs: `grid.undo()`, `grid.redo()`, `grid.clearHistory()`, `grid.setUndoHotkeys(enabled)`.
- Raccourcis:
  - macOS: `Cmd+Z` (Undo), `Cmd+Shift+Z` (Redo).
  - Windows/Linux: `Ctrl+Z` (Undo), `Ctrl+Y` ou `Ctrl+Shift+Z` (Redo).
  - Les hotkeys sont ignorés si un éditeur `input/textarea/select` a le focus.


- Deux chemins possibles pour définir l’éditeur d’une colonne:
  1) `column.editRenderer(ctx)` (override local) retourne un HTMLElement à insérer pour l’édition
  2) `column.editor = 'text'|'select'|'<typeCustom>'` + `column.editorParams = {...}` (via un registre global)

- Registre global d’éditeurs:
  - Enregistrer un type: `grid.registerEditor('myEditor', (ctx) => HTMLElement)`
  - Résolution par ordre: `column.editRenderer` > `editorRegistry.get(column.editor)` > éditeur par défaut `'text'`

- Signature `ctx` passée à l’éditeur:
```
{
  row, column, value, rowIndex,
  params,          // column.editorParams (ex: options pour select, textType pour text…)
  commit({ value, navigate? }),  // commit la valeur ; navigate = { tab?: boolean, shift?: boolean, intent?: 'enter' } | { stay?: boolean }
  cancel(),        // annule l’édition (Escape)
  grid             // référence de la grille
}
```

- Éditeurs par défaut fournis:
  - `text` (Enter/Escape/Tab gérés, blur commit)
    - Contraintes: `editorParams.textType = 'any'|'number'|'integer'|'custom'`
    - Validation custom: `editorParams.validate(value) => true|false`
    - Parse custom: `editorParams.parse(value) => any`
    - Optionnel: `editorParams.inputType` (pour type HTML de l’input)
  - `select` (liste fermée)
    - Options: `editorParams.options = Array<string | { value, label? }>`
  - `checkbox` (booléen)
  - `date` / `datetime`
    - Modes: natif (input `type=date|datetime-local`) ou texte formaté
    - Texte formaté: `editorParams.format` (ex: 'DD/MM/YYYY', 'DD/MM/YYYY HH:mm'), `editorParams.placeholder` (optionnel)
    - Min/Max: `editorParams.min` / `editorParams.max` (même format que `format`)
    - `useNative: false` force le mode texte même sans `format`
    - `mandatory: boolean` (défaut: false) — si true, la cellule ne peut pas être laissée vide
  - `textarea` (multi‑ligne)
    - Options: `editorParams.rows`, `editorParams.resize`

- Exemples:
```js
// Select simple
{ field: 'status', headerName: 'Status', editable: true, editor: 'select', editorParams: { options: ['New','In Progress','Done'] } }

// Text entier
{ field: 'qty', headerName: 'Qty', editable: true, editor: 'text', editorParams: { textType: 'integer' } }

// Éditeur custom enregistré globalement
grid.registerEditor('priority', ({ value, commit, cancel }) => {
  const el = document.createElement('select');
  ['Low','Medium','High'].forEach(v => {
    const o = document.createElement('option'); o.value=v; o.textContent=v; el.appendChild(o);
  });
  el.value = value ?? 'Medium';
  el.addEventListener('change', () => commit({ value: el.value }));
  el.addEventListener('keydown', (e) => { if (e.key==='Escape') cancel(); if (e.key==='Enter') commit({ value: el.value }); });
  setTimeout(() => el.focus(), 0);
  return el;
});
// Colonne qui l’utilise
{ field: 'priority', headerName: 'Priority', editable: true, editor: 'priority' }
```

