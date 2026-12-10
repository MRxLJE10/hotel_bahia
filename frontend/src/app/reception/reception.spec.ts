import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { Reservation } from '../reservations/reservation.models';
import { addDays, hotelToday } from '../shared/http-error';
import { Reception } from './reception';

const today = hotelToday();

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res1',
    code: 'BAH-ABC234',
    status: 'Confirmada',
    checkIn: today,
    checkOut: addDays(today, 2),
    guests: 2,
    nights: 2,
    total: 200000,
    cancellationFee: 0,
    cancelledAt: null,
    checkedInAt: null,
    checkedOutAt: null,
    createdAt: '2027-01-01T00:00:00Z',
    room: { id: 'r1', number: '101', type: 'Doble' },
    guest: { id: 'g1', fullName: 'Ana Pérez', email: 'ana@correo.co' },
    ...overrides,
  };
}

const staying = reservation({
  id: 'res2',
  code: 'BAH-XYZ789',
  status: 'En curso',
  checkIn: addDays(today, -2),
  checkOut: today,
  checkedInAt: '2027-01-01T20:00:00Z',
  room: { id: 'r3', number: '303', type: 'Suite' },
  guest: { id: 'g2', fullName: '', email: 'luis@correo.co' },
});
const upcoming = reservation({ id: 'res3', code: 'BAH-FUT222', checkIn: addDays(today, 3) });

describe('Reception', () => {
  let fixture: ComponentFixture<Reception>;
  let http: HttpTestingController;
  const url = `${API_URL}/reservations`;

  async function setup(confirmed = [reservation(), upcoming], inCourse = [staying]) {
    await TestBed.configureTestingModule({
      imports: [Reception],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Reception);
    fixture.detectChanges();
    flushLists(confirmed, inCourse);
    await render();
  }

  function flushLists(confirmed: Reservation[], inCourse: Reservation[]) {
    http.expectOne(`${url}?status=Confirmada`).flush(confirmed);
    http.expectOne(`${url}?status=En%20curso`).flush(inCourse);
  }

  async function render() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;
  const byLabel = (label: string) =>
    root().querySelector(`[aria-label="${label}"]`) as HTMLButtonElement | null;
  const field = (name: string) =>
    root().querySelector(`[formControlName="${name}"]`) as HTMLInputElement | HTMLSelectElement;
  const set = (name: string, value: string) => {
    const el = field(name);
    el.value = value;
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input'));
  };

  it('separa llegadas, huéspedes alojados y próximas llegadas', async () => {
    await setup();
    expect(byLabel('Hacer check-in de BAH-ABC234')).not.toBeNull();
    expect(byLabel('Hacer check-in de BAH-FUT222')).toBeNull();
    expect(byLabel('Hacer check-out de BAH-XYZ789')).not.toBeNull();
    expect(root().textContent).toContain('Sale hoy');
    expect(root().textContent).toContain('luis@correo.co');
    expect(root().textContent).toContain('Próximas llegadas');
  });

  it('avisa cuando no hay llegadas ni huéspedes', async () => {
    await setup([], []);
    expect(root().textContent).toContain('No hay llegadas pendientes');
    expect(root().textContent).toContain('No hay huéspedes alojados');
    expect(root().textContent).not.toContain('Próximas llegadas');
  });

  it('hace check-in y recarga las listas', async () => {
    await setup();
    byLabel('Hacer check-in de BAH-ABC234')?.click();
    http
      .expectOne({ method: 'PATCH', url: `${url}/res1/check-in` })
      .flush(reservation({ status: 'En curso' }));
    flushLists([upcoming], [staying, reservation({ status: 'En curso' })]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain(
      'quedó alojado en la habitación 101',
    );
  });

  it('muestra el error del backend', async () => {
    await setup();
    byLabel('Hacer check-in de BAH-ABC234')?.click();
    http
      .expectOne(`${url}/res1/check-in`)
      .flush(
        { message: 'La habitación 101 está en mantenimiento' },
        { status: 409, statusText: 'Conflict' },
      );
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('mantenimiento');
  });

  it('pide confirmación antes del check-out', async () => {
    await setup();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    byLabel('Hacer check-out de BAH-XYZ789')?.click();
    http.expectNone(`${url}/res2/check-out`);

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    byLabel('Hacer check-out de BAH-XYZ789')?.click();
    http
      .expectOne({ method: 'PATCH', url: `${url}/res2/check-out` })
      .flush({ ...staying, status: 'Finalizada' });
    flushLists([reservation(), upcoming], []);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('quedó en limpieza');

    // Tras la salida queda a mano la descarga de la cuenta.
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:cuenta');
    URL.revokeObjectURL = vi.fn();
    byLabel('Descargar cuenta de BAH-XYZ789 en PDF')?.click();
    http
      .expectOne(`${url}/res2/account/pdf`)
      .flush(new Blob(['%PDF-1.3'], { type: 'application/pdf' }));
    await render();
    expect(click).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:cuenta');
    expect(root().querySelector('[role="status"]')?.textContent).toContain(
      'Cuenta de BAH-XYZ789 descargada',
    );
  });

  it('muestra el error si no se puede generar la cuenta', async () => {
    await setup();
    byLabel('Ver cuenta de BAH-XYZ789 en PDF')?.click();
    http
      .expectOne(`${url}/res2/account/pdf`)
      .flush(new Blob(['x']), { status: 500, statusText: 'Server Error' });
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo generar la cuenta',
    );
  });

  it('cambia de habitación a un huésped alojado', async () => {
    await setup();
    byLabel('Cambiar habitación de BAH-XYZ789')?.click();
    await render();
    expect(root().textContent).toContain('Buscando habitaciones');
    http
      .expectOne(`${url}/res2/room-options`)
      .flush([{ id: 'r4', number: '404', type: 'Suite', capacity: 4, rate: 380000 }]);
    await render();

    root().querySelector<HTMLButtonElement>('form.editor button[type="submit"]')?.click();
    await render();
    expect(root().textContent).toContain('Elige la habitación');

    set('roomId', 'r4');
    set('reason', ' Ruido ');
    root().querySelector<HTMLButtonElement>('form.editor button[type="submit"]')?.click();
    const req = http.expectOne({ method: 'PATCH', url: `${url}/res2/change-room` });
    expect(req.request.body).toEqual({ roomId: 'r4', reason: 'Ruido' });
    req.flush({ ...staying, room: { id: 'r4', number: '404', type: 'Suite' } });
    flushLists([reservation(), upcoming], [staying]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain(
      'pasó de la habitación 303 a la 404',
    );
    expect(root().querySelector('form.editor')).toBeNull();
  });

  it('avisa si no hay habitaciones para cambiar y permite cerrar', async () => {
    await setup();
    byLabel('Cambiar habitación de BAH-ABC234')?.click();
    http.expectOne(`${url}/res1/room-options`).flush([]);
    await render();
    expect(root().textContent).toContain('No hay habitaciones libres');
    [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cerrar')?.click();
    await render();
    expect(root().querySelector('form.editor')).toBeNull();
  });

  it('muestra el error si no se pueden cargar las opciones', async () => {
    await setup();
    byLabel('Cambiar habitación de BAH-ABC234')?.click();
    http
      .expectOne(`${url}/res1/room-options`)
      .flush({ message: 'No se puede cambiar' }, { status: 409, statusText: 'Conflict' });
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('No se puede cambiar');
    expect(root().querySelector('form.editor')).toBeNull();
  });
});
