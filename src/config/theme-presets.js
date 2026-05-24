/**
 * Built-in theme token presets for {@link CoreGridElement#setThemePreset}.
 */
export const themePresets = {
  dark: {
    '--core-grid-bg': '#0b0c0f',
    '--core-grid-header-bg': '#15171c',
    '--core-grid-header-color': '#f6f6f6',
    '--core-grid-row-bg': '#111218',
    '--core-grid-row-alt-bg': '#0d0e13',
    '--core-grid-row-hover-bg': '#1d1f27',
    '--core-grid-row-selected-bg': '#192b25',
    '--core-grid-border-color': '#232531',
    '--core-grid-accent': '#1ad1a5',
    '--core-grid-pin-color': '#1ad1a5',
    '--core-grid-filter-bg': '#0a0b10',
    '--core-grid-filter-color': '#f6f6f6',
    '--core-grid-filter-border': '#2f3241'
  },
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
    '--core-grid-filter-border': '#cbd5f5'
  },
  bnp: {
    '--core-grid-bg': '#ffffff',
    '--core-grid-header-bg': '#00915a',
    '--core-grid-header-color': '#ffffff',
    '--core-grid-row-bg': '#ffffff',
    '--core-grid-row-alt-bg': '#f4fbf7',
    '--core-grid-row-hover-bg': '#e6f6ee',
    '--core-grid-row-selected-bg': '#ccefdc',
    '--core-grid-border-color': '#c8e6d6',
    '--core-grid-accent': '#00915a',
    '--core-grid-pin-color': '#00915a',
    '--core-grid-filter-bg': '#ffffff',
    '--core-grid-filter-color': '#0d1117',
    '--core-grid-filter-border': '#b7dcc8'
  }
};

/** @param {string} name */
export function getThemePreset(name) {
  return themePresets[name] ? { ...themePresets[name] } : null;
}
