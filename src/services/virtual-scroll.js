/**
 * Calcule la fenêtre virtuelle (indices de début/fin) selon la position du scroll.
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
 * Retourne le style CSS pour décaler le conteneur virtuel.
 * @param {number} startIndex
 * @param {number} rowHeight
 * @returns {string}
 */
export const getOffsetStyle = (startIndex, rowHeight) => {
  const translateY = startIndex * rowHeight;
  return `transform: translateY(${translateY}px);`;
};

