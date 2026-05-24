import { computeColumnSummary, resolveSummaryValue } from '../src/utils/summary-utils.js';

describe('summary-utils', () => {
  it('calcule sum/avg/min/max', () => {
    const rows = [{ price: 10 }, { price: 20 }, { price: 5 }];
    expect(computeColumnSummary(rows, 'price', 'sum')).toBe(35);
    expect(computeColumnSummary(rows, 'price', 'avg')).toBeCloseTo(11.666, 2);
    expect(computeColumnSummary(rows, 'price', 'min')).toBe(5);
    expect(computeColumnSummary(rows, 'price', 'max')).toBe(20);
  });

  it('supporte summaryRenderer et fonctions custom', () => {
    const rows = [{ qty: 2 }, { qty: 3 }];
    const column = {
      field: 'qty',
      summary: ({ rows: sourceRows }) => sourceRows.length
    };
    expect(resolveSummaryValue(column, rows)).toBe(2);
  });
});
