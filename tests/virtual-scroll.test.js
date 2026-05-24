import { computeVirtualRange, getOffsetStyle } from '../src/services/virtual-scroll.js';

describe('virtual-scroll', () => {
  it('calcule une fenêtre avec buffer', () => {
    const range = computeVirtualRange({
      scrollTop: 300,
      rowHeight: 30,
      viewportHeight: 300,
      totalRows: 100,
      buffer: 2
    });
    expect(range.startIndex).toBeGreaterThan(0);
    expect(range.endIndex).toBeGreaterThan(range.startIndex);
  });

  it('offset vertical via padding (compatible sticky pinned columns)', () => {
    expect(getOffsetStyle(120)).toBe('padding-top: 120px; transform: none;');
  });
});

