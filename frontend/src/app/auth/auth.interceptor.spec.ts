import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { authResponse } from '../testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => backend.verify());

  function logIn() {
    auth.login('a@b.co', 'x').subscribe();
    backend.expectOne(`${API_URL}/auth/login`).flush(authResponse());
  }

  it('no agrega cabecera sin sesión', () => {
    http.get(`${API_URL}/catalog`).subscribe();
    expect(backend.expectOne(`${API_URL}/catalog`).request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('agrega el token solo a las peticiones del backend', () => {
    logIn();
    http.get(`${API_URL}/reservations`).subscribe();
    http.get('https://otro.sitio/datos').subscribe();
    expect(backend.expectOne(`${API_URL}/reservations`).request.headers.get('Authorization')).toBe(
      `Bearer ${auth.token()}`,
    );
    expect(backend.expectOne('https://otro.sitio/datos').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('cierra la sesión y pide ingresar si el token ya no sirve (401)', () => {
    logIn();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    let failed = false;
    http.get(`${API_URL}/reservations`).subscribe({ error: () => (failed = true) });
    backend
      .expectOne(`${API_URL}/reservations`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(failed).toBe(true);
    expect(auth.isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/ingresar'], { queryParams: { vencida: 1 } });
  });
});
