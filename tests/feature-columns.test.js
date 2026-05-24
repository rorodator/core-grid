import { injectFeatureColumns, ROW_NUMBER_FIELD } from '../src/config/feature-columns.js';
import { getThemePreset } from '../src/config/theme-presets.js';

describe('feature-columns', () => {
  it('injecte la colonne numéros de ligne', () => {
    const columns = injectFeatureColumns(
      [{ field: 'symbol', headerName: 'Symbole' }],
      { rowNumbers: { enabled: true } }
    );
    expect(columns[0].field).toBe(ROW_NUMBER_FIELD);
    expect(columns[0].feature).toBe('rowNumber');
  });
});

describe('theme-presets', () => {
  it('expose light/dark/bnp', () => {
    expect(getThemePreset('light')['--core-grid-accent']).toBe('#2563eb');
    expect(getThemePreset('bnp')['--core-grid-accent']).toBe('#00915a');
    expect(getThemePreset('unknown')).toBeNull();
  });
});
