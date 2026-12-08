import { AuthResponse, Role } from './auth/auth.models';

// Token con la forma de un JWT (header.payload.firma) y vencimiento en `expSeconds`.
export function fakeToken(expSeconds = Date.now() / 1000 + 3600): string {
  const payload = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(expSeconds) }));
  return `x.${payload}.y`;
}

export function authResponse(role: Role = 'Huesped'): AuthResponse {
  return {
    accessToken: fakeToken(),
    user: { id: 'u1', email: 'ana@correo.co', fullName: 'Ana Pérez', role },
  };
}
