export enum Role {
  Huesped = 'Huesped',
  Recepcionista = 'Recepcionista',
  Administrador = 'Administrador',
}

// Personal del hotel: puede operar reservas de cualquier huésped.
export const STAFF_ROLES: readonly Role[] = [
  Role.Recepcionista,
  Role.Administrador,
];

export function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}
