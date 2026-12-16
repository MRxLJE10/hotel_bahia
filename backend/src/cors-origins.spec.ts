import { corsOrigins, DEFAULT_CORS_ORIGINS } from './cors-origins';

describe('orígenes de CORS', () => {
  it('usa localhost cuando no se define CORS_ORIGIN', () => {
    expect(corsOrigins(undefined)).toEqual(DEFAULT_CORS_ORIGINS);
    expect(corsOrigins('  ')).toEqual(DEFAULT_CORS_ORIGINS);
  });

  it('separa varios orígenes y quita espacios', () => {
    expect(
      corsOrigins(' https://a.onrender.com , http://localhost:4200 '),
    ).toEqual(['https://a.onrender.com', 'http://localhost:4200']);
  });
});
