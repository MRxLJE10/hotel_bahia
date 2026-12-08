import { RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status';
import { buildCalendar, monthBounds } from './calendar';

function room(id: string, number: string, status = RoomStatus.Disponible) {
  return {
    id,
    number,
    status,
    roomType: { name: 'Doble' },
  } as unknown as Room;
}

function reservation(
  roomId: string,
  checkIn: string,
  checkOut: string,
  extra: Partial<Reservation> = {},
): Reservation {
  return {
    id: `res-${roomId}-${checkIn}`,
    code: `BAH-${checkIn.slice(-2)}`,
    roomId,
    checkIn,
    checkOut,
    status: ReservationStatus.Confirmada,
    guest: { fullName: 'Ana Pérez' },
    ...extra,
  } as Reservation;
}

describe('monthBounds', () => {
  it.each([
    ['2027-06', '2027-06-01', '2027-07-01'],
    ['2027-12', '2027-12-01', '2028-01-01'],
    ['2027-01', '2027-01-01', '2027-02-01'],
  ])('%s va de %s a %s', (month, start, end) => {
    expect(monthBounds(month)).toEqual({ start, end });
  });
});

describe('buildCalendar', () => {
  it('lista cada día del mes, incluido febrero bisiesto', () => {
    expect(buildCalendar('2028-02', [], []).dates).toHaveLength(29);
    expect(buildCalendar('2027-02', [], []).dates).toHaveLength(28);
  });

  it('marca las noches ocupadas por cada reserva, sin la de salida', () => {
    const calendar = buildCalendar(
      '2027-06',
      [room('a', '101'), room('b', '102', RoomStatus.EnMantenimiento)],
      [reservation('a', '2027-06-02', '2027-06-04')],
    );
    const [a, b] = calendar.rooms;
    expect(a).toMatchObject({ number: '101', type: 'Doble' });
    expect(a.nights.slice(0, 5)).toEqual([
      null,
      {
        reservationId: 'res-a-2027-06-02',
        code: 'BAH-02',
        status: ReservationStatus.Confirmada,
        guest: 'Ana Pérez',
      },
      expect.objectContaining({ code: 'BAH-02' }),
      null,
      null,
    ]);
    expect(b.status).toBe(RoomStatus.EnMantenimiento);
    expect(b.nights.every((night) => night === null)).toBe(true);
    expect(calendar.occupiedByDate.slice(0, 4)).toEqual([0, 1, 1, 0]);
  });

  it('recorta las reservas que empiezan antes o terminan después del mes', () => {
    const calendar = buildCalendar(
      '2027-06',
      [room('a', '101'), room('b', '102')],
      [
        reservation('a', '2027-05-30', '2027-06-02'),
        reservation('b', '2027-06-29', '2027-07-03'),
      ],
    );
    const [a, b] = calendar.rooms;
    // 30 may → 2 jun: en junio solo ocupa la noche del 1 (el 2 es la salida).
    expect(a.nights.slice(0, 2).map((n) => n?.code ?? null)).toEqual([
      'BAH-30',
      null,
    ]);
    expect(b.nights.slice(-2).map((n) => n?.code ?? null)).toEqual([
      'BAH-29',
      'BAH-29',
    ]);
  });

  it('distingue dos reservas seguidas en la misma habitación', () => {
    const calendar = buildCalendar(
      '2027-06',
      [room('a', '101')],
      [
        reservation('a', '2027-06-01', '2027-06-03'),
        reservation('a', '2027-06-03', '2027-06-04', {
          guest: undefined,
        } as Partial<Reservation>),
      ],
    );
    const nights = calendar.rooms[0].nights.slice(0, 4);
    expect(nights.map((n) => n?.code ?? null)).toEqual([
      'BAH-01',
      'BAH-01',
      'BAH-03',
      null,
    ]);
    // Sin el huésped cargado, el nombre queda vacío en vez de fallar.
    expect(nights[2]?.guest).toBe('');
  });
});
