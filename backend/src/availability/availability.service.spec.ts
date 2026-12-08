import { BadRequestException } from '@nestjs/common';
import { In, Repository } from 'typeorm';
import { RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { overlapsStay } from '../reservations/overlap';
import { ReservationStatus } from '../reservations/reservation-status';
import { AvailabilityService } from './availability.service';

const NOW = new Date('2027-01-01T12:00:00Z');

function makeRoom(
  id: string,
  type: string,
  capacity: number,
  status = RoomStatus.Disponible,
): Room {
  return {
    id,
    number: id,
    roomTypeId: `t-${type}`,
    status,
    roomType: { id: `t-${type}`, name: type, capacity, rate: 100000 },
  } as Room;
}

const ROOMS = [
  makeRoom('101', 'Sencilla', 1),
  makeRoom('201', 'Doble', 2),
  makeRoom('202', 'Doble', 2, RoomStatus.EnMantenimiento),
  makeRoom('203', 'Doble', 2, RoomStatus.EnLimpieza),
  makeRoom('301', 'Suite', 4),
];

describe('AvailabilityService', () => {
  let rooms: { find: jest.Mock };
  let reservations: { find: jest.Mock };
  let service: AvailabilityService;

  beforeEach(() => {
    rooms = { find: jest.fn().mockResolvedValue(ROOMS) };
    reservations = { find: jest.fn().mockResolvedValue([]) };
    service = new AvailabilityService(
      rooms as unknown as Repository<Room>,
      reservations as unknown as Repository<Reservation>,
      () => NOW,
    );
  });

  const numbers = async (
    query: Parameters<AvailabilityService['freeRooms']>[0],
  ) => (await service.freeRooms(query)).rooms.map((room) => room.number);

  describe('freeRooms', () => {
    const dates = { checkIn: '2027-02-01', checkOut: '2027-02-04' };

    it('devuelve las habitaciones reservables y las noches', async () => {
      const result = await service.freeRooms(dates);
      expect(result).toMatchObject({ ...dates, nights: 3 });
      // 202 está en mantenimiento; 203 en limpieza sí se puede reservar a futuro.
      expect(result.rooms.map((room) => room.number)).toEqual([
        '101',
        '201',
        '203',
        '301',
      ]);
      expect(result.rooms[1]).toEqual({
        id: '201',
        number: '201',
        status: RoomStatus.Disponible,
        roomType: { id: 't-Doble', name: 'Doble', capacity: 2, rate: 100000 },
      });
    });

    it('excluye las habitaciones con reservas activas en esas fechas', async () => {
      reservations.find.mockResolvedValue([
        { roomId: '201' },
        { roomId: '301' },
      ]);
      await expect(numbers(dates)).resolves.toEqual(['101', '203']);
      expect(reservations.find).toHaveBeenCalledWith({
        select: { roomId: true },
        where: {
          status: In([
            ReservationStatus.Pendiente,
            ReservationStatus.Confirmada,
            ReservationStatus.EnCurso,
          ]),
          ...overlapsStay(dates.checkIn, dates.checkOut),
        },
      });
    });

    it('filtra por capacidad y por tipo sin distinguir mayúsculas', async () => {
      await expect(numbers({ ...dates, guests: 3 })).resolves.toEqual(['301']);
      await expect(numbers({ ...dates, type: 'dOBLE' })).resolves.toEqual([
        '201',
        '203',
      ]);
    });

    it.each([
      ['2026-12-31', '2027-01-02'],
      ['2027-02-04', '2027-02-01'],
      ['2027-02-01', '2027-04-01'],
    ])('rechaza el rango %s → %s', async (checkIn, checkOut) => {
      await expect(
        service.freeRooms({ checkIn, checkOut }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(rooms.find).not.toHaveBeenCalled();
    });
  });

  describe('monthlyCalendar', () => {
    it('consulta las reservas no canceladas que tocan el mes', async () => {
      reservations.find.mockResolvedValue([
        {
          id: 'r1',
          code: 'BAH-AAAAAA',
          roomId: '201',
          checkIn: '2027-06-30',
          checkOut: '2027-07-02',
          status: ReservationStatus.Finalizada,
          guest: { fullName: 'Ana' },
        },
      ]);
      const calendar = await service.monthlyCalendar('2027-07');
      expect(reservations.find).toHaveBeenCalledWith({
        where: {
          status: In([
            ReservationStatus.Pendiente,
            ReservationStatus.Confirmada,
            ReservationStatus.EnCurso,
            ReservationStatus.Finalizada,
          ]),
          ...overlapsStay('2027-07-01', '2027-08-01'),
        },
        relations: { guest: true },
      });
      expect(calendar.dates).toHaveLength(31);
      expect(calendar.rooms.map((room) => room.number)).toEqual(
        ROOMS.map((room) => room.number),
      );
      expect(calendar.occupiedByDate.slice(0, 2)).toEqual([1, 0]);
    });
  });
});
