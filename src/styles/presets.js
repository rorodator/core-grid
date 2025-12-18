/**
 * Built-in theme presets (CSS tokens).
 * dark: relies on base defaults (no tokens necessary).
 */
export const themePresets = {
  light: {
    '--core-grid-bg': '#fafafa',
    '--core-grid-header-bg': '#e1e5ec',
    '--core-grid-header-color': '#0d1117',
    '--core-grid-row-bg': '#ffffff',
    '--core-grid-row-alt-bg': '#f3f4f6',
    '--core-grid-row-hover-bg': '#e8ecf5',
    '--core-grid-row-selected-bg': '#dbeafe',
    '--core-grid-border-color': '#d0d7e3',
    '--core-grid-accent': '#2563eb',
    '--core-grid-pin-color': '#2563eb',
    '--core-grid-filter-bg': '#ffffff',
    '--core-grid-filter-color': '#0d1117',
    '--core-grid-filter-border': '#cbd5f5',
    '--core-grid-pin-popover-bg': '#ffffff',
    '--core-grid-pin-popover-color': '#0d1117',
    '--core-grid-pin-popover-border': '#d0d7e3'
  },
  dark: {
    // rely on defaults defined in baseStyles
  },
  condensed: {
    // condensed derives from light with reduced font/spacing; tokens overridden below
    '--core-grid-bg': '#fafafa',
    '--core-grid-header-bg': '#e1e5ec',
    '--core-grid-header-color': '#0d1117',
    '--core-grid-row-bg': '#ffffff',
    '--core-grid-row-alt-bg': '#f3f4f6',
    '--core-grid-row-hover-bg': '#e8ecf5',
    '--core-grid-row-selected-bg': '#dbeafe',
    '--core-grid-border-color': '#d0d7e3',
    '--core-grid-accent': '#2563eb',
    '--core-grid-pin-color': '#2563eb',
    '--core-grid-filter-bg': '#ffffff',
    '--core-grid-filter-color': '#0d1117',
    '--core-grid-filter-border': '#cbd5f5',
    '--core-grid-pin-popover-bg': '#ffffff',
    '--core-grid-pin-popover-color': '#0d1117',
    '--core-grid-pin-popover-border': '#d0d7e3',
    '--core-grid-font-size': '12px'
  },
  /**
   * BNP brand-inspired preset (greens/whites).
   * Adjust tokens to match brand guidelines as needed.
   */
  bnp: {
    '--core-grid-bg': '#f6faf7',
    '--core-grid-header-bg': '#007a5e',
    '--core-grid-header-color': '#ffffff',
    '--core-grid-text-color': '#0d1117',
    '--core-grid-row-bg': '#ffffff',
    '--core-grid-row-alt-bg': '#f0f7f4',
    '--core-grid-row-hover-bg': '#e6f4ef',
    '--core-grid-row-selected-bg': '#d1efe2',
    '--core-grid-border-color': '#c9e6dc',
    '--core-grid-accent': '#00a37a',
    '--core-grid-pin-color': '#00a37a',
    '--core-grid-filter-bg': '#ffffff',
    '--core-grid-filter-color': '#0d1117',
    '--core-grid-filter-border': '#bfe3d8',
    '--core-grid-pin-popover-bg': '#ffffff',
    '--core-grid-pin-popover-color': '#0d1117',
    '--core-grid-pin-popover-border': '#c9e6dc'
  }
};




