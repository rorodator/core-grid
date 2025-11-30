export const toggleValueInSet = (set, value, enabled) => {
  if (enabled) {
    set.add(value);
  } else {
    set.delete(value);
  }
};

export const isValueSelected = (set, value) => set.has(value);

