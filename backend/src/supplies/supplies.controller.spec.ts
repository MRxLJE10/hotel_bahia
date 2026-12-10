import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ConsumptionsController } from './consumptions.controller';
import { SuppliesController } from './supplies.controller';
import { SuppliesService } from './supplies.service';

describe('Controladores de dotación', () => {
  const service = {
    listItems: jest.fn().mockResolvedValue(['items']),
    createItem: jest.fn().mockResolvedValue('creado'),
    updateItem: jest.fn().mockResolvedValue('editado'),
    alerts: jest.fn().mockResolvedValue(['alerta']),
    roomStock: jest.fn().mockResolvedValue(['stock']),
    setStock: jest.fn().mockResolvedValue('repuesto'),
    consumptionsOf: jest.fn().mockResolvedValue('consumos'),
    addConsumption: jest.fn().mockResolvedValue('cargado'),
  };
  let supplies: SuppliesController;
  let consumptions: ConsumptionsController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SuppliesController, ConsumptionsController],
      providers: [{ provide: SuppliesService, useValue: service }],
    })
      // Los permisos por rol se prueban en e2e.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    supplies = moduleRef.get(SuppliesController);
    consumptions = moduleRef.get(ConsumptionsController);
  });

  it('delega los ítems al servicio', async () => {
    const dto = {
      name: 'Jugo',
      category: 'Minibar',
      unitPrice: 5000,
      minStock: 2,
    } as never;
    await expect(supplies.listItems()).resolves.toEqual(['items']);
    await expect(supplies.createItem(dto)).resolves.toBe('creado');
    await expect(supplies.updateItem('i1', { unitPrice: 1 })).resolves.toBe(
      'editado',
    );
    expect(service.updateItem).toHaveBeenCalledWith('i1', { unitPrice: 1 });
  });

  it('delega existencias y alertas al servicio', async () => {
    await expect(supplies.alerts()).resolves.toEqual(['alerta']);
    await expect(supplies.roomStock('r1')).resolves.toEqual(['stock']);
    await expect(supplies.setStock('r1', 'i1', { quantity: 5 })).resolves.toBe(
      'repuesto',
    );
    expect(service.setStock).toHaveBeenCalledWith('r1', 'i1', 5);
  });

  it('delega los consumos al servicio', async () => {
    await expect(consumptions.list('res1')).resolves.toBe('consumos');
    const dto = { itemId: 'i1', quantity: 2 };
    await expect(consumptions.add('res1', dto)).resolves.toBe('cargado');
    expect(service.addConsumption).toHaveBeenCalledWith('res1', dto);
  });
});
