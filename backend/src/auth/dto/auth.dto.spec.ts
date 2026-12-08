import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

async function errorsOf<T extends object>(
  cls: new () => T,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body));
  return errors.map((e) => e.property);
}

describe('DTOs de autenticación', () => {
  it('acepta un registro válido', async () => {
    await expect(
      errorsOf(RegisterDto, {
        fullName: 'Ana',
        email: 'ana@correo.co',
        password: '12345678',
      }),
    ).resolves.toEqual([]);
  });

  it('rechaza correo inválido y clave corta en el registro', async () => {
    await expect(
      errorsOf(RegisterDto, { fullName: 'Ana', email: 'no', password: '123' }),
    ).resolves.toEqual(['email', 'password']);
  });

  it('exige correo y clave en el login', async () => {
    await expect(errorsOf(LoginDto, {})).resolves.toEqual([
      'email',
      'password',
    ]);
  });
});
