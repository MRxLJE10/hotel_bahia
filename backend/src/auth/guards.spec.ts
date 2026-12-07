import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Role } from './role.enum';
import { RolesGuard } from './roles.guard';

function contextFor(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  const guard = new JwtAuthGuard(jwt);

  it('acepta un token válido y deja el usuario en la petición', async () => {
    const token = await jwt.signAsync({
      sub: 'u1',
      email: 'a@b.co',
      role: Role.Huesped,
    });
    const request: Record<string, unknown> = {
      headers: { authorization: `Bearer ${token}` },
    };
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'u1',
      email: 'a@b.co',
      role: Role.Huesped,
    });
  });

  it.each([undefined, 'Bearer', 'Basic abc', 'abc'])(
    'rechaza la cabecera %p',
    async (authorization) => {
      await expect(
        guard.canActivate(contextFor({ headers: { authorization } })),
      ).rejects.toThrow(UnauthorizedException);
    },
  );

  it('rechaza un token firmado con otro secreto', async () => {
    const other = new JwtService({ secret: 'y'.repeat(32) });
    const token = await other.signAsync({ sub: 'u1' });
    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toThrow('Token inválido o vencido');
  });
});

describe('RolesGuard', () => {
  function guardWith(roles: Role[] | undefined): RolesGuard {
    const reflector = {
      getAllAndOverride: () => roles,
    } as unknown as Reflector;
    return new RolesGuard(reflector);
  }

  it('deja pasar si la ruta no exige roles', () => {
    expect(guardWith(undefined).canActivate(contextFor({}))).toBe(true);
    expect(guardWith([]).canActivate(contextFor({}))).toBe(true);
  });

  it('deja pasar si el usuario tiene uno de los roles', () => {
    const ctx = contextFor({ user: { role: Role.Administrador } });
    expect(
      guardWith([Role.Recepcionista, Role.Administrador]).canActivate(ctx),
    ).toBe(true);
  });

  it('prohíbe el acceso con otro rol o sin usuario', () => {
    const guard = guardWith([Role.Administrador]);
    expect(() =>
      guard.canActivate(contextFor({ user: { role: Role.Huesped } })),
    ).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextFor({}))).toThrow(ForbiddenException);
  });
});
