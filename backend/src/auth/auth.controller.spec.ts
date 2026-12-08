import { Reflector } from '@nestjs/core';
import { RoomTypesController } from '../inventory/room-types/room-types.controller';
import { RoomsController } from '../inventory/rooms/rooms.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Role } from './role.enum';
import { ROLES_KEY } from './roles.decorator';

describe('AuthController', () => {
  const service = {
    register: jest.fn().mockResolvedValue('registrado'),
    login: jest.fn().mockResolvedValue('logueado'),
    me: jest.fn().mockResolvedValue('yo'),
  };
  const controller = new AuthController(service as unknown as AuthService);

  it('delega registro, login y perfil en el servicio', async () => {
    const register = { fullName: 'A', email: 'a@b.co', password: '12345678' };
    await expect(controller.register(register)).resolves.toBe('registrado');
    expect(service.register).toHaveBeenCalledWith(register);

    const login = { email: 'a@b.co', password: 'x' };
    await expect(controller.login(login)).resolves.toBe('logueado');
    expect(service.login).toHaveBeenCalledWith(login);

    await expect(
      controller.me({ id: 'u1', email: 'a@b.co', role: Role.Huesped }),
    ).resolves.toBe('yo');
    expect(service.me).toHaveBeenCalledWith('u1');
  });
});

// Verifica qué roles exige cada ruta del inventario (RF-08).
describe('roles exigidos en el inventario', () => {
  const reflector = new Reflector();
  const rolesOf = (
    cls: abstract new (...args: never[]) => unknown,
    handler: (...args: never[]) => unknown,
  ) =>
    reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [handler, cls]);

  it('solo el administrador modifica tipos; leerlos es público', () => {
    const proto = RoomTypesController.prototype;
    expect(rolesOf(RoomTypesController, proto.findAll)).toBeUndefined();
    for (const handler of [proto.create, proto.update, proto.remove]) {
      expect(rolesOf(RoomTypesController, handler)).toEqual([
        Role.Administrador,
      ]);
    }
  });

  it('el personal lee habitaciones y solo el administrador las modifica', () => {
    const proto = RoomsController.prototype;
    expect(rolesOf(RoomsController, proto.findAll)).toEqual([
      Role.Recepcionista,
      Role.Administrador,
    ]);
    for (const handler of [proto.create, proto.update, proto.remove]) {
      expect(rolesOf(RoomsController, handler)).toEqual([Role.Administrador]);
    }
  });
});
