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

export const getOffsetStyle = (startIndex, rowHeight) => {
  const translateY = startIndex * rowHeight;
  return `transform: translateY(${translateY}px);`;
};

