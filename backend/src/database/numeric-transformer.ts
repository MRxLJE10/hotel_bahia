// PostgreSQL devuelve NUMERIC como texto; lo convertimos a número.
export const numericTransformer = {
  to: (value?: number) => value,
  from: (value: string | null) => (value === null ? null : parseFloat(value)),
};
