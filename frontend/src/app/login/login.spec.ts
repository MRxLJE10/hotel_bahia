import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { authResponse } from '../testing';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  function type(name: string, value: string) {
    const input = root().querySelector(`[formControlName="${name}"]`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit() {
    (root().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('no envía el formulario incompleto', async () => {
    await submit();
    expect(root().textContent).toContain('Escribe un correo válido.');
    http.expectNone(`${API_URL}/auth/login`);
  });

  it('un huésped que ingresa va a reservar', async () => {
    type('email', 'ana@correo.co');
    type('password', 'clave');
    await submit();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse());
    expect(navigate).toHaveBeenCalledWith('/reservar');
  });

  it('el personal que ingresa va a reservas', async () => {
    type('email', 'r@h.co');
    type('password', 'clave');
    await submit();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse('Recepcionista'));
    expect(navigate).toHaveBeenCalledWith('/reservas');
  });

  it('muestra el error del backend', async () => {
    type('email', 'ana@correo.co');
    type('password', 'mala');
    await submit();
    http
      .expectOne(`${API_URL}/auth/login`)
      .flush({ message: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('Credenciales inválidas');
  });

  it('crea una cuenta con nombre y clave de 8 caracteres', async () => {
    (root().querySelector('.switch button') as HTMLButtonElement).click();
    fixture.detectChanges();
    type('fullName', 'Ana Pérez');
    type('email', 'ana@correo.co');
    type('password', 'corta');
    await submit();
    expect(root().textContent).toContain('Usa al menos 8 caracteres.');

    type('password', 'clave-segura');
    await submit();
    const req = http.expectOne(`${API_URL}/auth/register`);
    expect(req.request.body).toEqual({
      fullName: 'Ana Pérez',
      email: 'ana@correo.co',
      password: 'clave-segura',
    });
    req.flush(authResponse());
    expect(navigate).toHaveBeenCalledWith('/reservar');
  });
});
