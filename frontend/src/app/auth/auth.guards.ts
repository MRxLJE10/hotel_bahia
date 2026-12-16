import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// Exige sesión; si no hay, lleva a "Ingresar" y luego regresa a la página pedida.
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return (
    auth.isLoggedIn() ||
    inject(Router).createUrlTree(['/ingresar'], { queryParams: { volver: state.url } })
  );
};

// Solo recepción y administración.
export const staffGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  if (!auth.isLoggedIn()) {
    return authGuard(route, state);
  }
  return auth.isStaff() || inject(Router).createUrlTree(['/']);
};

// Solo el administrador (RF-07: el panel).
export const adminGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  if (!auth.isLoggedIn()) {
    return authGuard(route, state);
  }
  return auth.isAdmin() || inject(Router).createUrlTree(['/']);
};
