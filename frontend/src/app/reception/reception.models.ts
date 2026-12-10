import { Reservation } from '../reservations/reservation.models';

// Habitación a la que se puede pasar una reserva.
export interface RoomOption {
  id: string;
  number: string;
  type: string;
  capacity: number;
  rate: number;
}

export interface RoomChange {
  id: string;
  from: { id: string; number: string };
  to: { id: string; number: string };
  reason: string | null;
  changedAt: string;
}

// Llegadas que ya pueden hacer check-in: desde el día de entrada y antes de la salida.
export function isArrivalDue(reservation: Reservation, today: string): boolean {
  return reservation.checkIn <= today && today < reservation.checkOut;
}

// El huésped debe salir hoy (o ya debió salir).
export function isDepartureDue(reservation: Reservation, today: string): boolean {
  return reservation.checkOut <= today;
}
