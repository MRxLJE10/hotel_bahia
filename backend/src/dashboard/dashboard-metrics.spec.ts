import { RoomStatus } from '../inventory/entities/room-status.enum';
import { ReservationStatus } from '../reservations/reservation-status';
import {
  countByStatus,
  dailyOccupancy,
  monthlyRevenue,
  roomsInService,
} from './dashboard-metrics';

const rooms = [
  { status: RoomStatus.Disponible },
  { status: RoomStatus.Ocupada },
  { status: RoomStatus.EnLimpieza },
  { status: RoomStatus.EnMantenimiento },
];

describe('habitaciones en servicio', () => {
  it('excluye las que están en mantenimiento', () => {
    expect(roomsInService(rooms)).toBe(3);
  });
});

describe('ocupación diaria', () => {
  it('cuenta una noche por día del mes, con la salida sin cobrar', () => {
    const days = dailyOccupancy('2027-02', rooms, [
      {
        checkIn: '2027-02-01',
        checkOut: '2027-02-03',
        status: ReservationStatus.EnCurso,
      },
    ]);
    expect(days).toHaveLength(28);
    expect(days[0]).toEqual({
      date: '2027-02-01',
      occupiedRooms: 1,
      roomsInService: 3,
      occupancyPercent: 33.3,
    });
    // El día de salida (3 de febrero) ya no cuenta como noche ocupada.
    expect(days[2].occupiedRooms).toBe(0);
  });

  it('ignora las reservas Pendientes y Canceladas', () => {
    const days = dailyOccupancy('2027-02', rooms, [
      {
        checkIn: '2027-02-05',
        checkOut: '2027-02-06',
        status: ReservationStatus.Pendiente,
      },
      {
        checkIn: '2027-02-05',
        checkOut: '2027-02-06',
        status: ReservationStatus.Cancelada,
      },
    ]);
    expect(days.every((day) => day.occupiedRooms === 0)).toBe(true);
  });

  it('suma varias reservas en la misma noche', () => {
    const days = dailyOccupancy('2027-02', rooms, [
      {
        checkIn: '2027-02-10',
        checkOut: '2027-02-12',
        status: ReservationStatus.Confirmada,
      },
      {
        checkIn: '2027-02-11',
        checkOut: '2027-02-13',
        status: ReservationStatus.Finalizada,
      },
    ]);
    expect(days[9].occupiedRooms).toBe(1);
    expect(days[10].occupiedRooms).toBe(2);
  });

  it('devuelve porcentaje nulo si no hay habitaciones en servicio', () => {
    const days = dailyOccupancy(
      '2027-02',
      [{ status: RoomStatus.EnMantenimiento }],
      [],
    );
    expect(days[0].occupancyPercent).toBeNull();
  });
});

describe('ingresos por mes', () => {
  it('devuelve los 12 meses, con cero donde no hay ingresos', () => {
    const months = monthlyRevenue(2027, []);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ month: '2027-01', amount: 0 });
    expect(months[11].month).toBe('2027-12');
  });

  it('suma el total de las estadías y el cargo de las cancelaciones', () => {
    const months = monthlyRevenue(2027, [
      {
        checkIn: '2027-03-01',
        status: ReservationStatus.Finalizada,
        total: 300000,
        cancellationFee: 0,
      },
      {
        checkIn: '2027-03-20',
        status: ReservationStatus.Confirmada,
        total: 150000.5,
        cancellationFee: 0,
      },
      {
        checkIn: '2027-03-25',
        status: ReservationStatus.Cancelada,
        total: 500000,
        cancellationFee: 90000,
      },
    ]);
    expect(months[2].amount).toBe(540000.5);
  });

  it('no cuenta las Pendientes ni las reservas de otro año', () => {
    const months = monthlyRevenue(2027, [
      {
        checkIn: '2027-05-01',
        status: ReservationStatus.Pendiente,
        total: 100000,
        cancellationFee: 0,
      },
      {
        checkIn: '2026-05-01',
        status: ReservationStatus.Finalizada,
        total: 100000,
        cancellationFee: 0,
      },
    ]);
    expect(months.every((month) => month.amount === 0)).toBe(true);
  });
});

describe('reservas por estado', () => {
  it('incluye todos los estados aunque no tengan reservas', () => {
    const counts = countByStatus([
      { status: ReservationStatus.Confirmada, count: 4 },
    ]);
    expect(counts).toHaveLength(5);
    expect(
      counts.find((c) => c.status === ReservationStatus.Confirmada),
    ).toEqual({ status: ReservationStatus.Confirmada, count: 4 });
    expect(
      counts.find((c) => c.status === ReservationStatus.Cancelada),
    ).toEqual({ status: ReservationStatus.Cancelada, count: 0 });
  });
});
