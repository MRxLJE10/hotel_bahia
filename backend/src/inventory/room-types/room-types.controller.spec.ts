import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { RoomType } from '../entities/room-type.entity';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';
import { RoomTypesController } from './room-types.controller';
import { RoomTypesService } from './room-types.service';

const roomType = Object.assign(new RoomType(), {
  id: 'id-1',
  name: 'Sencilla',
});

const fakeService = {
  findAll: () => Promise.resolve([roomType]),
  findOne: (id: string) =>
    Promise.resolve(Object.assign(new RoomType(), { id })),
  create: (dto: CreateRoomTypeDto) =>
    Promise.resolve(Object.assign(new RoomType(), dto, { id: 'id-nuevo' })),
  update: (id: string, dto: UpdateRoomTypeDto) =>
    Promise.resolve(Object.assign(new RoomType(), dto, { id })),
  remove: () => Promise.resolve(),
};

describe('RoomTypesController', () => {
  let controller: RoomTypesController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomTypesController],
      providers: [{ provide: RoomTypesService, useValue: fakeService }],
    })
      // Los permisos por rol se prueban en auth y en e2e.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(RoomTypesController);
  });

  it('lista los tipos', async () => {
    await expect(controller.findAll()).resolves.toEqual([roomType]);
  });

  it('consulta un tipo por id', async () => {
    const found = await controller.findOne('id-9');
    expect(found.id).toBe('id-9');
  });

  it('crea un tipo con los datos recibidos', async () => {
    const created = await controller.create({
      name: 'Familiar',
      capacity: 5,
      rate: 450000,
    });
    expect(created.id).toBe('id-nuevo');
    expect(created.name).toBe('Familiar');
  });

  it('actualiza un tipo por id', async () => {
    const updated = await controller.update('id-1', { rate: 500000 });
    expect(updated.id).toBe('id-1');
    expect(updated.rate).toBe(500000);
  });

  it('elimina un tipo', async () => {
    await expect(controller.remove('id-1')).resolves.toBeUndefined();
  });
});
