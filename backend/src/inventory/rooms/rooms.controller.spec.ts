import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { RoomStatus } from '../entities/room-status.enum';
import { Room } from '../entities/room.entity';
import { CreateRoomDto } from './dto/create-room.dto';
import { FindRoomsQueryDto } from './dto/find-rooms-query.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

const room = Object.assign(new Room(), { id: 'id-1', number: '101' });
let lastQuery: FindRoomsQueryDto | undefined;

const fakeService = {
  findAll: (query: FindRoomsQueryDto) => {
    lastQuery = query;
    return Promise.resolve([room]);
  },
  findOne: (id: string) => Promise.resolve(Object.assign(new Room(), { id })),
  create: (dto: CreateRoomDto) =>
    Promise.resolve(Object.assign(new Room(), dto, { id: 'id-nuevo' })),
  update: (id: string, dto: UpdateRoomDto) =>
    Promise.resolve(Object.assign(new Room(), dto, { id })),
  remove: () => Promise.resolve(),
};

describe('RoomsController', () => {
  let controller: RoomsController;

  beforeEach(async () => {
    lastQuery = undefined;
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomsController],
      providers: [{ provide: RoomsService, useValue: fakeService }],
    })
      // Los permisos por rol se prueban en auth y en e2e.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(RoomsController);
  });

  it('lista las habitaciones y pasa los filtros al servicio', async () => {
    const query = { status: RoomStatus.Disponible };
    await expect(controller.findAll(query)).resolves.toEqual([room]);
    expect(lastQuery).toBe(query);
  });

  it('consulta una habitación por id', async () => {
    const found = await controller.findOne('id-9');
    expect(found.id).toBe('id-9');
  });

  it('crea una habitación', async () => {
    const created = await controller.create({
      number: '401',
      roomTypeId: '11111111-1111-4111-8111-111111111111',
    });
    expect(created.id).toBe('id-nuevo');
    expect(created.number).toBe('401');
  });

  it('actualiza una habitación por id', async () => {
    const updated = await controller.update('id-1', {
      status: RoomStatus.EnLimpieza,
    });
    expect(updated.id).toBe('id-1');
    expect(updated.status).toBe(RoomStatus.EnLimpieza);
  });

  it('elimina una habitación', async () => {
    await expect(controller.remove('id-1')).resolves.toBeUndefined();
  });
});
