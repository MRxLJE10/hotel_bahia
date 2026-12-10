import { ReservationStatus } from '../reservations/reservation-status';

// El check-in se hace desde el día de llegada hasta antes del día de salida.
// Devuelve el motivo si hoy no se puede, o null si se puede.
export function checkInError(
  today: string,
  checkIn: string,
  checkOut: string,
): string | null {
  if (today < checkIn) {
    return `El check-in de esta reserva es desde el ${checkIn}`;
  }
  if (today >= checkOut) {
    return `La estadía terminó el ${checkOut}; ya no se puede hacer check-in`;
  }
  return null;
}

// Solo se cambia de habitación una reserva vigente: confirmada o con el
// huésped ya alojado.
export function canChangeRoom(status: ReservationStatus): boolean {
  return (
    status === ReservationStatus.Confirmada ||
    status === ReservationStatus.EnCurso
  );
}
