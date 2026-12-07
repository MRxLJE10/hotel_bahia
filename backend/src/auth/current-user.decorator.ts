import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from './jwt-payload';

export function userFromContext(ctx: ExecutionContext): AuthUser {
  return ctx.switchToHttp().getRequest<{ user: AuthUser }>().user;
}

// Inyecta el usuario autenticado en el handler: @CurrentUser() user: AuthUser
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => userFromContext(ctx),
);
