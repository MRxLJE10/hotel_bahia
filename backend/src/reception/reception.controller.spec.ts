import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ReceptionController } from './reception.controller';
import { ReceptionService } from './reception.service';

describe('ReceptionController', () => {
  const service = {
    checkIn: jest.fn().mockResolvedValue('en curso'),
    checkOut: jest.fn().mockResolvedValue('finalizada'),
    roomOptions: jest.fn().mockResolvedValue(['202']),
    changeRoom: jest.fn().mockResolvedValue('cambiada'),
    roomChanges: jest.fn().mockResolvedValue(['cambio']),
  };
  let controller: ReceptionController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ReceptionController],
      providers: [{ provide: ReceptionService, useValue: service }],
    })
      // Los permisos por rol se prueban en e2e.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(ReceptionController);
  });

  it('delega cada acción de recepción al servicio', async () => {
    await expect(controller.checkIn('res1')).resolves.toBe('en curso');
    await expect(controller.checkOut('res1')).resolves.toBe('finalizada');
    await expect(controller.roomOptions('res1')).resolves.toEqual(['202']);
    const dto = { roomId: 'r2', reason: 'Ruido' };
    await expect(controller.changeRoom('res1', dto)).resolves.toBe('cambiada');
    expect(service.changeRoom).toHaveBeenCalledWith('res1', dto);
    await expect(controller.roomChanges('res1')).resolves.toEqual(['cambio']);
  });
});
