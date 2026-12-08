import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { Role } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { Reservation } from '../reservations/reservation.models';
import { authResponse } from '../testing';
import { MyReservations } from './my-reservations';

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res1',
    code: 'BAH-ABC234',
    status: 'Pendiente',
    checkIn: '2027-02-01',
    checkOut: '2027-02-03',
    guests: 2,
    nights: 2,
    total: 440000,
    cancellationFee: 0,
    cancelledAt: null,
    createdAt: '2027-01-01T00:00:00Z',
    room: { id: 'r1', number: '201', type: 'Doble' },
    guest: { id: 'g1', fullName: 'Ana Pérez', email: 'ana@correo.co' },
    ...overrides,
  };
}

describe('MyReservations', () => {
  let fixture: ComponentFixture<MyReservations>;
  let http: HttpTestingController;
  const url = `${API_URL}/reservations`;

  async function setup(role: Role, list: Reservation[]) {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [MyReservations],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse(role));
    fixture = TestBed.createComponent(MyReservations);
    fixture.detectChanges();
    http.expectOne(url).flush(list);
    await render();
  }

  async function render() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);

  it('el huésped ve sus reservas sin la columna de huésped ni el botón confirmar', async () => {
    await setup('Huesped', [reservation()]);
    expect(root().querySelector('h1')?.textContent).toContain('Mis reservas');
    expect(root().textContent).toContain('BAH-ABC234');
    expect(root().textContent).not.toContain('Ana Pérez');
    expect(button('Confirmar')).toBeUndefined();
    expect(button('Cancelar')).toBeDefined();
  });

  it('invita a reservar cuando no hay reservas', async () => {
    await setup('Huesped', []);
    expect(root().textContent).toContain('Todavía no tienes reservas');
  });

  it('cancela y muestra el cargo', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await setup('Huesped', [reservation()]);
    button('Cancelar')!.click();
    http
      .expectOne(`${url}/res1/cancel`)
      .flush(reservation({ status: 'Cancelada', cancellationFee: 220000 }));
    http.expectOne(url).flush([reservation({ status: 'Cancelada', cancellationFee: 220000 })]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('cargo de $220.000');
    expect(button('Cancelar')).toBeUndefined();
  });

  it('no cancela si la persona se arrepiente', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await setup('Huesped', [reservation()]);
    button('Cancelar')!.click();
    http.expectNone(`${url}/res1/cancel`);
  });

  it('recepción confirma, filtra por estado y ve el huésped', async () => {
    await setup('Recepcionista', [reservation()]);
    expect(root().textContent).toContain('Ana Pérez');
    button('Confirmar')!.click();
    http.expectOne(`${url}/res1/confirm`).flush(reservation({ status: 'Confirmada' }));
    http.expectOne(url).flush([reservation({ status: 'Confirmada' })]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('confirmada');

    const select = root().querySelector('select') as HTMLSelectElement;
    select.value = 'Confirmada';
    select.dispatchEvent(new Event('change'));
    expect(http.expectOne((r) => r.url === url).request.params.get('status')).toBe('Confirmada');
  });

  it('muestra el error si la acción falla', async () => {
    await setup('Recepcionista', [reservation()]);
    button('Confirmar')!.click();
    http
      .expectOne(`${url}/res1/confirm`)
      .flush(
        { message: 'Una reserva Cancelada no puede pasar a Confirmada' },
        { status: 409, statusText: 'Conflict' },
      );
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('no puede pasar');
  });
});
