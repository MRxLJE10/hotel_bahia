import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RoomStatus } from '../entities/room-status.enum';
import { Room } from '../entities/room.entity';
import { RoomsService } from './rooms.service';

class FakeRepository {
  items: Room[] = [];
  failWith?: Error;

  find(options: { where: Partial<Room> }): Promise<Room[]> {
    const filters = Object.entries(options.where);
    return Promise.resolve(
      this.items.filter((room) =>
        filters.every(([key, value]) => room[key as keyof Room] === value),
      ),
    );
  }

  findOne(options: { where: { id: string } }): Promise<Room | null> {
    return this.findOneBy(options.where);
  }

  findOneBy(where: { id: string }): Promise<Room | null> {
    return Promise.resolve(
      this.items.find((room) => room.id === where.id) ?? null,
    );
  }

  create(data: Partial<Room>): Room {
    return Object.assign(new Room(), data);
  }

  save(entity: Room): Promise<Room> {
    if (this.failWith) {
      return Promise.reject(this.failWith);
    }
    if (!entity.id) {
      entity.id = `id-${this.items.length + 1}`;
    }
    if (!this.items.includes(entity)) {
      this.items.push(entity);
    }
    return Promise.resolve(entity);
  }

  remove(entity: Room): Promise<Room> {
    if (this.failWith) {
      return Promise.reject(this.failWith);
    }
    this.items = this.items.filter((item) => item !== entity);
    return Promise.resolve(entity);
  }
}

const pgError = (code?: string) => Object.assign(new Error('pg'), { code });

const typeId = '11111111-1111-4111-8111-111111111111';
const otherTypeId = '22222222-2222-4222-8222-222222222222';

describe('RoomsService', () => {
  let service: RoomsService;
  let repo: FakeRepository;

  beforeEach(async () => {
    repo = new FakeRepository();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RoomsService,
        { provide: getRepositoryToken(Room), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(RoomsService);
  });

  it('lista todas las habitaciones sin filtros', async () => {
    await service.create({ number: '101', roomTypeId: typeId });
    await service.create({ number: '201', roomTypeId: otherTypeId });
    await expect(service.findAll({})).resolves.toHaveLength(2);
  });

  it('filtra por estado y por tipo', async () => {
    await service.create({ number: '101', roomTypeId: typeId });
    await service.create({
      number: '201',
      roomTypeId: otherTypeId,
      status: RoomStatus.EnMantenimiento,
    });
    const byStatus = await service.findAll({
      status: RoomStatus.EnMantenimiento,
    });
    expect(byStatus.map((room) => room.number)).toEqual(['201']);
    const byType = await service.findAll({ roomTypeId: typeId });
    expect(byType.map((room) => room.number)).toEqual(['101']);
  });

  it('crea una habitación y le asigna id', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    expect(created.id).toBe('id-1');
    expect(created.number).toBe('101');
  });

  it('lanza 404 si la habitación no existe', async () => {
    await expect(service.findOne('no-existe')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lanza 409 si el número ya existe', async () => {
    repo.failWith = pgError('23505');
    await expect(
      service.create({ number: '101', roomTypeId: typeId }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lanza 400 si el tipo de habitación no existe', async () => {
    repo.failWith = pgError('23503');
    await expect(
      service.create({ number: '101', roomTypeId: typeId }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('actualiza solo los campos enviados', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    const updated = await service.update(created.id, {
      status: RoomStatus.EnMantenimiento,
      number: undefined,
    });
    expect(updated.status).toBe(RoomStatus.EnMantenimiento);
    expect(updated.number).toBe('101');
  });

  it('lanza 404 al actualizar una habitación inexistente', async () => {
    await expect(service.update('no-existe', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lanza 409 al actualizar con un número repetido', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    repo.failWith = pgError('23505');
    await expect(
      service.update(created.id, { number: '102' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lanza 400 al actualizar con un tipo inexistente', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    repo.failWith = pgError('23503');
    await expect(
      service.update(created.id, { roomTypeId: otherTypeId }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('elimina una habitación', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    await service.remove(created.id);
    await expect(service.findAll({})).resolves.toHaveLength(0);
  });

  it('lanza 404 al eliminar una habitación inexistente', async () => {
    await expect(service.remove('no-existe')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lanza 409 si la habitación tiene reservas asociadas', async () => {
    const created = await service.create({ number: '101', roomTypeId: typeId });
    repo.failWith = pgError('23503');
    await expect(service.remove(created.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('propaga los errores que no son de PostgreSQL', async () => {
    repo.failWith = pgError();
    await expect(
      service.create({ number: '101', roomTypeId: typeId }),
    ).rejects.toThrow('pg');
  });
});