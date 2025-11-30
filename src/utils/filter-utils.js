export const hasFilterValue = (value) => {
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (value && typeof value === 'object') {
    return Object.values(value).some(
      (entry) => entry !== undefined && entry !== null && entry !== '' && !(Array.isArray(entry) && entry.length === 0)
    );
  }

  return value !== undefined && value !== null && value !== '';
};

