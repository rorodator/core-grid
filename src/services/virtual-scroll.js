/**
 * Computes the virtual window (start/end indices) from the scroll position.
 * @param {{ scrollTop: number, rowHeight: number, viewportHeight: number, totalRows: number, buffer?: number }} params
 * @returns {{ startIndex: number, endIndex: number, visibleCount: number }}
 */
export const computeVirtualRange = ({
  scrollTop,
  rowHeight,
  viewportHeight,
  totalRows,
  buffer = 5
}) => {
  const visibleCount = Math.ceil(viewportHeight / rowHeight);
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - buffer);
  const endIndex = Math.min(totalRows, startIndex + visibleCount + buffer * 2);
  return { startIndex, endIndex, visibleCount };
};

/**
 * Returns inline styles to offset the virtual row container vertically.
 * Uses padding (not transform) so horizontal sticky pinned columns keep working.
 * @param {number} offsetY
 * @returns {string}
 */
export const getOffsetStyle = (offsetY) => `padding-top: ${offsetY}px; transform: none;`;

/**
 * @deprecated Use getOffsetStyle(offsetY) with a precomputed offsetY.
 * @param {number} startIndex
 * @param {number} rowHeight
 * @returns {string}
 */
export const getOffsetStyleFromIndex = (startIndex, rowHeight) =>
  getOffsetStyle(startIndex * rowHeight);

