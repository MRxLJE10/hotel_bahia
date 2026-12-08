import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { FreeRooms } from '../availability/availability.models';
import { AuthService } from '../auth/auth.service';
import { authResponse } from '../testing';
import { Book } from './book';

const doble = { id: 't2', name: 'Doble', capacity: 2, rate: 220000 };
const found: FreeRooms = {
  checkIn: '2027-02-01',
  checkOut: '2027-02-03',
  nights: 2,
  rooms: [
    { id: 'r1', number: '201', status: 'Disponible', roomType: doble },
    { id: 'r2', number: '202', status: 'Disponible', roomType: doble },
  ],
};

describe('Book', () => {
  let fixture: ComponentFixture<Book>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Book],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Book);
    fixture.detectChanges();
    http.expectOne(`${API_URL}/catalog`).flush([{ name: 'Sencilla' }, { name: 'Doble' }]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  async function render() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function searchAndFlush(result: FreeRooms) {
    (root().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectOne((r) => r.url === `${API_URL}/availability`).flush(result);
    await render();
  }

  function roomButton(number: string) {
    return root().querySelector(
      `[aria-label="Reservar la habitación ${number}"]`,
    ) as HTMLButtonElement;
  }

  it('llena los tipos desde el catálogo', () => {
    expect(root().querySelectorAll('select option').length).toBe(3);
  });

  it('muestra las habitaciones libres agrupadas por tipo', async () => {
    await searchAndFlush(found);
    expect(root().querySelectorAll('.room-type').length).toBe(1);
    expect(root().querySelectorAll('.rooms li').length).toBe(2);
    expect(root().textContent).toContain('2 habitaciones libres');
  });

  it('avisa si no hay habitaciones', async () => {
    await searchAndFlush({ ...found, rooms: [] });
    expect(root().textContent).toContain('No hay habitaciones libres');
  });

  it('sin sesión pide ingresar antes de reservar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await searchAndFlush(found);
    roomButton('201').click();
    expect(navigate).toHaveBeenCalledWith(['/ingresar'], { queryParams: { volver: '/reservar' } });
  });

  it('con sesión crea la reserva y muestra el código', async () => {
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse());
    await searchAndFlush(found);
    roomButton('201').click();
    const req = http.expectOne(`${API_URL}/reservations`);
    expect(req.request.body).toMatchObject({ roomId: 'r1', guests: 1 });
    req.flush({
      code: 'BAH-ABC234',
      room: { number: '201' },
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      nights: 2,
      total: 440000,
    });
    await render();
    expect(root().textContent).toContain('BAH-ABC234');
  });

  it('si otra persona la tomó, muestra el error y actualiza la lista', async () => {
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse());
    await searchAndFlush(found);
    roomButton('201').click();
    http
      .expectOne(`${API_URL}/reservations`)
      .flush(
        { message: 'La habitación 201 ya está reservada en esas fechas' },
        { status: 409, statusText: 'Conflict' },
      );
    http
      .expectOne((r) => r.url === `${API_URL}/availability`)
      .flush({ ...found, rooms: [found.rooms[1]] });
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('ya está reservada');
    expect(root().querySelectorAll('.rooms li').length).toBe(1);
  });
});
