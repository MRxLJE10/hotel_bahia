import { ConflictException } from '@nestjs/common';

export enum ReservationStatus {
  Pendiente = 'Pendiente',
  Confirmada = 'Confirmada',
  EnCurso = 'En curso',
  Finalizada = 'Finalizada',
  Cancelada = 'Cancelada',
}

// Reservas que ocupan la habitación: bloquean fechas para otras reservas.
export const ACTIVE_STATUSES: readonly ReservationStatus[] = [
  ReservationStatus.Pendiente,
  ReservationStatus.Confirmada,
  ReservationStatus.EnCurso,
];

// Pendiente → Confirmada → En curso → Finalizada; se cancela antes del check-in.
const TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  [ReservationStatus.Pendiente]: [
    ReservationStatus.Confirmada,
    ReservationStatus.Cancelada,
  ],
  [ReservationStatus.Confirmada]: [
    ReservationStatus.EnCurso,
    ReservationStatus.Cancelada,
  ],
  [ReservationStatus.EnCurso]: [ReservationStatus.Finalizada],
  [ReservationStatus.Finalizada]: [],
  [ReservationStatus.Cancelada]: [],
};

export function canTransition(
  from: ReservationStatus,
  to: ReservationStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

// Úsala antes de cambiar el estado (P4: check-in → En curso, check-out → Finalizada).
export function assertTransition(
  from: ReservationStatus,
  to: ReservationStatus,
): void {
  if (!canTransition(from, to)) {
    throw new ConflictException(`Una reserva ${from} no puede pasar a ${to}`);
  }
}
