export const normalizeOptions = (options = []) => {
  if (!Array.isArray(options)) return [];
  return options.map((option) => {
    if (typeof option === 'string') {
      return { label: option, value: option };
    }
    if (typeof option === 'object' && option !== null) {
      return {
        label: option.label ?? option.value ?? '',
        value: option.value ?? option.label ?? ''
      };
    }
    return { label: String(option), value: option };
  });
};

export const deriveOptionsFromRows = (rows = [], field) => {
  if (!field) return [];
  const map = new Map();
  (rows || []).forEach((row) => {
    if (!row) return;
    const value = row[field];
    if (value === undefined || value === null || value === '') {
      return;
    }
    const key = String(value);
    if (!map.has(key)) {
      map.set(key, { label: key, value });
    }
  });
  return Array.from(map.values());
};

