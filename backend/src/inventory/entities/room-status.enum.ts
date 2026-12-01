export enum RoomStatus {
  Disponible = 'Disponible',
  Ocupada = 'Ocupada',
  EnLimpieza = 'En limpieza',
  EnMantenimiento = 'En mantenimiento',
}

// Una habitación en mantenimiento no se puede reservar (RF-04).
export function isBookable(status: RoomStatus): boolean {
  return status !== RoomStatus.EnMantenimiento;
}