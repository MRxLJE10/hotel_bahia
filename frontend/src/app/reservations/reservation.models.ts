export type ReservationStatus =
  'Pendiente' | 'Confirmada' | 'En curso' | 'Finalizada' | 'Cancelada';

export const RESERVATION_STATUSES: readonly ReservationStatus[] = [
  'Pendiente',
  'Confirmada',
  'En curso',
  'Finalizada',
  'Cancelada',
];

export interface Reservation {
  id: string;
  code: string;
  status: ReservationStatus;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  total: number;
  cancellationFee: number;
  cancelledAt: string | null;
  // RF-06: hora real de llegada y de salida.
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  createdAt: string;
  room: { id: string; number: string; type: string } | null;
  guest: { id: string; fullName: string; email: string };
}

export interface NewReservation {
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
}

// Solo se puede cancelar antes del check-in (mismas reglas que el backend).
export function canCancel(status: ReservationStatus): boolean {
  return status === 'Pendiente' || status === 'Confirmada';
}
