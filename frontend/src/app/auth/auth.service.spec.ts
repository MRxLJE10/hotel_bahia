import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { authResponse, fakeToken } from '../testing';
import { AuthService, isExpired } from './auth.service';

describe('AuthService', () => {
  let http: HttpTestingController;

  function setup(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('inicia sesión, guarda el token y expone el usuario', () => {
    const auth = setup();
    auth.login('ana@correo.co', 'clave').subscribe();
    const req = http.expectOne(`${API_URL}/auth/login`);
    expect(req.request.body).toEqual({ email: 'ana@correo.co', password: 'clave' });
    req.flush(authResponse());

    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.fullName).toBe('Ana Pérez');
    expect(auth.isStaff()).toBe(false);
    expect(localStorage.getItem('hotel-bahia.session')).toContain('Ana Pérez');
  });

  it('registra un huésped y deja la sesión abierta', () => {
    const auth = setup();
    const data = { fullName: 'Ana', email: 'a@b.co', password: '12345678' };
    auth.register(data).subscribe();
    const req = http.expectOne(`${API_URL}/auth/register`);
    expect(req.request.body).toEqual(data);
    req.flush(authResponse());
    expect(auth.isLoggedIn()).toBe(true);
  });

  it('reconoce al personal', () => {
    const auth = setup();
    auth.login('r@h.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse('Recepcionista'));
    expect(auth.isStaff()).toBe(true);
    expect(auth.isAdmin()).toBe(false);
  });

  it('reconoce al administrador', () => {
    const auth = setup();
    auth.login('admin@h.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse('Administrador'));
    expect(auth.isStaff()).toBe(true);
    expect(auth.isAdmin()).toBe(true);
  });

  it('recupera la sesión guardada y la cierra al salir', () => {
    const { accessToken, user } = authResponse();
    localStorage.setItem('hotel-bahia.session', JSON.stringify({ token: accessToken, user }));
    const auth = setup();
    expect(auth.token()).toBe(accessToken);
    auth.logout();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('hotel-bahia.session')).toBeNull();
  });

  it('descarta una sesión guardada con token vencido o dañada', () => {
    const { user } = authResponse();
    localStorage.setItem(
      'hotel-bahia.session',
      JSON.stringify({ token: fakeToken(Date.now() / 1000 - 10), user }),
    );
    expect(setup().isLoggedIn()).toBe(false);
  });

  it('isExpired trata un token ilegible como vencido', () => {
    expect(isExpired('basura')).toBe(true);
    expect(isExpired(fakeToken())).toBe(false);
    expect(isExpired(fakeToken(100), 200_000)).toBe(true);
  });
});
