import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../api';
import { AuthService } from './auth.service';

// Agrega el token a las peticiones al backend. Si el backend responde 401
// con una sesión abierta (token vencido), cierra la sesión y pide ingresar.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const toApi = req.url.startsWith(API_URL);
  const request =
    token && toApi ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && token && toApi) {
        auth.logout();
        void router.navigate(['/ingresar'], { queryParams: { vencida: 1 } });
      }
      return throwError(() => error);
    }),
  );
};
