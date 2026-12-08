import { RoomStatus } from '../inventory/entities/room-status.enum';
import { Room } from '../inventory/entities/room.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status';
import { nightsOf } from '../reservations/stay';

// Lo que recepción ve en una celda (habitación × noche) ocupada.
export interface CalendarNight {
  reservationId: string;
  code: string;
  status: ReservationStatus;
  guest: string;
}

export interface CalendarRoom {
  id: string;
  number: string;
  type: string;
  status: RoomStatus;
  // Una posición por fecha de `dates`; null si la noche está libre.
  nights: (CalendarNight | null)[];
}

export interface OccupancyCalendar {
  month: string;
  dates: string[];
  // Habitaciones ocupadas en cada fecha de `dates`.
  occupiedByDate: number[];
  rooms: CalendarRoom[];
}

// El calendario muestra también las estadías ya terminadas; solo omite las canceladas.
export const CALENDAR_STATUSES: readonly ReservationStatus[] = [
  ReservationStatus.Pendiente,
  ReservationStatus.Confirmada,
  ReservationStatus.EnCurso,
  ReservationStatus.Finalizada,
];

// Primer día del mes y primer día del mes siguiente: el mes es [start, end).
export function monthBounds(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split('-').map(Number);
  const next =
    monthNumber === 12
      ? `${year + 1}-01`
      : `${year}-${String(monthNumber + 1).padStart(2, '0')}`;
  return { start: `${month}-01`, end: `${next}-01` };
}

function toNight(reservation: Reservation): CalendarNight {
  return {
    reservationId: reservation.id,
    code: reservation.code,
    status: reservation.status,
    guest: reservation.guest?.fullName ?? '',
  };
}

export function buildCalendar(
  month: string,
  rooms: Room[],
  reservations: Reservation[],
): OccupancyCalendar {
  const { start, end } = monthBounds(month);
  const dates = nightsOf(start, end);

  const byRoom = new Map<string, Reservation[]>();
  for (const reservation of reservations) {
    const list = byRoom.get(reservation.roomId) ?? [];
    list.push(reservation);
    byRoom.set(reservation.roomId, list);
  }

  const calendarRooms = rooms.map((room) => {
    const own = byRoom.get(room.id) ?? [];
    return {
      id: room.id,
      number: room.number,
      type: room.roomType.name,
      status: room.status,
      // La noche `date` está ocupada si checkIn <= date < checkOut.
      nights: dates.map((date) => {
        const found = own.find((r) => r.checkIn <= date && date < r.checkOut);
        return found ? toNight(found) : null;
      }),
    };
  });

  return {
    month,
    dates,
    occupiedByDate: dates.map(
      (_, i) => calendarRooms.filter((room) => room.nights[i] !== null).length,
    ),
    rooms: calendarRooms,
  };
}
