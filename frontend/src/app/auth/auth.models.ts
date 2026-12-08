export type Role = 'Huesped' | 'Recepcionista' | 'Administrador';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Session {
  token: string;
  user: User;
}

export const STAFF_ROLES: readonly Role[] = ['Recepcionista', 'Administrador'];
