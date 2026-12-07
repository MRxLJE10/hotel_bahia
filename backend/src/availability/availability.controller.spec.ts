import { Reflector } from '@nestjs/core';
import { Role } from '../auth/role.enum';
import { ROLES_KEY } from '../auth/roles.decorator';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

describe('AvailabilityController', () => {
  const service = {
    freeRooms: jest.fn().mockResolvedValue('libres'),
    monthlyCalendar: jest.fn().mockResolvedValue('calendario'),
  };
  const controller = new AvailabilityController(
    service as unknown as AvailabilityService,
  );
  const reflector = new Reflector();

  it('delega en el servicio', async () => {
    const query = { checkIn: '2027-02-01', checkOut: '2027-02-02' };
    await expect(controller.freeRooms(query)).resolves.toBe('libres');
    expect(service.freeRooms).toHaveBeenCalledWith(query);

    await expect(controller.calendar({ month: '2027-06' })).resolves.toBe(
      'calendario',
    );
    expect(service.monthlyCalendar).toHaveBeenCalledWith('2027-06');
  });

  it('la disponibilidad es pública y el calendario es solo para el personal', () => {
    expect(
      reflector.get<Role[] | undefined>(ROLES_KEY, controller.freeRooms),
    ).toBeUndefined();
    expect(reflector.get<Role[]>(ROLES_KEY, controller.calendar)).toEqual([
      Role.Recepcionista,
      Role.Administrador,
    ]);
  });
});
