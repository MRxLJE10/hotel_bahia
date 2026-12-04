import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RoomType } from '../entities/room-type.entity';
import { RoomTypesService } from './room-types.service';

class FakeRepository {
  items: RoomType[] = [];
  failWith?: Error;

  find(): Promise<RoomType[]> {
    return Promise.resolve([...this.items]);
  }

  findOneBy(where: { id: string }): Promise<RoomType | null> {
    return Promise.resolve(
      this.items.find((item) => item.id === where.id) ?? null,
    );
  }

  create(data: Partial<RoomType>): RoomType {
    return Object.assign(new RoomType(), data);
  }

  save(entity: RoomType): Promise<RoomType> {
    if (this.failWith) {
      return Promise.reject(this.failWith);
    }
    if (!entity.id) {
      entity.id = 'id-nuevo';
    }
    if (!this.items.includes(entity)) {
      this.items.push(entity);
    }
    return Promise.resolve(entity);
  }

  remove(entity: RoomType): Promise<RoomType> {
    if (this.failWith) {
      return Promise.reject(this.failWith);
    }
    this.items = this.items.filter((item) => item !== entity);
    return Promise.resolve(entity);
  }
}

const pgError = (code?: string) => Object.assign(new Error('pg'), { code });

describe('RoomTypesService', () => {
  let service: RoomTypesService;
  let repo: FakeRepository;
  const dto = { name: 'Sencilla', capacity: 1, rate: 150000 };

  beforeEach(async () => {
    repo = new FakeRepository();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RoomTypesService,
        { provide: getRepositoryToken(RoomType), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(RoomTypesService);
  });

  it('lista los tipos', async () => {
    await service.create(dto);
    await expect(service.findAll()).resolves.toHaveLength(1);
  });

  it('crea un tipo y le asigna id', async () => {
    const created = await service.create(dto);
    expect(created.id).toBe('id-nuevo');
    expect(created.name).toBe('Sencilla');
  });

  it('lanza 404 si el tipo no existe', async () => {
    await expect(service.findOne('no-existe')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lanza 409 si el nombre ya existe', async () => {
    repo.failWith = pgError('23505');
    await expect(service.create(dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('actualiza solo los campos enviados', async () => {
    const created = await service.create(dto);
    const updated = await service.update(created.id, {
      rate: 200000,
      name: undefined,
    });
    expect(updated.rate).toBe(200000);
    expect(updated.name).toBe('Sencilla');
  });

  it('lanza 409 al actualizar con un nombre repetido', async () => {
    const created = await service.create(dto);
    repo.failWith = pgError('23505');
    await expect(
      service.update(created.id, { name: 'Doble' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('elimina un tipo', async () => {
    const created = await service.create(dto);
    await service.remove(created.id);
    await expect(service.findAll()).resolves.toHaveLength(0);
  });

  it('lanza 409 si el tipo tiene habitaciones', async () => {
    const created = await service.create(dto);
    repo.failWith = pgError('23503');
    await expect(service.remove(created.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('propaga los errores que no son de PostgreSQL', async () => {
    repo.failWith = pgError();
    await expect(service.create(dto)).rejects.toThrow('pg');
  });
});