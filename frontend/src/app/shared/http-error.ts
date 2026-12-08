import { HttpErrorResponse } from '@angular/common/http';

// Convierte un error del backend en un mensaje para la persona.
export function messageFrom(error: unknown, fallback = 'No se pudo completar la acción.'): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return 'No se pudo conectar con el backend. Revisa que esté encendido.';
  }
  const body = error.error as { message?: string | string[] } | null;
  const message = body?.message;
  if (Array.isArray(message)) {
    return message.join('. ');
  }
  return message ?? fallback;
}

// Fecha de hoy en Colombia (UTC-5) como YYYY-MM-DD, igual que el backend.
export function hotelToday(now = new Date()): string {
  return new Date(now.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`) + days * 24 * 60 * 60 * 1000;
  return new Date(time).toISOString().slice(0, 10);
}
