import { Reservation } from './entities/reservation.entity';
import { ReservationStatus } from './reservation-status';

// Lo que ve el cliente: nunca incluye datos sensibles del usuario (hash).
export interface ReservationView {
  id: string;
  code: string;
  status: ReservationStatus;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  total: number;
  cancellationFee: number;
  cancelledAt: Date | null;
  checkedInAt: Date | null;
  checkedOutAt: Date | null;
  createdAt: Date;
  room: { id: string; number: string; type: string } | null;
  guest: { id: string; fullName: string; email: string };
}

export function toReservationView(r: Reservation): ReservationView {
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    guests: r.guests,
    nights: r.nights,
    total: r.total,
    cancellationFee: r.cancellationFee,
    cancelledAt: r.cancelledAt,
    checkedInAt: r.checkedInAt ?? null,
    checkedOutAt: r.checkedOutAt ?? null,
    createdAt: r.createdAt,
    room: r.room
      ? { id: r.room.id, number: r.room.number, type: r.room.roomType?.name }
      : null,
    guest: r.guest
      ? { id: r.guest.id, fullName: r.guest.fullName, email: r.guest.email }
      : { id: r.guestId, fullName: '', email: '' },
  };
}
