import { connectionOptions } from './connection-options';

describe('opciones de conexión', () => {
  it('usa las variables sueltas cuando no hay DATABASE_URL', () => {
    expect(
      connectionOptions({
        DB_HOST: 'localhost',
        DB_PORT: '5433',
        DB_USER: 'hotel',
        DB_PASSWORD: 'secreto',
        DB_NAME: 'hotel_bahia',
      }),
    ).toEqual({
      host: 'localhost',
      port: 5433,
      username: 'hotel',
      password: 'secreto',
      database: 'hotel_bahia',
      ssl: undefined,
    });
  });

  it('usa DATABASE_URL cuando está definida', () => {
    const url = 'postgresql://user:pass@host.neon.tech/db?sslmode=require';
    expect(connectionOptions({ DATABASE_URL: url })).toEqual({
      url,
      ssl: undefined,
    });
  });

  it('activa TLS con DB_SSL=true', () => {
    expect(
      connectionOptions({ DATABASE_URL: 'postgresql://x', DB_SSL: 'true' }),
    ).toEqual({
      url: 'postgresql://x',
      ssl: { rejectUnauthorized: true },
    });
  });

  it('no activa TLS con otros valores', () => {
    expect(
      connectionOptions({ DB_HOST: 'h', DB_SSL: 'no' }).ssl,
    ).toBeUndefined();
  });
});
