import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { API_URL } from '../api';
import { Role } from './auth.models';
import { authResponse } from '../testing';
import { adminGuard, authGuard, staffGuard } from './auth.guards';
import { AuthService } from './auth.service';

describe('guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/reservas' } as RouterStateSnapshot;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  function logInAs(role: Role) {
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne(`${API_URL}/auth/login`)
      .flush(authResponse(role));
  }

  const run = (guard: typeof authGuard) =>
    TestBed.runInInjectionContext(() => guard(route, state)) as boolean | UrlTree;

  const url = (result: boolean | UrlTree) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('sin sesión lleva a ingresar y recuerda a dónde volver', () => {
    expect(url(run(authGuard))).toBe('/ingresar?volver=%2Freservas');
    expect(url(run(staffGuard))).toBe('/ingresar?volver=%2Freservas');
  });

  it('con sesión deja pasar', () => {
    logInAs('Huesped');
    expect(run(authGuard)).toBe(true);
  });

  it('un huésped no entra a las páginas del personal', () => {
    logInAs('Huesped');
    expect(url(run(staffGuard))).toBe('/');
  });

  it('recepción sí entra a las páginas del personal', () => {
    logInAs('Recepcionista');
    expect(run(staffGuard)).toBe(true);
  });

  it('el panel es solo para el administrador', () => {
    expect(url(run(adminGuard))).toBe('/ingresar?volver=%2Freservas');
    logInAs('Recepcionista');
    expect(url(run(adminGuard))).toBe('/');
  });

  it('el administrador entra al panel', () => {
    logInAs('Administrador');
    expect(run(adminGuard)).toBe(true);
  });
});
