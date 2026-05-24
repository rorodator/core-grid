/**
 * Built-in theme token presets for {@link MyGridElement#setThemePreset}.
 */
export const themePresets = {
  dark: {
    '--my-grid-bg': '#0b0c0f',
    '--my-grid-header-bg': '#15171c',
    '--my-grid-header-color': '#f6f6f6',
    '--my-grid-row-bg': '#111218',
    '--my-grid-row-alt-bg': '#0d0e13',
    '--my-grid-row-hover-bg': '#1d1f27',
    '--my-grid-row-selected-bg': '#192b25',
    '--my-grid-border-color': '#232531',
    '--my-grid-accent': '#1ad1a5',
    '--my-grid-pin-color': '#1ad1a5',
    '--my-grid-filter-bg': '#0a0b10',
    '--my-grid-filter-color': '#f6f6f6',
    '--my-grid-filter-border': '#2f3241'
  },
  light: {
    '--my-grid-bg': '#fafafa',
    '--my-grid-header-bg': '#e1e5ec',
    '--my-grid-header-color': '#0d1117',
    '--my-grid-row-bg': '#ffffff',
    '--my-grid-row-alt-bg': '#f3f4f6',
    '--my-grid-row-hover-bg': '#e8ecf5',
    '--my-grid-row-selected-bg': '#dbeafe',
    '--my-grid-border-color': '#d0d7e3',
    '--my-grid-accent': '#2563eb',
    '--my-grid-pin-color': '#2563eb',
    '--my-grid-filter-bg': '#ffffff',
    '--my-grid-filter-color': '#0d1117',
    '--my-grid-filter-border': '#cbd5f5'
  },
  bnp: {
    '--my-grid-bg': '#ffffff',
    '--my-grid-header-bg': '#00915a',
    '--my-grid-header-color': '#ffffff',
    '--my-grid-row-bg': '#ffffff',
    '--my-grid-row-alt-bg': '#f4fbf7',
    '--my-grid-row-hover-bg': '#e6f6ee',
    '--my-grid-row-selected-bg': '#ccefdc',
    '--my-grid-border-color': '#c8e6d6',
    '--my-grid-accent': '#00915a',
    '--my-grid-pin-color': '#00915a',
    '--my-grid-filter-bg': '#ffffff',
    '--my-grid-filter-color': '#0d1117',
    '--my-grid-filter-border': '#b7dcc8'
  }
};

/** @param {string} name */
export function getThemePreset(name) {
  return themePresets[name] ? { ...themePresets[name] } : null;
}
