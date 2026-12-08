import { checkInInstant } from './stay';

export const FREE_CANCELLATION_HOURS = 48;
const HOUR_MS = 60 * 60 * 1000;

/**
 * RF-03: cancelar es gratis hasta 48 h antes del check-in (15:00, hora de Colombia).
 * Después se cobra una noche: el valor promedio por noche de la reserva.
 */
export function cancellationFee(
  now: Date,
  checkIn: string,
  total: number,
  nights: number,
): number {
  const hoursLeft =
    (checkInInstant(checkIn).getTime() - now.getTime()) / HOUR_MS;
  if (hoursLeft >= FREE_CANCELLATION_HOURS) {
    return 0;
  }
  return Math.round((total / nights) * 100) / 100;
}
