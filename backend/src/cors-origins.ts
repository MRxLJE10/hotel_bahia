// Orígenes permitidos por CORS. CORS_ORIGIN admite varios separados por coma,
// por ejemplo "https://hotel.onrender.com,http://localhost:4200".
export const DEFAULT_CORS_ORIGINS = ['http://localhost:4200'];

export function corsOrigins(value: string | undefined): string[] {
  const list = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return list.length > 0 ? list : DEFAULT_CORS_ORIGINS;
}
