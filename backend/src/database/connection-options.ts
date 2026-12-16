// Opciones de conexión a PostgreSQL. Funciona con variables sueltas (local, Docker)
// o con una sola URL (Neon y otros proveedores). DB_SSL=true activa TLS, que Neon exige.

export interface DatabaseEnv {
  DATABASE_URL?: string;
  DB_HOST?: string;
  DB_PORT?: string;
  DB_USER?: string;
  DB_PASSWORD?: string;
  DB_NAME?: string;
  DB_SSL?: string;
}

export function connectionOptions(env: DatabaseEnv) {
  const ssl = env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined;
  if (env.DATABASE_URL) {
    return { url: env.DATABASE_URL, ssl };
  }
  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl,
  };
}
