export const baseStyles = `
:host {
  --core-grid-font-family: 'Inter', system-ui, sans-serif;
  --core-grid-bg: #0b0c0f;
  --core-grid-header-bg: #15171c;
  --core-grid-header-color: #f6f6f6;
  --core-grid-header-height: 48px;
  --core-grid-row-bg: #111218;
  --core-grid-row-alt-bg: #0d0e13;
  --core-grid-row-hover-bg: #1d1f27;
  --core-grid-row-selected-bg: #192b25;
  --core-grid-border-color: #232531;
  --core-grid-accent: #1ad1a5;
  --core-grid-pin-color: var(--core-grid-accent);
  --core-grid-warning: #f5a524;
  --core-grid-filter-bg: #0a0b10;
  --core-grid-filter-color: #f6f6f6;
  --core-grid-filter-border: #2f3241;
  --core-grid-pin-popover-bg: var(--core-grid-filter-bg);
  --core-grid-pin-popover-color: var(--core-grid-filter-color);
  --core-grid-pin-popover-border: var(--core-grid-filter-border);
  /* Grouping theming */
  --core-grid-group-bg: #1a1a1a0d;
  --core-grid-group-border: #2a2d3a;
  --core-grid-group-label-color: var(--core-grid-header-color);
  --core-grid-group-caret-color: var(--core-grid-header-color);
  --core-grid-group-panel-bg: var(--core-grid-bg);
  --core-grid-group-panel-border: var(--core-grid-border-color);
  --core-grid-group-dropzone-border: var(--core-grid-border-color);
  --core-grid-group-placeholder-color: #b0b9d0;
  --core-grid-group-chip-bg: transparent;
  --core-grid-group-chip-color: var(--core-grid-header-color);
  --core-grid-group-chip-border: var(--core-grid-border-color);
  --core-grid-group-chip-hover-border: var(--core-grid-accent);
  --core-grid-group-pinned-bg: var(--core-grid-row-bg);
  --core-grid-group-select-border: var(--core-grid-border-color);
  --core-grid-group-select-outline: var(--core-grid-accent);
  --core-grid-font-size: 13px;
  --core-grid-line-height: 1.4;
  --core-grid-spacing-xs: 4px;
  --core-grid-spacing-sm: 8px;
  --core-grid-spacing-md: 12px;
  --core-grid-spacing-lg: 16px;
  --core-grid-radius-sm: 4px;
  --core-grid-radius-md: 6px;
  --core-grid-pinned-left-width: 0px;
  --core-grid-pinned-right-width: 0px;
  /* Detail tokens */
  --core-grid-detail-bg: transparent;
  --core-grid-detail-border: transparent;
  --core-grid-detail-radius: 0px;
  --core-grid-detail-padding: 0px;
  --core-grid-detail-skeleton-color: rgba(128,128,128,0.18);
  --core-grid-detail-skeleton-radius: 4px;
  display: block;
  font-family: var(--core-grid-font-family);
  color: var(--core-grid-header-color);
  position: relative;
  contain: paint;
  height: var(--core-grid-height, 480px);
  min-height: 200px;
}

.grid-root {
  background: var(--core-grid-bg);
  border: 1px solid var(--core-grid-border-color);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
  min-height: 0;
}

.grid-popovers {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 20;
}

.grid-popovers .filter-popover {
  pointer-events: auto;
}

.grid-toolbar {
  position: relative;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--core-grid-border-color);
  gap: 8px;
  flex-shrink: 0;
}

.grid-toolbar button {
  background: transparent;
  border: 1px solid var(--core-grid-border-color);
  border-radius: 4px;
  color: var(--core-grid-header-color);
  padding: 4px 8px;
  cursor: pointer;
}

.grid-toolbar button:hover {
  border-color: var(--core-grid-accent);
  color: var(--core-grid-accent);
}

.export-menu {
  position: absolute;
  min-width: 180px;
  background: var(--core-grid-bg);
  border: 1px solid var(--core-grid-border-color);
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 30;
  right: 0;
}

.export-menu button {
  width: 100%;
  text-align: left;
  border: 1px solid var(--core-grid-border-color);
  background: transparent;
  color: var(--core-grid-header-color);
  padding: 4px 8px;
  border-radius: 4px;
}

.export-menu button:hover:not(:disabled) {
  border-color: var(--core-grid-accent);
  color: var(--core-grid-accent);
}

.grid-header {
  display: flex;
  position: relative;
.grid-popovers {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  pointer-events: none;
  z-index: 20;
}

  background: var(--core-grid-header-bg);
  border-bottom: 1px solid var(--core-grid-border-color);
  user-select: none;
  flex-shrink: 0;
}

.grid-header-left,
.grid-header-right {
  display: inline-flex;
  flex: 0 0 auto;
}

.grid-header-left {
  width: var(--core-grid-pinned-left-width, auto);
  max-width: var(--core-grid-pinned-left-width, none);
}

.grid-header-right {
  width: var(--core-grid-pinned-right-width, auto);
  max-width: var(--core-grid-pinned-right-width, none);
}

.grid-header-left .grid-header-cell.pinned-left,
.grid-header-right .grid-header-cell.pinned-right {
  position: relative;
  left: auto;
  right: auto;
}

.grid-header-left .grid-header-cell.pinned-left:last-child {
  box-shadow: 2px 0 6px rgba(0, 0, 0, 0.25);
}

.grid-header-scroll {
  flex: 1;
  overflow-x: auto;
  overflow-y: visible;
  scrollbar-width: none;
  position: relative;
}

.grid-header-scroll::-webkit-scrollbar {
  display: none;
}

.grid-header-center {
  display: inline-flex;
  width: max-content;
  min-width: 100%;
}

.grid-root[data-auto-resize="true"] .grid-header-center {
  width: 100%;
}

.grid-header-cell {
  flex: 1;
  padding: 6px 8px;
  font-size: var(--core-grid-font-size);
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  position: relative;
  border-right: 1px solid var(--core-grid-border-color);
  z-index: 1;
  background: var(--core-grid-header-bg);
  box-sizing: border-box;
  cursor: grab;
  overflow: hidden;
  min-width: 0;
}

.grid-header-cell .label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-header-cell.dragging {
  cursor: grabbing;
}

.grid-header-cell.drag-disabled {
  cursor: not-allowed;
  opacity: 0.7;
}
.grid-header-cell:last-child {
  border-right: none;
}

.grid-header-cell .resize-handle {
  position: absolute;
  right: 0;
  top: 0;
  width: 4px;
  height: 100%;
  cursor: col-resize;
}

.grid-header-cell.dragging {
  opacity: 0.6;
}

.filter-button {
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--core-grid-header-color);
  display: flex;
  align-items: center;
  padding: 2px;
  border-radius: 4px;
}

.filter-button svg {
  width: 14px;
  height: 14px;
  pointer-events: none;
}

.filter-button.active {
  color: var(--core-grid-accent);
}

.column-affordances {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

/* Column Manager popup */
.column-manager {
  position: absolute;
  z-index: 32;
  min-width: 280px;
  width: 300px;
  /* Column Manager layout tokens */
  --cm-col-drag: 20px;
  --cm-col-visible: 24px;
  --cm-col-pin: 96px;
  --cm-gap: 8px;
  top: var(--core-grid-header-height, 48px);
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--core-grid-bg);
  color: var(--core-grid-header-color);
  border: 1px solid var(--core-grid-border-color);
  border-left: none;
  border-top: none;
  border-bottom: none;
  border-radius: 8px;
  box-shadow: 0 12px 24px rgba(0,0,0,0.35);
  padding: 8px;
  pointer-events: auto;
}
.column-manager .cm-scroll {
  flex: 1 1 auto;
  overflow: auto;
  min-height: 0; /* avoid flex overflow */
}
.column-manager .cm-title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: .08em;
  opacity: .9;
  margin: 2px 0 6px 0;
}
.column-manager .cm-head {
  position: sticky;
  top: 0;
  display: grid;
  grid-template-columns: var(--cm-col-drag) 1fr var(--cm-col-visible) var(--cm-col-pin);
  align-items: center;
  gap: var(--cm-gap);
  padding: 4px 4px 6px 4px;
  background: linear-gradient(180deg, var(--core-grid-bg) 0%, var(--core-grid-bg) 70%, transparent 100%);
  border-bottom: 1px solid var(--core-grid-border-color);
  z-index: 1;
  font-size: 11px;
  color: var(--core-grid-header-color);
  opacity: .85;
}
.column-manager .cm-head-visible,
.column-manager .cm-head-pin {
  text-align: center;
  user-select: none;
}
.column-manager .cm-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.column-manager .cm-row {
  display: grid;
  grid-template-columns: var(--cm-col-drag) 1fr var(--cm-col-visible) var(--cm-col-pin);
  align-items: center;
  gap: var(--cm-gap);
  padding: 6px 4px;
  border: 1px solid var(--core-grid-border-color);
  border-radius: 6px;
  background: transparent;
}
.column-manager .cm-row.dragging {
  opacity: .8;
  border-color: var(--core-grid-accent);
}
.column-manager .cm-drag {
  cursor: grab;
  user-select: none;
  text-align: center;
  opacity: .7;
}
.column-manager .cm-label {
  font-size: var(--core-grid-font-size);
}
.column-manager .cm-visible {
  width: 16px;
  height: 16px;
}
.column-manager .cm-pin {
  width: var(--cm-col-pin);
  background: transparent;
  color: inherit;
  border: 1px solid var(--core-grid-border-color);
  border-radius: 4px;
  padding: 2px 6px;
}
.column-manager .cm-actions {
  position: relative;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  background: linear-gradient(180deg, rgba(0,0,0,0) 0%, var(--core-grid-bg) 16px);
  border-top: 1px solid var(--core-grid-border-color);
}
.column-manager .cm-actions button {
  background: transparent;
  border: 1px solid var(--core-grid-border-color);
  color: var(--core-grid-header-color);
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
}
.column-manager .cm-actions button:hover {
  border-color: var(--core-grid-accent);
  color: var(--core-grid-accent);
}

.pin-button {
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--core-grid-header-color);
  padding: 2px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0.5;
  transition: color 0.15s ease, opacity 0.15s ease;
}

.pin-button svg {
  width: 14px;
  height: 14px;
  pointer-events: none;
}

.pin-button:hover {
  opacity: 0.8;
}

.pin-button.active {
  opacity: 1;
  color: var(--core-grid-pin-color);
}

.filter-popover {
  position: absolute;
  background: var(--core-grid-filter-bg);
  color: var(--core-grid-filter-color);
  border: 1px solid var(--core-grid-filter-border);
  border-radius: 6px;
  padding: 16px 16px 12px 12px;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.4);
  min-width: 200px;
  z-index: 1;
  pointer-events: auto;
}

.filter-close-button {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: var(--core-grid-filter-color);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}

.filter-close-button:hover {
  color: var(--core-grid-accent);
}

.pin-popover {
  position: absolute;
  background: var(--core-grid-pin-popover-bg);
  color: var(--core-grid-pin-popover-color);
  border: 1px solid var(--core-grid-pin-popover-border);
  border-radius: 6px;
  padding: 6px;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.35);
  min-width: 160px;
  z-index: 2;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pin-popover button {
  background: transparent;
  border: 1px solid var(--core-grid-pin-popover-border);
  color: var(--core-grid-pin-popover-color);
  padding: 4px 8px;
  border-radius: 4px;
  font-size: var(--core-grid-font-size);
  text-align: left;
  cursor: pointer;
}

.pin-popover button:hover {
  border-color: var(--core-grid-accent);
  color: var(--core-grid-accent);
}

.filter-title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--core-grid-filter-color);
  margin-bottom: 6px;
}

.filter-popover input,
.filter-popover select {
  width: 100%;
  background: var(--core-grid-row-bg);
  border: 1px solid var(--core-grid-filter-border);
  border-radius: 4px;
  color: var(--core-grid-filter-color);
  padding: 6px;
  font-size: var(--core-grid-font-size);
  box-sizing: border-box;
}

.filter-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.filter-actions button {
  background: transparent;
  border: 1px solid var(--core-grid-filter-border);
  color: var(--core-grid-filter-color);
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
}

.filter-number-range,
.filter-date-range,
.filter-options,
.filter-multi-select-advanced,
.filter-multi-checkbox {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 240px;
}

.filter-options select {
  width: 100%;
}

.filter-options-container,
.filter-checkbox-list {
  max-height: 220px;
  overflow: auto;
  background: var(--core-grid-row-bg);
  border: 1px solid var(--core-grid-filter-border);
  border-radius: 4px;
  padding: 4px;
  text-align: left;
}

.filter-checkbox-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-options-container label,
.filter-checkbox-list label {
  width: 100%;
}

.filter-option-item,
.filter-checkbox-item {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding: 4px 2px;
  font-size: var(--core-grid-font-size);
  color: var(--core-grid-filter-color);
  text-align: left;
}

.filter-checkbox-item input,
.filter-option-item input {
  accent-color: var(--core-grid-accent);
  margin: 0;
}

.filter-inline-actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
}

.filter-inline-actions button {
  flex: 1;
  border: 1px solid var(--core-grid-filter-border);
  border-radius: 4px;
  background: transparent;
  color: var(--core-grid-filter-color);
  padding: 4px 6px;
  cursor: pointer;
}

 .grid-body {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.grid-scroll {
  width: 100%;
  height: 100%;
  overflow: auto;
  position: relative;
}

.grid-rows {
  position: relative;
  min-width: 100%;
}

.grid-root[data-auto-resize="false"] .grid-header-center,
.grid-root[data-auto-resize="false"] .grid-scroll-inner {
  width: max-content;
}

.grid-root[data-auto-resize="true"] .grid-header {
  width: 100%;
}

.grid-row {
  display: flex;
  align-items: stretch;
  min-height: 32px;
  border-bottom: 1px solid var(--core-grid-border-color);
  background: var(--core-grid-row-bg);
  position: relative;
}

.grid-row.group-row {
  background: var(--core-grid-group-bg);
  font-weight: 600;
}

.grid-row.group-row .group-cell {
  background: inherit;
}

.grid-cell.group-label-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.grid-cell.group-indent {
  position: relative;
}

.group-caret {
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 12px;
  width: 20px;
  height: 20px;
  line-height: 1;
  color: var(--core-grid-group-caret-color);
}

.detail-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin-right: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--core-grid-group-caret-color);
  cursor: pointer;
  padding: 0;
}
/* Glyph is provided by JS (textContent) to avoid double-render with ::before */

.group-label {
  font-weight: 600;
  color: var(--core-grid-group-label-color);
}
.detail-row .detail-container {
  background: var(--core-grid-detail-bg);
  border: 1px solid var(--core-grid-detail-border);
  border-radius: var(--core-grid-detail-radius);
  padding: var(--core-grid-detail-padding);
}
.grid-cell.detail-with-caret {
  display: flex;
  align-items: center;
  padding-left: 0;
}
.grid-cell .detail-caret.inline {
  position: static;
  margin: 0 6px 0 0;
  width: 16px;
  height: 16px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.grid-root[data-detail-density="compact"] .detail-row .detail-container {
  padding: calc(var(--core-grid-detail-padding) * 0.5);
}
.grid-root[data-detail-density="relaxed"] .detail-row .detail-container {
  padding: calc(var(--core-grid-detail-padding) * 1.5);
}
.detail-row.detail-fade-in {
  animation: core-grid-detail-fade-in var(--core-grid-detail-anim-in, 200ms) ease-out;
}
.detail-row.detail-fade-out {
  animation: core-grid-detail-fade-out var(--core-grid-detail-anim-out, 160ms) ease-in forwards;
}
@keyframes core-grid-detail-fade-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes core-grid-detail-fade-out {
  from { opacity: 1; transform: translateY(0); }
  to { opacity: 0; transform: translateY(-2px); }
}

/* Detail skeleton */
.detail-skeleton {
  display: grid;
  grid-template-rows: repeat(3, auto);
  gap: 6px;
}
.detail-skeleton .line {
  height: 10px;
  background: var(--core-grid-detail-skeleton-color);
  border-radius: var(--core-grid-detail-skeleton-radius);
}
.detail-skeleton .line.wide { width: 80%; }
.detail-skeleton .line.mid { width: 60%; }
.detail-skeleton .line.narrow { width: 40%; }
.row-fade-in {
  animation: core-grid-row-fade-in 0.26s ease-out;
}
.row-fade-out {
  animation: core-grid-row-fade-out 0.22s ease-in;
}
@keyframes core-grid-row-fade-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes core-grid-row-fade-out {
  from { opacity: 1; transform: translateY(0); }
  to { opacity: 0; transform: translateY(-2px); }
}
.grid-group-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--core-grid-group-panel-border);
  background: var(--core-grid-group-panel-bg);
  flex-shrink: 0;
}
.group-panel-filter {
  width: 100%;
  background: var(--core-grid-row-bg);
  border: 1px solid var(--core-grid-filter-border);
  border-radius: 4px;
  color: var(--core-grid-filter-color);
  padding: 6px 8px;
  font-size: var(--core-grid-font-size);
  box-sizing: border-box;
}
.group-panel-dropzone {
  min-height: 36px;
  padding: 6px;
  border: 1px dashed var(--core-grid-group-dropzone-border);
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  color: var(--core-grid-group-placeholder-color);
}
.group-panel-dropzone.drag-over {
  border-color: var(--core-grid-group-chip-hover-border);
  box-shadow: 0 0 0 2px rgba(26, 209, 165, 0.2);
}
.group-panel-placeholder {
  opacity: 0.75;
  font-style: italic;
}
.group-panel-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--core-grid-group-chip-bg);
  border: 1px solid var(--core-grid-group-chip-border);
  color: var(--core-grid-group-chip-color);
  border-radius: 14px;
  padding: 3px 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: grab;
  user-select: none;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}
.group-panel-chip.dragging {
  opacity: 0.85;
}
.group-panel-chip:hover {
  border-color: var(--core-grid-group-chip-hover-border);
  color: var(--core-grid-group-chip-hover-border);
}
.group-panel-chip button {
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}
.grid-row {
  display: flex;
  align-items: stretch;
  min-height: 32px;
  border-bottom: 1px solid var(--core-grid-border-color);
  background: var(--core-grid-row-bg);
  position: relative;
  width: max-content;
  min-width: 100%;
}
.grid-header .pinned-left,
.grid-header .pinned-right {
  position: sticky;
  background: var(--core-grid-header-bg);
  z-index: 6;
}

.grid-row .pinned-left,
.grid-row .pinned-right {
  position: sticky;
  background-color: var(--core-grid-row-bg);
  z-index: 5;
  flex-shrink: 0;
}

.grid-row:nth-child(even) .pinned-left,
.grid-row:nth-child(even) .pinned-right {
  background-color: var(--core-grid-row-alt-bg);
}

.grid-row.selected .pinned-left,
.grid-row.selected .pinned-right {
  background-color: var(--core-grid-row-selected-bg);
}

.grid-row.selected:hover .pinned-left,
.grid-row.selected:hover .pinned-right {
  background-color: var(--core-grid-row-selected-bg);
}

.grid-row .pinned-left,
.grid-header .pinned-left {
  left: 0;
  box-shadow: 2px 0 6px rgba(0, 0, 0, 0.25);
}

/* When grouping is enabled, disable the 3D effect on pinned areas for visual consistency */
.grid-root[data-grouping="true"] .grid-row .pinned-left,
.grid-root[data-grouping="true"] .grid-header .pinned-left {
  box-shadow: none;
}

/* Avoid any transparency under the pinned area of group rows during horizontal scroll */
.grid-root[data-grouping="true"] .grid-row.group-row .pinned-left {
  background-color: var(--core-grid-group-pinned-bg, var(--core-grid-row-bg));
}

/* Slight visual differentiation for the group selector (without breaking alignment) */
.grid-root[data-grouping="true"] .grid-row.group-row .selection-cell {
  box-shadow: inset 0 0 0 1px var(--core-grid-border-color);
}
.grid-root[data-grouping="true"] .grid-row.group-row .selection-checkbox {
  outline: 1px solid var(--core-grid-accent);
  outline-offset: -1px;
}

.grid-row .pinned-right,
.grid-header .pinned-right {
  right: 0;
}

.grid-row .pin-right-boundary,
.grid-header .pin-right-boundary {
  box-shadow: -2px 0 6px rgba(0, 0, 0, 0.25);
}

.grid-row:nth-child(even) {
  background: var(--core-grid-row-alt-bg);
}

.grid-row.selected {
  outline: 1px solid var(--core-grid-accent);
  background: var(--core-grid-row-selected-bg);
}

.grid-row:focus {
  outline: 1px solid var(--core-grid-accent);
  outline-offset: -1px;
}

.grid-row:hover {
  background: var(--core-grid-row-hover-bg);
}

.grid-row:hover .pinned-left,
.grid-row:hover .pinned-right {
  background-color: var(--core-grid-row-hover-bg);
}

.grid-row.selected:hover {
  background: var(--core-grid-row-selected-bg);
}

.selection-column,
.selection-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Stabilizes widths and prevents shifts when grouping is active */
.grid-header-cell.selection-column {
  padding: 0;
  box-sizing: border-box;
}
.grid-cell.selection-cell {
  padding: 0;
  box-sizing: border-box;
}

.selection-checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

/* Force a constant checkbox size, even inside group cells,
   overriding the generic rule .grid-cell input { width: 100% } */
.grid-cell .selection-checkbox {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  display: inline-block;
  vertical-align: middle;
  margin: 0;
  -webkit-appearance: checkbox;
  appearance: checkbox;
}

/* Harmonize the pinned area with group rows (avoid highlight effect) */
.grid-row.group-row .pinned-left {
  background-color: inherit;
  box-shadow: none;
}

.grid-cell {
  flex: 1;
  padding: 6px 8px;
  font-size: var(--core-grid-font-size);
  border-right: 1px solid var(--core-grid-border-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-sizing: border-box;
}

.grid-cell:last-child {
  border-right: none;
}

.grid-cell.editing {
  background: rgba(26, 209, 165, 0.15);
}

.grid-cell input {
  width: 100%;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
  outline: none;
}

.grid-infinite-loading {
  padding: var(--core-grid-spacing-sm) var(--core-grid-spacing-md);
  text-align: center;
  font-size: var(--core-grid-font-size);
  line-height: var(--core-grid-line-height);
  color: var(--core-grid-header-color);
  border-top: 1px solid var(--core-grid-border-color);
  background: var(--core-grid-bg);
}

.grid-frozen-top {
  display: flex;
  flex-direction: column;
  position: sticky;
  top: var(--core-grid-header-height, 48px);
  z-index: 4;
  background: var(--core-grid-row-bg);
  border-bottom: 2px solid var(--core-grid-accent);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  flex-shrink: 0;
}

.grid-frozen-top .grid-row {
  flex-shrink: 0;
}

.grid-frozen-top::-webkit-scrollbar {
  display: none;
}

.grid-frozen-top .grid-row {
  background: var(--core-grid-row-bg);
}

.selection-rubber-band {
  position: absolute;
  border: 1px dashed var(--core-grid-accent);
  background: color-mix(in srgb, var(--core-grid-accent) 18%, transparent);
  pointer-events: none;
  z-index: 15;
}

.grid-cell.cell-active {
  outline: 2px solid var(--core-grid-accent);
  outline-offset: -2px;
}

.fill-handle {
  position: absolute;
  right: 1px;
  bottom: 1px;
  width: 8px;
  height: 8px;
  background: var(--core-grid-accent);
  border: 1px solid var(--core-grid-bg);
  cursor: crosshair;
  z-index: 2;
}

.grid-footer {
  display: flex;
  position: relative;
  background: var(--core-grid-header-bg);
  border-top: 1px solid var(--core-grid-border-color);
  font-size: var(--core-grid-font-size);
  font-weight: 600;
  color: var(--core-grid-header-color);
  flex-shrink: 0;
}

.grid-footer-left,
.grid-footer-right {
  display: flex;
  flex: 0 0 auto;
  z-index: 2;
}

.grid-footer-scroll {
  flex: 1 1 auto;
  overflow: hidden;
}

.grid-footer-center {
  display: flex;
  min-width: max-content;
}

.grid-footer-cell {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  box-sizing: border-box;
  border-right: 1px solid var(--core-grid-border-color);
}

.grid-footer-cell:last-child {
  border-right: none;
}

.grid-pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border-top: 1px solid var(--core-grid-border-color);
  font-size: var(--core-grid-font-size);
  gap: 12px;
  flex-shrink: 0;
}

.grid-pagination button {
  background: transparent;
  border: 1px solid var(--core-grid-border-color);
  color: var(--core-grid-header-color);
  padding: 4px 8px;
  cursor: pointer;
  border-radius: 4px;
}

.grid-pagination select {
  background: transparent;
  border: 1px solid var(--core-grid-border-color);
  color: var(--core-grid-header-color);
  padding: 2px 6px;
  border-radius: 4px;
}

.diagnostics {
  font-size: 11px;
  color: #b0b9d0;
  padding: 4px 12px;
  border-top: 1px solid var(--core-grid-border-color);
  background: rgba(255, 255, 255, 0.03);
  max-height: 120px;
  overflow: auto;
}
`;

