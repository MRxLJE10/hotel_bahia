import { Reflector } from '@nestjs/core';
import { AuthUser } from '../auth/jwt-payload';
import { Role } from '../auth/role.enum';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ReservationStatus } from './reservation-status';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

describe('ReservationsController', () => {
  const user: AuthUser = { id: 'u1', email: 'u@h.co', role: Role.Huesped };
  const service = {
    create: jest.fn().mockResolvedValue('creada'),
    findAll: jest.fn().mockResolvedValue(['lista']),
    findOne: jest.fn().mockResolvedValue('una'),
    findByCode: jest.fn().mockResolvedValue('por código'),
    confirm: jest.fn().mockResolvedValue('confirmada'),
    cancel: jest.fn().mockResolvedValue('cancelada'),
  };
  const controller = new ReservationsController(
    service as unknown as ReservationsService,
  );

  it('delega cada ruta en el servicio con el usuario autenticado', async () => {
    const dto = {
      roomId: 'r1',
      checkIn: '2027-02-01',
      checkOut: '2027-02-02',
      guests: 1,
    };
    await expect(controller.create(dto, user)).resolves.toBe('creada');
    expect(service.create).toHaveBeenCalledWith(dto, user);

    const query = { status: ReservationStatus.Pendiente };
    await expect(controller.findAll(query, user)).resolves.toEqual(['lista']);
    expect(service.findAll).toHaveBeenCalledWith(query, user);

    await expect(controller.findOne('id1', user)).resolves.toBe('una');
    await expect(controller.findByCode('BAH-X', user)).resolves.toBe(
      'por código',
    );
    await expect(controller.confirm('id1', user)).resolves.toBe('confirmada');
    await expect(controller.cancel('id1', user)).resolves.toBe('cancelada');
  });

  it('solo el personal confirma; el resto exige sesión', () => {
    const reflector = new Reflector();
    const proto = ReservationsController.prototype;
    const rolesOf = (handler: (...args: never[]) => unknown) =>
      reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
        handler,
        ReservationsController,
      ]);
    expect(rolesOf(proto.confirm)).toEqual([
      Role.Recepcionista,
      Role.Administrador,
    ]);
    expect(rolesOf(proto.create)).toEqual([]);
    expect(rolesOf(proto.cancel)).toEqual([]);
  });
});
