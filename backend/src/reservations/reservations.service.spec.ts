import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/jwt-payload';
import { Role } from '../auth/role.enum';
import { RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { Season } from '../seasons/season.entity';
import { Reservation } from './entities/reservation.entity';
import { ReservationStatus } from './reservation-status';
import { ReservationsService } from './reservations.service';

const NOW = new Date('2027-01-01T12:00:00Z');
const guest: AuthUser = { id: 'g1', email: 'g@h.co', role: Role.Huesped };
const other: AuthUser = { id: 'g2', email: 'o@h.co', role: Role.Huesped };
const reception: AuthUser = {
  id: 's1',
  email: 'r@h.co',
  role: Role.Recepcionista,
};

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: 'r1',
    number: '201',
    roomTypeId: 't1',
    status: RoomStatus.Disponible,
    roomType: { id: 't1', name: 'Doble', capacity: 2, rate: 100000 },
    ...overrides,
  } as Room;
}

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res1',
    code: 'BAH-AAAAAA',
    roomId: 'r1',
    guestId: guest.id,
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 2,
    nights: 2,
    total: 200000,
    status: ReservationStatus.Pendiente,
    cancellationFee: 0,
    cancelledAt: null,
    createdAt: NOW,
    ...overrides,
  } as Reservation;
}

