---
title: MyGRID — Interactive Data Grid
---

# MyGRID

The fast, flexible, developer‑friendly data grid.

<div class="hero-sub">
Build rich tables with virtualization, grouping, editing, filters and exports — all driven by clean configuration and a small, modern API.
</div>

<p>
  <span class="badge">Virtualized</span>
  <span class="badge">Config‑first</span>
  <span class="badge">i18n & Themes</span>
</p>
<p>
  <a class="cta" href="/getting-started">Get started</a>
  <a class="cta secondary" href="/features/columns">Explore features</a>
  <a class="cta secondary" href="/api/">API reference</a>
</p>

## Try it live

<ClientOnly>
  <GridPlayground :controls="['filters','pin','theme','lang']" :showCode="true" />
</ClientOnly>

### Row selection with checkboxes

<ClientOnly>
  <GridPlayground :controls="['checkboxes','theme','lang']"
                  :initial="{ selectionMode: 'multi', showCheckboxes: true }" />
</ClientOnly>

## Highlights

- Performance: virtual scroll, sticky pinning, 100K+ rows feel instant.
- UX superpowers: rectangle selection with handles, inline editing, undo/redo.
- Powerful filters, precise sorting, managed/controlled pagination.
- Grouping with aggregates and a clear, navigable tree.
- CSV/XLS export that respects visibility and formatters.
- Live theming (light/dark/BNP) and i18n (English/French).

## Why MyGRID

- Simple API: configure everything with JSON‑like options, update at runtime.
- Predictable behaviors: managed vs controlled modes, clear events.
- Designed for teams: readable code, JSDoc, theming tokens, extensible editors/filters.

## Showcase

Below, a second playground with grouping and pagination enabled to showcase a denser UX.

<ClientOnly>
  <GridPlayground :controls="['filters','pin','theme','lang']" />
</ClientOnly>

## What you can build in 5 minutes

- Dashboards with fast, virtualized tables and compact pinning.
- Spreadsheets behaviors: multi‑selection, copy/paste, quick edit.
- Self‑service filters and sorting, including advanced number/date.
- Grouped views with aggregates and export to CSV/XLS.
- Themed, localized grids embedded in any app (vanilla, Vue, React).

### Next steps

- Getting Started — spin up your first grid in minutes.
- Features — short, focused examples with live controls.
- API Reference — the full list of options, methods and events.

<script setup>
import GridPlayground from './components/GridPlayground.vue'
</script>


