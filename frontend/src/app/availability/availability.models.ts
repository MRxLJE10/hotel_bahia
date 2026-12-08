import { ReservationStatus } from '../reservations/reservation.models';

export interface FreeRoom {
  id: string;
  number: string;
  status: string;
  roomType: { id: string; name: string; capacity: number; rate: number };
}

export interface FreeRooms {
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: FreeRoom[];
}

export interface AvailabilityQuery {
  checkIn: string;
  checkOut: string;
  guests?: number;
  type?: string;
}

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
  status: string;
  nights: (CalendarNight | null)[];
}

export interface OccupancyCalendar {
  month: string;
  dates: string[];
  occupiedByDate: number[];
  rooms: CalendarRoom[];
}
