import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { PG_EXCLUSION_VIOLATION } from '../inventory/pg-error';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status';
import { RoomChange } from './entities/room-change.entity';
import { ReceptionService } from './reception.service';

// 10 de febrero de 2027, 10:00 en Colombia.
const NOW = new Date('2027-02-10T15:00:00Z');

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res1',
    code: 'BAH-AAAAAA',
    roomId: 'r1',
    guestId: 'g1',
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 2,
    nights: 2,
    total: 200000,
    status: ReservationStatus.Confirmada,
    cancellationFee: 0,
    cancelledAt: null,
    checkedInAt: null,
    checkedOutAt: null,
    createdAt: NOW,
    ...overrides,
  } as Reservation;
}

function makeRoom(id: string, overrides: Partial<Room> = {}): Room {
  return {
    id,
    number: id === 'r1' ? '101' : '202',
    roomTypeId: 't1',
    status: RoomStatus.Disponible,
    roomType: { id: 't1', name: 'Doble', capacity: 2, rate: 100000 },
    ...overrides,
  } as Room;
}

describe('ReceptionService', () => {
  let reservation: Reservation;
  let reservations: {
    findOne: jest.Mock;
    findOneOrFail: jest.Mock;
    find: jest.Mock;
    count: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let rooms: { find: jest.Mock };
  let changes: { create: jest.Mock; save: jest.Mock; find: jest.Mock };
  let manager: { withRepository: jest.Mock; save: jest.Mock };
  let service: ReceptionService;

  beforeEach(() => {
    reservation = makeReservation();
    manager = {
      withRepository: jest.fn((repo: unknown) => repo),
      save: jest.fn((entities: unknown) => Promise.resolve(entities)),
    };
    reservations = {
      findOne: jest.fn(() => Promise.resolve(reservation)),
      findOneOrFail: jest.fn(() => Promise.resolve(reservation)),
      find: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      manager: {
        transaction: jest.fn((work: (m: typeof manager) => unknown) =>
          work(manager),
        ),
      },
    };
    rooms = { find: jest.fn(() => Promise.resolve([makeRoom('r1')])) };
    changes = {
      create: jest.fn((data: Partial<RoomChange>) => ({ ...data })),
      save: jest.fn((c: RoomChange) => Promise.resolve(c)),
      find: jest.fn().mockResolvedValue([]),
    };
    service = new ReceptionService(
      reservations as unknown as Repository<Reservation>,
      rooms as unknown as Repository<Room>,
      changes as unknown as Repository<RoomChange>,
      () => NOW,
    );
  });

  describe('check-in', () => {
    it('deja la reserva En curso y la habitación Ocupada', async () => {
      const room = makeRoom('r1');
      rooms.find.mockResolvedValue([room]);
      const view = await service.checkIn('res1');
      expect(view.status).toBe(ReservationStatus.EnCurso);
      expect(view.checkedInAt).toEqual(NOW);
      expect(room.status).toBe(RoomStatus.Ocupada);
      expect(manager.save).toHaveBeenCalledWith([reservation, room]);
    });

    it('exige que la reserva esté confirmada', async () => {
      reservation = makeReservation({ status: ReservationStatus.Pendiente });
      await expect(service.checkIn('res1')).rejects.toThrow(ConflictException);
    });

    it('no permite el check-in antes del día de llegada', async () => {
      reservation = makeReservation({
        checkIn: '2027-02-11',
        checkOut: '2027-02-13',
      });
      await expect(service.checkIn('res1')).rejects.toThrow(
        'desde el 2027-02-11',
      );
    });

    it('no aloja en una habitación en mantenimiento', async () => {
      rooms.find.mockResolvedValue([
        makeRoom('r1', { status: RoomStatus.EnMantenimiento }),
      ]);
      await expect(service.checkIn('res1')).rejects.toThrow('mantenimiento');
    });

    it('responde 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.checkIn('x')).rejects.toThrow(NotFoundException);
    });
  });

  describe('check-out', () => {
    it('finaliza la reserva y deja la habitación En limpieza', async () => {
      reservation = makeReservation({ status: ReservationStatus.EnCurso });
      const room = makeRoom('r1', { status: RoomStatus.Ocupada });
      rooms.find.mockResolvedValue([room]);
      const view = await service.checkOut('res1');
      expect(view.status).toBe(ReservationStatus.Finalizada);
      expect(view.checkedOutAt).toEqual(NOW);
      expect(room.status).toBe(RoomStatus.EnLimpieza);
    });

    it('solo hace check-out de reservas En curso', async () => {
      await expect(service.checkOut('res1')).rejects.toThrow(ConflictException);
    });
  });

  describe('opciones de habitación', () => {
    it('ofrece habitaciones libres, con capacidad y sin mantenimiento', async () => {
      rooms.find.mockResolvedValue([
        makeRoom('r1'),
        makeRoom('r2'),
        makeRoom('r3', { number: '303' }),
        makeRoom('r4', { number: '404', status: RoomStatus.EnMantenimiento }),
        makeRoom('r5', {
          number: '505',
          roomType: {
            id: 't2',
            name: 'Sencilla',
            capacity: 1,
            rate: 1,
          } as never,
        }),
      ]);
      reservations.find.mockResolvedValue([{ roomId: 'r3' }]);
      const options = await service.roomOptions('res1');
      expect(options.map((o) => o.number)).toEqual(['202']);
    });

    it('no ofrece cambios para reservas finalizadas', async () => {
      reservation = makeReservation({ status: ReservationStatus.Finalizada });
      await expect(service.roomOptions('res1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('responde 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.roomOptions('x')).rejects.toThrow(NotFoundException);
      await expect(service.roomChanges('x')).rejects.toThrow(NotFoundException);
    });
  });

  describe('cambio de habitación', () => {
    const dto = { roomId: 'r2', reason: '  Aire dañado ' };

    it('pasa una reserva confirmada sin tocar el estado de las habitaciones', async () => {
      const from = makeRoom('r1');
      const to = makeRoom('r2');
      rooms.find.mockResolvedValue([from, to]);
      const view = await service.changeRoom('res1', dto);
      expect(reservation.roomId).toBe('r2');
      expect(view.room).toBeNull();
      expect(manager.save).toHaveBeenCalledWith([reservation]);
      expect(changes.create).toHaveBeenCalledWith({
        reservationId: 'res1',
        fromRoomId: 'r1',
        toRoomId: 'r2',
        reason: 'Aire dañado',
      });
    });

    it('con el huésped alojado, libera la habitación anterior y ocupa la nueva', async () => {
      reservation = makeReservation({ status: ReservationStatus.EnCurso });
      const from = makeRoom('r1', { status: RoomStatus.Ocupada });
      const to = makeRoom('r2');
      rooms.find.mockResolvedValue([from, to]);
      await service.changeRoom('res1', { roomId: 'r2' });
      expect(from.status).toBe(RoomStatus.EnLimpieza);
      expect(to.status).toBe(RoomStatus.Ocupada);
      expect(changes.create).toHaveBeenCalledWith(
        expect.objectContaining({ reason: null }),
      );
    });

    it('rechaza la misma habitación', async () => {
      await expect(
        service.changeRoom('res1', { roomId: 'r1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('responde 404 si la habitación nueva no existe', async () => {
      rooms.find.mockResolvedValue([makeRoom('r1')]);
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rechaza habitaciones en mantenimiento o sin capacidad', async () => {
      rooms.find.mockResolvedValue([
        makeRoom('r1'),
        makeRoom('r2', { status: RoomStatus.EnMantenimiento }),
      ]);
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        ConflictException,
      );
      rooms.find.mockResolvedValue([
        makeRoom('r1'),
        makeRoom('r2', {
          roomType: {
            id: 't2',
            name: 'Sencilla',
            capacity: 1,
            rate: 1,
          } as never,
        }),
      ]);
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rechaza habitaciones reservadas en esas fechas', async () => {
      rooms.find.mockResolvedValue([makeRoom('r1'), makeRoom('r2')]);
      reservations.count.mockResolvedValue(1);
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        'ya está reservada',
      );
    });

    it('traduce la restricción de la base a 409', async () => {
      rooms.find.mockResolvedValue([makeRoom('r1'), makeRoom('r2')]);
      manager.save.mockRejectedValue({ code: PG_EXCLUSION_VIOLATION });
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('no oculta otros errores', async () => {
      rooms.find.mockResolvedValue([makeRoom('r1'), makeRoom('r2')]);
      manager.save.mockRejectedValue(new Error('caída'));
      await expect(service.changeRoom('res1', dto)).rejects.toThrow('caída');
    });

    it('no cambia reservas pendientes', async () => {
      reservation = makeReservation({ status: ReservationStatus.Pendiente });
      await expect(service.changeRoom('res1', dto)).rejects.toThrow(
        'no se puede cambiar',
      );
    });
  });

  it('lista el historial de cambios', async () => {
    changes.find.mockResolvedValue([
      {
        id: 'c1',
        fromRoomId: 'r1',
        toRoomId: 'r2',
        fromRoom: { number: '101' },
        toRoom: { number: '202' },
        reason: null,
        changedAt: NOW,
      },
    ]);
    const list = await service.roomChanges('res1');
    expect(list[0]).toMatchObject({
      from: { number: '101' },
      to: { number: '202' },
    });
  });
});
