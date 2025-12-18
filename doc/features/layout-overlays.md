# Layout & Overlays

When the sum of column widths is smaller than the grid container, MyGRID shows a right‑side “dead‑zone” overlay to keep the layout clean.

## Behavior

- Header and body use a right overlay sized to the remaining space.
- Pinned columns remain sticky; only the center scroll is covered.

## Styling

The overlay color follows the header background. You can override it via CSS:

```css
/* Override overlay background */
.grid-header-scroll::after,
.grid-scroll::after {
  background: var(--core-grid-header-bg);
}
```

## Disable overlay

To turn off the overlay in a specific grid:

```css
/* Force zero width on the dead-zone overlay */
core-grid .grid-header-scroll::after,
core-grid .grid-scroll::after {
  width: 0 !important;
}
```

Or set `--core-grid-dead-right: 0px` on the scroll containers if you manage the style at runtime.



