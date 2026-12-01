import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RoomStatus } from '../entities/room-status.enum';
import { RoomType } from '../entities/room-type.entity';
import { Room } from '../entities/room.entity';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/catalog-query.dto';

function buildType(
  name: string,
  capacity: number,
  rate: number,
  statuses: RoomStatus[],
): RoomType {
  return Object.assign(new RoomType(), {
    id: `id-${name}`,
    name,
    capacity,
    rate,
    amenities: [],
    imageUrls: [],
    rooms: statuses.map((status, index) =>
      Object.assign(new Room(), { id: `${name}-${index}`, status }),
    ),
  });
}

const roomTypes = [
  buildType('Sencilla', 1, 150000, [
    RoomStatus.Disponible,
    RoomStatus.Disponible,
  ]),
  buildType('Doble', 2, 220000, [
    RoomStatus.Disponible,
    RoomStatus.EnMantenimiento,
  ]),
  buildType('Suite', 4, 380000, [RoomStatus.EnMantenimiento]),
  buildType('Familiar', 5, 450000, [RoomStatus.Ocupada]),
];

describe('CatalogService', () => {
  let service: CatalogService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CatalogService,
        {
          provide: getRepositoryToken(RoomType),
          useValue: { find: () => Promise.resolve(roomTypes) },
        },
      ],
    }).compile();
    service = moduleRef.get(CatalogService);
  });

  const names = async (query: CatalogQueryDto) =>
    (await service.search(query)).map((item) => item.name);

  it('omite los tipos cuyas habitaciones están todas en mantenimiento', async () => {
    await expect(names({})).resolves.toEqual(['Sencilla', 'Doble', 'Familiar']);
  });

  it('cuenta solo las habitaciones reservables', async () => {
    const items = await service.search({});
    expect(items.map((item) => item.availableRooms)).toEqual([2, 1, 1]);
  });

  it('filtra por número de huéspedes', async () => {
    await expect(names({ guests: 3 })).resolves.toEqual(['Familiar']);
  });

  it('filtra por tipo sin distinguir mayúsculas', async () => {
    await expect(names({ type: 'dOBle' })).resolves.toEqual(['Doble']);
  });

  it('filtra por rango de precio', async () => {
    await expect(
      names({ minPrice: 200000, maxPrice: 300000 }),
    ).resolves.toEqual(['Doble']);
  });

  it('acepta un rango de fechas válido', async () => {
    await expect(
      names({ checkIn: '2026-12-10', checkOut: '2026-12-12' }),
    ).resolves.toHaveLength(3);
  });

  it('rechaza un rango de precio invertido', async () => {
    await expect(
      service.search({ minPrice: 500, maxPrice: 100 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza fechas incompletas', async () => {
    await expect(
      service.search({ checkIn: '2026-12-10' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza una salida anterior a la entrada', async () => {
    await expect(
      service.search({ checkIn: '2026-12-12', checkOut: '2026-12-10' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});