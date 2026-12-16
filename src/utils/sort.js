export const sortAlphabetically = (items, getLabel) => {
  if (!items) return [];
  return [...items].sort((a, b) => {
    const labelA = String(getLabel(a) || '');
    const labelB = String(getLabel(b) || '');
    return labelA.localeCompare(labelB, 'es', { sensitivity: 'base' });
  });
};

/**
 * Extrae una etiqueta legible de un item para usar en comparaciones.
 * - Si es string, lo devuelve directamente.
 * - Si es null/undefined, devuelve cadena vacía.
 * - Si es objeto moto, combina marca/modelo y añade matrícula si la tiene.
 * - Para cualquier otro objeto usa label/name/title.
 */
export const getOptionLabel = (item) => {
  if (item == null) return '';
  if (typeof item === 'string') return item;
  if (typeof item === 'object') {
    // Caso de objeto moto: combina marca/modelo y añade matrícula
    const brand = item.brand || item.marca;
    const model = item.model || item.modelo;
    const parts = [brand, model].filter(Boolean).join(' ');
    const plate = item.plate || item.matricula;
    if (plate) return `${parts} (${plate})`.trim();
    return parts || '';
  }
  // Para cualquier otro objeto: label, name o title
  return item.label || item.name || item.title || '';
};

/**
 * Ordena un array de items alfabéticamente en español.
 * Usa getOptionLabel por defecto, o una función customGetLabel si se proporciona.
 * Siempre pone la opción neutra primero (no se incluye en el sort, se añade manualmente).
 */
export const sortOptionsAlphabetically = (items, customGetLabel) => {
  const getLabel = customGetLabel || getOptionLabel;
  if (!items) return [];
  return [...items].sort((a, b) =>
    String(getLabel(a)).localeCompare(String(getLabel(b)), 'es', { sensitivity: 'base' })
  );
};