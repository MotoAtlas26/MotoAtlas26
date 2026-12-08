export const sortAlphabetically = (items, getLabel) => {
  if (!items) return [];
  return [...items].sort((a, b) => {
    const labelA = String(getLabel(a) || '');
    const labelB = String(getLabel(b) || '');
    return labelA.localeCompare(labelB, 'es', { sensitivity: 'base' });
  });
};
