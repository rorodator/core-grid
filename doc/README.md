# Documentation MyGRID (statique)

Site de documentation statique, sans build step (hors copie du bundle).

## Prérequis

```bash
npm run build
npm run doc:prepare
```

## Servir localement

```bash
npm run doc:serve
# http://localhost:4173
```

## Structure

```
doc/
  index.html              Accueil + démo hero
  getting-started.html
  concepts/               Vision, architecture, modes
  features/               Une page par fonctionnalité (démo live + code)
  api/                    Overview, événements
  reference/jsdoc.html    Intègre docs/ (JSDoc)
  assets/
    css/site.css
    js/doc-common.js      Navigation, thème/langue grilles
    vendor/core-grid.js   Copié depuis dist/
```

## Thème & langue des grilles

Le bandeau en haut à droite de chaque page pilote **toutes** les grilles via `setThemePreset()` et `setLanguage()`. Les préférences sont persistées en `localStorage`.

## JSDoc

```bash
npm run docs   # génère docs/ à la racine du projet
```

Le dossier `docs/` est distinct de `doc/` (site utilisateur vs référence API auto-générée).
