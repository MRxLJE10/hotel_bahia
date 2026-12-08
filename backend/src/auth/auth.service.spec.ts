import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { AuthService } from './auth.service';
import { User } from './entities/user.entity';
import { hashPassword } from './password';
import { Role } from './role.enum';

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  let repo: {
    create: jest.Mock;
    save: jest.Mock;
    findOneBy: jest.Mock;
  };
  let service: AuthService;

  beforeEach(() => {
    repo = {
      create: jest.fn((data: Partial<User>) => ({ id: 'u1', ...data })),
      save: jest.fn((user: User) => Promise.resolve(user)),
      findOneBy: jest.fn(),
    };
    service = new AuthService(repo as unknown as Repository<User>, jwt);
  });

  describe('register', () => {
    it('crea siempre un huésped, con correo en minúscula y clave hasheada', async () => {
      const res = await service.register({
        fullName: '  Ana Pérez ',
        email: 'Ana@Correo.CO',
        password: 'clave-segura',
      });
      const saved = repo.save.mock.calls[0][0] as User;
      expect(saved.role).toBe(Role.Huesped);
      expect(saved.email).toBe('ana@correo.co');
      expect(saved.fullName).toBe('Ana Pérez');
      expect(saved.passwordHash).not.toContain('clave-segura');
      expect(res.user).toEqual({
        id: 'u1',
        email: 'ana@correo.co',
        fullName: 'Ana Pérez',
        role: Role.Huesped,
      });
      expect(res.user).not.toHaveProperty('passwordHash');
      const payload = await jwt.verifyAsync<{ sub: string; role: Role }>(
        res.accessToken,
      );
      expect(payload).toMatchObject({ sub: 'u1', role: Role.Huesped });
    });

    it('responde 409 si el correo ya existe', async () => {
      repo.save.mockRejectedValue({ driverError: { code: '23505' } });
      await expect(
        service.register({
          fullName: 'A',
          email: 'a@b.co',
          password: '12345678',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('propaga otros errores de base de datos', async () => {
      const error = new Error('caída');
      repo.save.mockRejectedValue(error);
      await expect(
        service.register({
          fullName: 'A',
          email: 'a@b.co',
          password: '12345678',
        }),
      ).rejects.toBe(error);
    });
  });

  describe('login', () => {
    it('entrega token con credenciales correctas', async () => {
      repo.findOneBy.mockResolvedValue({
        id: 'u2',
        email: 'admin@hotel.co',
        fullName: 'Admin',
        role: Role.Administrador,
        passwordHash: await hashPassword('clave-admin'),
      });
      const res = await service.login({
        email: 'ADMIN@hotel.co',
        password: 'clave-admin',
      });
      expect(repo.findOneBy).toHaveBeenCalledWith({ email: 'admin@hotel.co' });
      expect(res.user.role).toBe(Role.Administrador);
      expect(res.accessToken).toEqual(expect.any(String));
    });

    it('rechaza una clave incorrecta', async () => {
      repo.findOneBy.mockResolvedValue({
        passwordHash: await hashPassword('clave-admin'),
      });
      await expect(
        service.login({ email: 'admin@hotel.co', password: 'otra' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza un correo que no existe con el mismo mensaje', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(
        service.login({ email: 'nadie@hotel.co', password: 'x' }),
      ).rejects.toThrow('Credenciales inválidas');
    });
  });

  describe('me', () => {
    it('devuelve el usuario sin el hash', async () => {
      repo.findOneBy.mockResolvedValue({
        id: 'u1',
        email: 'a@b.co',
        fullName: 'A',
        role: Role.Huesped,
        passwordHash: 'scrypt$..',
      });
      await expect(service.me('u1')).resolves.toEqual({
        id: 'u1',
        email: 'a@b.co',
        fullName: 'A',
        role: Role.Huesped,
      });
    });

    it('responde 404 si el usuario ya no existe', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(service.me('u1')).rejects.toThrow(NotFoundException);
    });
  });
});
