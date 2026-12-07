import { Role } from './role.enum';

// Lo que va dentro del token (sub = id del usuario).
export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

// Lo que los guards dejan en request.user.
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}
