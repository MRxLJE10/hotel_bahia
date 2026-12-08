// Utilidades de fechas de la estadía. Las fechas son texto 'YYYY-MM-DD'
// y se operan en UTC para que el resultado no dependa del servidor.

const DAY_MS = 24 * 60 * 60 * 1000;

// Colombia no tiene horario de verano: siempre UTC-5.
export const HOTEL_UTC_OFFSET = '-05:00';
export const CHECK_IN_HOUR = '15:00';
export const MAX_NIGHTS = 30;

function toUtc(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function addDays(date: string, days: number): string {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((toUtc(checkOut) - toUtc(checkIn)) / DAY_MS);
}

// Cada noche se identifica por la fecha en que empieza: [checkIn, checkOut).
export function nightsOf(checkIn: string, checkOut: string): string[] {
  const count = nightsBetween(checkIn, checkOut);
  return Array.from({ length: Math.max(count, 0) }, (_, i) =>
    addDays(checkIn, i),
  );
}

// Fecha de hoy en el hotel (no la del servidor, que puede estar en UTC).
export function hotelToday(now: Date): string {
  const offsetMs = -5 * 60 * 60 * 1000;
  return new Date(now.getTime() + offsetMs).toISOString().slice(0, 10);
}

// Instante del check-in: el día de entrada a las 15:00, hora de Colombia.
export function checkInInstant(checkIn: string): Date {
  return new Date(`${checkIn}T${CHECK_IN_HOUR}:00${HOTEL_UTC_OFFSET}`);
}
