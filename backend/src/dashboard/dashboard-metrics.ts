import { monthBounds } from '../availability/calendar';
import { RoomStatus } from '../inventory/entities/room-status.enum';
import { ReservationStatus } from '../reservations/reservation-status';
import { nightsOf } from '../reservations/stay';

// RF-07: cálculos puros del panel administrativo. El servicio solo consulta la base de datos.

// Una noche está ocupada si la reserva está Confirmada, En curso o Finalizada.
// Las Pendientes aún no se confirman y las Canceladas liberan la habitación.
export const OCCUPYING_STATUSES: readonly ReservationStatus[] = [
  ReservationStatus.Confirmada,
  ReservationStatus.EnCurso,
  ReservationStatus.Finalizada,
];

// Ingresos: una estadía cuenta su total; una cancelación cuenta solo su cargo.
// Las Pendientes no generan ingreso todavía.
export const REVENUE_STATUSES: readonly ReservationStatus[] = [
  ...OCCUPYING_STATUSES,
  ReservationStatus.Cancelada,
];

export interface OccupancyInput {
  checkIn: string;
  checkOut: string;
  status: ReservationStatus;
}

export interface RoomInput {
  status: RoomStatus;
}

export interface DailyOccupancy {
  date: string;
  occupiedRooms: number;
  roomsInService: number;
  // null cuando no hay habitaciones en servicio para calcular el porcentaje.
  occupancyPercent: number | null;
}

export interface RevenueInput {
  checkIn: string;
  status: ReservationStatus;
  total: number;
  cancellationFee: number;
}

export interface MonthlyRevenue {
  month: string;
  amount: number;
}

export interface StatusCount {
  status: ReservationStatus;
  count: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

// Habitaciones en servicio: todas menos las que están en mantenimiento.
export function roomsInService(rooms: RoomInput[]): number {
  return rooms.filter((room) => room.status !== RoomStatus.EnMantenimiento)
    .length;
}

/**
 * Ocupación de cada noche del mes: cuántas reservas ocupan la noche y qué
 * porcentaje de las habitaciones en servicio representa.
 */
export function dailyOccupancy(
  month: string,
  rooms: RoomInput[],
  reservations: OccupancyInput[],
): DailyOccupancy[] {
  const { start, end } = monthBounds(month);
  const inService = roomsInService(rooms);
  const occupying = reservations.filter((reservation) =>
    OCCUPYING_STATUSES.includes(reservation.status),
  );

  return nightsOf(start, end).map((date) => {
    const occupiedRooms = occupying.filter(
      (reservation) =>
        reservation.checkIn <= date && date < reservation.checkOut,
    ).length;
    return {
      date,
      occupiedRooms,
      roomsInService: inService,
      occupancyPercent:
        inService === 0 ? null : round1((occupiedRooms / inService) * 100),
    };
  });
}

/**
 * Ingresos de los 12 meses del año. Cada reserva cuenta en el mes de su
 * check-in: el total si se hospedó o está por hospedarse, o el cargo si se canceló con cargo.
 */
export function monthlyRevenue(
  year: number,
  reservations: RevenueInput[],
): MonthlyRevenue[] {
  const totals = new Array<number>(12).fill(0);
  for (const reservation of reservations) {
    if (!REVENUE_STATUSES.includes(reservation.status)) {
      continue;
    }
    const [reservationYear, reservationMonth] = reservation.checkIn
      .split('-')
      .map(Number);
    if (reservationYear !== year) {
      continue;
    }
    const amount =
      reservation.status === ReservationStatus.Cancelada
        ? reservation.cancellationFee
        : reservation.total;
    totals[reservationMonth - 1] += amount;
  }
  return totals.map((total, index) => ({
    month: `${year}-${String(index + 1).padStart(2, '0')}`,
    amount: round2(total),
  }));
}

/** Reservas por estado. Incluye los estados sin reservas, con cero. */
export function countByStatus(
  rows: { status: ReservationStatus; count: number }[],
): StatusCount[] {
  const counts = new Map<ReservationStatus, number>(
    rows.map((row) => [row.status, row.count]),
  );
  return Object.values(ReservationStatus).map((status) => ({
    status,
    count: counts.get(status) ?? 0,
  }));
}