describe('ReservationsService', () => {
  let reservations: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let rooms: { findOne: jest.Mock };
  let seasons: { find: jest.Mock };
  let service: ReservationsService;

  const valid = {
    roomId: 'r1',
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 2,
  };

  beforeEach(() => {
    reservations = {
      create: jest.fn((data: Partial<Reservation>) => ({ ...data })),
      save: jest.fn((r: Reservation) => Promise.resolve({ ...r, id: 'res1' })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      // La transacción usa los mismos repositorios simulados.
      manager: {
        transaction: jest.fn((work: (m: unknown) => unknown) =>
          work({ withRepository: (repo: unknown) => repo }),
        ),
      },
    };
    rooms = { findOne: jest.fn().mockResolvedValue(makeRoom()) };
    seasons = { find: jest.fn().mockResolvedValue([]) };
    service = new ReservationsService(
      reservations as unknown as Repository<Reservation>,
      rooms as unknown as Repository<Room>,
      seasons as unknown as Repository<Season>,
      () => NOW,
    );
  });

  describe('create', () => {
    beforeEach(() => {
      reservations.findOne.mockImplementation(() =>
        Promise.resolve(makeReservation()),
      );
    });

    it('crea una reserva pendiente a nombre del huésped con el total calculado', async () => {
      seasons.find.mockResolvedValue([
        {
          startDate: '2027-02-11',
          endDate: '2027-02-20',
          surchargePercent: 20,
        },
      ]);
      await service.create(valid, guest);
      const data = reservations.create.mock.calls[0][0] as Reservation;
      expect(data).toMatchObject({
        roomId: 'r1',
        guestId: 'g1',
        nights: 2,
        total: 220000,
        status: ReservationStatus.Pendiente,
      });
      expect(data.code).toMatch(/^BAH-/);
    });

    it('un huésped no puede reservar a nombre de otro', async () => {
      await service.create({ ...valid, guestId: 'otro' }, guest);
      expect(reservations.create.mock.calls[0][0]).toMatchObject({
        guestId: 'g1',
      });
    });

    it('el personal reserva a nombre del huésped indicado', async () => {
      await service.create({ ...valid, guestId: 'g9' }, reception);
      expect(reservations.create.mock.calls[0][0]).toMatchObject({
        guestId: 'g9',
      });
    });

    it('el personal debe indicar el huésped', async () => {
      await expect(service.create(valid, reception)).rejects.toThrow(
        'Indica guestId',
      );
    });

    it.each([
      [{ checkIn: '2026-12-31' }, 'fecha pasada'],
      [{ checkOut: '2027-02-10' }, 'posterior a checkIn'],
      [{ checkOut: '2027-02-09' }, 'posterior a checkIn'],
      [{ checkOut: '2027-03-15' }, 'máxima es de 30'],
    ])('valida las fechas %p', async (change, message) => {
      await expect(
        service.create({ ...valid, ...change }, guest),
      ).rejects.toThrow(message);
    });

    it('permite reservar para hoy (fecha de Colombia)', async () => {
      await expect(
        service.create(
          { ...valid, checkIn: '2027-01-01', checkOut: '2027-01-02' },
          guest,
        ),
      ).resolves.toBeDefined();
    });

    it('responde 404 si la habitación no existe', async () => {
      rooms.findOne.mockResolvedValue(null);
      await expect(service.create(valid, guest)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('no reserva una habitación en mantenimiento (RF-04)', async () => {
      rooms.findOne.mockResolvedValue(
        makeRoom({ status: RoomStatus.EnMantenimiento }),
      );
      await expect(service.create(valid, guest)).rejects.toThrow(
        'en mantenimiento',
      );
    });

    it('sí reserva una habitación ocupada o en limpieza hoy', async () => {
      rooms.findOne.mockResolvedValue(
        makeRoom({ status: RoomStatus.EnLimpieza }),
      );
      await expect(service.create(valid, guest)).resolves.toBeDefined();
    });

    it('valida la capacidad del tipo', async () => {
      await expect(
        service.create({ ...valid, guests: 3 }, guest),
      ).rejects.toThrow('máximo 2 huéspedes');
    });

    it('rechaza fechas que se solapan con otra reserva activa', async () => {
      reservations.count.mockResolvedValue(1);
      await expect(service.create(valid, guest)).rejects.toThrow(
        ConflictException,
      );
    });

    it('bloquea la habitación dentro de una transacción (RF-09)', async () => {
      await service.create(valid, guest);
      expect(reservations.manager.transaction).toHaveBeenCalledTimes(1);
      expect(rooms.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'r1' },
          lock: { mode: 'pessimistic_write', tables: ['rooms'] },
        }),
      );
    });

    it('responde 409 si la restricción de la base detecta el cruce (RF-09)', async () => {
      reservations.save.mockRejectedValue({ code: '23P01' });
      await expect(service.create(valid, guest)).rejects.toThrow(
        'ya está reservada',
      );
      expect(reservations.save).toHaveBeenCalledTimes(1);
    });

    it('reintenta si el código generado ya existe', async () => {
      reservations.save
        .mockRejectedValueOnce({ code: '23505' })
        .mockImplementation((r: Reservation) =>
          Promise.resolve({ ...r, id: 'res1' }),
        );
      await service.create(valid, guest);
      expect(reservations.save).toHaveBeenCalledTimes(2);
      // Cada intento es una transacción nueva: la que falló quedó anulada.
      expect(reservations.manager.transaction).toHaveBeenCalledTimes(2);
    });

    it('se rinde después de 5 choques de código', async () => {
      reservations.save.mockRejectedValue({ code: '23505' });
      await expect(service.create(valid, guest)).rejects.toEqual({
        code: '23505',
      });
      expect(reservations.save).toHaveBeenCalledTimes(5);
    });

    it('responde 400 si el huésped indicado no existe', async () => {
      reservations.save.mockRejectedValue({ code: '23503' });
      await expect(
        service.create({ ...valid, guestId: 'nadie' }, reception),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('consultas', () => {
    it('el huésped solo lista sus reservas', async () => {
      await service.findAll({}, guest);
      expect(reservations.find.mock.calls[0][0]).toMatchObject({
        where: { guestId: 'g1' },
      });
    });

    it('el personal lista todas y puede filtrar por estado', async () => {
      reservations.find.mockResolvedValue([makeReservation()]);
      const list = await service.findAll(
        { status: ReservationStatus.Pendiente },
        reception,
      );
      expect(reservations.find.mock.calls[0][0]).toMatchObject({
        where: { status: ReservationStatus.Pendiente },
      });
      expect(list).toHaveLength(1);
    });

    it('busca por código sin importar mayúsculas', async () => {
      reservations.findOne.mockResolvedValue(makeReservation());
      await service.findByCode('bah-aaaaaa', guest);
      expect(reservations.findOne.mock.calls[0][0]).toMatchObject({
        where: { code: 'BAH-AAAAAA' },
      });
    });

    it('un huésped no ve reservas ajenas (404)', async () => {
      reservations.findOne.mockResolvedValue(makeReservation());
      await expect(service.findOne('res1', other)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOne('res1', reception)).resolves.toBeDefined();
    });

    it('responde 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.findOne('x', reception)).rejects.toThrow(
        'Reserva no encontrada',
      );
    });
  });

  describe('cambios de estado', () => {
    it('confirma una reserva pendiente', async () => {
      reservations.findOne.mockResolvedValue(makeReservation());
      const view = await service.confirm('res1', reception);
      expect(view.status).toBe(ReservationStatus.Confirmada);
      expect(reservations.save).toHaveBeenCalled();
    });

    it('no confirma una reserva cancelada', async () => {
      reservations.findOne.mockResolvedValue(
        makeReservation({ status: ReservationStatus.Cancelada }),
      );
      await expect(service.confirm('res1', reception)).rejects.toThrow(
        ConflictException,
      );
    });

    it('cancela sin cargo con más de 48 h de anticipación', async () => {
      reservations.findOne.mockResolvedValue(makeReservation());
      const view = await service.cancel('res1', guest);
      expect(view).toMatchObject({
        status: ReservationStatus.Cancelada,
        cancellationFee: 0,
        cancelledAt: NOW,
      });
    });

    it('cobra una noche si faltan menos de 48 h', async () => {
      reservations.findOne.mockResolvedValue(
        makeReservation({ checkIn: '2027-01-02', checkOut: '2027-01-04' }),
      );
      const view = await service.cancel('res1', guest);
      expect(view.cancellationFee).toBe(100000);
    });

    it('no cancela una reserva en curso', async () => {
      reservations.findOne.mockResolvedValue(
        makeReservation({ status: ReservationStatus.EnCurso }),
      );
      await expect(service.cancel('res1', reception)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
