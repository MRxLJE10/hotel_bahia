import { hashPassword, verifyPassword } from './password';

describe('password', () => {
  it('genera un hash distinto cada vez y lo verifica', async () => {
    const a = await hashPassword('secreto-123');
    const b = await hashPassword('secreto-123');
    expect(a).not.toEqual(b);
    expect(a.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('secreto-123', a)).resolves.toBe(true);
  });

  it('rechaza una contraseña incorrecta', async () => {
    const hash = await hashPassword('secreto-123');
    await expect(verifyPassword('otra-clave', hash)).resolves.toBe(false);
  });

  it.each(['', 'texto-plano', 'bcrypt$aa$bb', 'scrypt$$', 'scrypt$aa'])(
    'rechaza un hash con formato inválido: %p',
    async (stored) => {
      await expect(verifyPassword('x', stored)).resolves.toBe(false);
    },
  );
});
