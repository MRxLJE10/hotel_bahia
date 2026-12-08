import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Role } from './role.enum';
import { RolesGuard } from './roles.guard';

export const ROLES_KEY = 'roles';

/**
 * Exige un JWT válido y, si se indican roles, que el usuario tenga uno de ellos.
 * Uso: @Auth() para cualquier usuario autenticado, @Auth(Role.Administrador) para restringir.
 */
export function Auth(...roles: Role[]) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    UseGuards(JwtAuthGuard, RolesGuard),
  );
}
