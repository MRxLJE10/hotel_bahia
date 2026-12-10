import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Room } from '../inventory/entities/room.entity';
import { PG_UNIQUE_VIOLATION } from '../inventory/pg-error';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status';
import { Consumption } from './entities/consumption.entity';
import { RoomSupply } from './entities/room-supply.entity';
import { SupplyItem } from './entities/supply-item.entity';
import { SuppliesService } from './supplies.service';
import { SupplyCategory } from './supply-category';

const agua = {
  id: 'i1',
  name: 'Agua 600 ml',
  category: SupplyCategory.Minibar,
  unitPrice: 6000,
  minStock: 2,
} as SupplyItem;
const toallas = {
  id: 'i2',
  name: 'Toallas',
  category: SupplyCategory.Lenceria,
  unitPrice: 0,
  minStock: 2,
} as SupplyItem;
const room101 = { id: 'r1', number: '101' } as Room;
const room102 = { id: 'r2', number: '102' } as Room;

function reservation(status = ReservationStatus.EnCurso): Reservation {
  return { id: 'res1', roomId: 'r1', status } as Reservation;
}

describe('SuppliesService', () => {
  let items: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let stocks: { find: jest.Mock; upsert: jest.Mock };
  let consumptions: {
    find: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let reservations: { findOne: jest.Mock };
  let rooms: { find: jest.Mock; findOne: jest.Mock };
  let update: { affected: number; raw: { quantity: number }[] };
  let builder: Record<string, jest.Mock>;
  let service: SuppliesService;

  beforeEach(() => {
    items = {
      find: jest.fn().mockResolvedValue([agua, toallas]),
      findOne: jest.fn(() => Promise.resolve({ ...agua })),
      create: jest.fn((data: Partial<SupplyItem>) => ({ ...data })),
      save: jest.fn((item: SupplyItem) =>
        Promise.resolve({ id: 'nuevo', ...item }),
      ),
    };
    stocks = {
      find: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue(undefined),
    };
    reservations = { findOne: jest.fn().mockResolvedValue(reservation()) };
    rooms = {
      find: jest.fn().mockResolvedValue([room101, room102]),
      findOne: jest.fn().mockResolvedValue(room101),
    };
    update = { affected: 1, raw: [{ quantity: 1 }] };
    builder = {};
    for (const step of ['update', 'set', 'where', 'returning']) {
      builder[step] = jest.fn(() => builder);
    }
    builder.execute = jest.fn(() => Promise.resolve(update));
    const manager = {
      // En la transacción se usan los mismos repositorios simulados.
      withRepository: jest.fn((repo: unknown) => repo),
      createQueryBuilder: jest.fn(() => builder),
    };
    consumptions = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data: Partial<Consumption>) => ({ ...data })),
      save: jest.fn((c: Consumption) =>
        Promise.resolve({ ...c, id: 'c1', createdAt: new Date(0) }),
      ),
      manager: {
        transaction: jest.fn((work: (m: typeof manager) => unknown) =>
          work(manager),
        ),
      },
    };
    service = new SuppliesService(
      items as unknown as Repository<SupplyItem>,
      stocks as unknown as Repository<RoomSupply>,
      consumptions as unknown as Repository<Consumption>,
      reservations as unknown as Repository<Reservation>,
      rooms as unknown as Repository<Room>,
    );
  });

  describe('ítems', () => {
    it('lista los ítems ordenados por categoría y nombre', async () => {
      await expect(service.listItems()).resolves.toEqual([agua, toallas]);
      expect(items.find).toHaveBeenCalledWith({
        order: { category: 'ASC', name: 'ASC' },
      });
    });

    it('crea un ítem sin espacios sobrantes en el nombre', async () => {
      const dto = {
        name: '  Jugo ',
        category: SupplyCategory.Minibar,
        unitPrice: 5000,
        minStock: 2,
      };
      await expect(service.createItem(dto)).resolves.toMatchObject({
        name: 'Jugo',
      });
    });

    it('responde 409 si el nombre ya existe', async () => {
      items.save.mockRejectedValue({ code: PG_UNIQUE_VIOLATION });
      await expect(
        service.createItem({
          name: 'Agua 600 ml',
          category: SupplyCategory.Minibar,
          unitPrice: 1,
          minStock: 1,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('no oculta otros errores de la base', async () => {
      items.save.mockRejectedValue(new Error('caída'));
      await expect(service.updateItem('i1', { unitPrice: 1 })).rejects.toThrow(
        'caída',
      );
    });

    it('edita precio, mínimo y nombre', async () => {
      await expect(
        service.updateItem('i1', { name: ' Agua ', unitPrice: 6500 }),
      ).resolves.toMatchObject({ name: 'Agua', unitPrice: 6500, minStock: 2 });
      await expect(
        service.updateItem('i1', { minStock: 3 }),
      ).resolves.toMatchObject({ name: 'Agua 600 ml', minStock: 3 });
    });

    it('responde 404 si el ítem no existe', async () => {
      items.findOne.mockResolvedValue(null);
      await expect(service.updateItem('x', {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('existencias', () => {
    it('muestra todos los ítems; los que nunca se repusieron quedan en 0', async () => {
      stocks.find.mockResolvedValue([
        { roomId: 'r1', itemId: 'i1', quantity: 4 },
      ]);
      const stock = await service.roomStock('r1');
      expect(stock.map((s) => [s.item.name, s.quantity, s.low])).toEqual([
        ['Agua 600 ml', 4, false],
        ['Toallas', 0, true],
      ]);
      expect(stocks.find).toHaveBeenCalledWith({ where: { roomId: 'r1' } });
    });

    it('responde 404 si la habitación no existe', async () => {
      rooms.findOne.mockResolvedValue(null);
      await expect(service.roomStock('x')).rejects.toThrow(NotFoundException);
      await expect(service.setStock('x', 'i1', 3)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('repone un ítem dejando la cantidad indicada', async () => {
      await expect(service.setStock('r1', 'i1', 5)).resolves.toMatchObject({
        quantity: 5,
        low: false,
      });
      expect(stocks.upsert).toHaveBeenCalledWith(
        { roomId: 'r1', itemId: 'i1', quantity: 5 },
        ['roomId', 'itemId'],
      );
    });

    it('lista las alertas de existencias bajas por habitación', async () => {
      stocks.find.mockResolvedValue([
        { roomId: 'r1', itemId: 'i1', quantity: 4 },
        { roomId: 'r1', itemId: 'i2', quantity: 3 },
        { roomId: 'r2', itemId: 'i1', quantity: 1 },
      ]);
      const alerts = await service.alerts();
      expect(alerts).toEqual([
        {
          room: { id: 'r2', number: '102' },
          item: {
            id: 'i1',
            name: 'Agua 600 ml',
            category: SupplyCategory.Minibar,
          },
          quantity: 1,
          minStock: 2,
        },
        {
          room: { id: 'r2', number: '102' },
          item: {
            id: 'i2',
            name: 'Toallas',
            category: SupplyCategory.Lenceria,
          },
          quantity: 0,
          minStock: 2,
        },
      ]);
    });
  });

  describe('consumos', () => {
    it('suma los consumos de la reserva', async () => {
      consumptions.find.mockResolvedValue([
        {
          id: 'c1',
          itemId: 'i1',
          item: agua,
          quantity: 2,
          unitPrice: 6000,
          total: 12000,
        },
        {
          id: 'c2',
          itemId: 'i1',
          item: agua,
          quantity: 1,
          unitPrice: 6000,
          total: 6000,
        },
      ]);
      const summary = await service.consumptionsOf('res1');
      expect(summary.total).toBe(18000);
      expect(summary.items).toHaveLength(2);
    });

    it('responde 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.consumptionsOf('x')).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.addConsumption('x', { itemId: 'i1', quantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('descuenta el minibar y carga el consumo a la cuenta', async () => {
      const result = await service.addConsumption('res1', {
        itemId: 'i1',
        quantity: 2,
      });
      expect(result).toMatchObject({
        consumption: {
          item: { id: 'i1', name: 'Agua 600 ml' },
          quantity: 2,
          unitPrice: 6000,
          total: 12000,
        },
        remaining: 1,
        lowStock: true,
      });
      expect(builder.where).toHaveBeenCalledWith(
        'room_id = :roomId AND item_id = :itemId AND quantity >= :qty',
        { roomId: 'r1', itemId: 'i1', qty: 2 },
      );
      expect(consumptions.create).toHaveBeenCalledWith(
        expect.objectContaining({ reservationId: 'res1', roomId: 'r1' }),
      );
    });

    it('no carga nada si no hay existencias suficientes', async () => {
      update.affected = 0;
      await expect(
        service.addConsumption('res1', { itemId: 'i1', quantity: 9 }),
      ).rejects.toThrow(ConflictException);
      expect(consumptions.save).not.toHaveBeenCalled();
    });

    it('responde 404 si el ítem no existe', async () => {
      items.findOne.mockResolvedValue(null);
      await expect(
        service.addConsumption('res1', { itemId: 'x', quantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rechaza ítems que no son del minibar y reservas que no están En curso', async () => {
      items.findOne.mockResolvedValue(toallas);
      await expect(
        service.addConsumption('res1', { itemId: 'i2', quantity: 1 }),
      ).rejects.toThrow(BadRequestException);
      items.findOne.mockResolvedValue(agua);
      reservations.findOne.mockResolvedValue(
        reservation(ReservationStatus.Confirmada),
      );
      await expect(
        service.addConsumption('res1', { itemId: 'i1', quantity: 1 }),
      ).rejects.toThrow(ConflictException);
      expect(builder.execute).not.toHaveBeenCalled();
    });
  });
});
