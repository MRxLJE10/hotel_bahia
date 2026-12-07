import { jwtSecret } from './jwt-secret';

describe('jwtSecret', () => {
  it('devuelve el secreto si es suficientemente largo', () => {
    const secret = 'x'.repeat(32);
    expect(jwtSecret({ JWT_SECRET: secret })).toBe(secret);
  });

  it.each([undefined, '', 'corto'])('falla con %p', (value) => {
    expect(() => jwtSecret({ JWT_SECRET: value })).toThrow(/JWT_SECRET/);
  });
});
