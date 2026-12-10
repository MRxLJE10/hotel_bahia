import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { Role } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { Room } from '../inventory/inventory.models';
import { Reservation } from '../reservations/reservation.models';
import { authResponse } from '../testing';
import { RoomStock, StockAlert, SupplyItem } from './supplies.models';
import { Supplies } from './supplies';

const agua: SupplyItem = {
  id: 'i1',
  name: 'Agua 600 ml',
  category: 'Minibar',
  unitPrice: 6000,
  minStock: 2,
};
const toallas: SupplyItem = {
  id: 'i2',
  name: 'Toallas',
  category: 'Lencería',
  unitPrice: 0,
  minStock: 2,
};
const room: Room = { id: 'r1', number: '101', roomTypeId: 't1', status: 'Ocupada' };
const alert: StockAlert = {
  room: { id: 'r1', number: '101' },
  item: { id: 'i2', name: 'Toallas', category: 'Lencería' },
  quantity: 1,
  minStock: 2,
};

function reservation(status: Reservation['status'] = 'En curso'): Reservation {
  return {
    id: 'res1',
    code: 'BAH-ABC234',
    status,
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 1,
    nights: 2,
    total: 200000,
    cancellationFee: 0,
    cancelledAt: null,
    createdAt: '2027-01-01T00:00:00Z',
    room: { id: 'r1', number: '101', type: 'Doble' },
    guest: { id: 'g1', fullName: 'Ana Pérez', email: 'ana@correo.co' },
  };
}

describe('Supplies', () => {
  let fixture: ComponentFixture<Supplies>;
  let http: HttpTestingController;
  const url = `${API_URL}/supplies`;

  async function setup(role: Role, alerts: StockAlert[] = [alert]) {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Supplies],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse(role));
    fixture = TestBed.createComponent(Supplies);
    fixture.detectChanges();
    http.expectOne(url).flush([agua, toallas]);
    http.expectOne(`${url}/alerts`).flush(alerts);
    http.expectOne(`${API_URL}/rooms`).flush([room]);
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
  const field = (name: string) =>
    root().querySelector(`[formControlName="${name}"]`) as HTMLInputElement | HTMLSelectElement;
  const type = (name: string, value: string) => {
    const el = field(name);
    el.value = value;
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input'));
  };
  const stock = (quantity: number, low: boolean): RoomStock[] => [
    { item: agua, quantity, low },
    { item: toallas, quantity: 1, low: true },
  ];

  it('muestra las alertas de existencias bajas', async () => {
    await setup('Recepcionista');
    expect(root().textContent).toContain('Existencias bajas');
    expect(root().textContent).toContain('Toallas');
    expect(root().querySelector('[aria-label="Reponer la habitación 101"]')).not.toBeNull();
  });

  it('avisa cuando no hay alertas', async () => {
    await setup('Recepcionista', []);
    expect(root().textContent).toContain('por encima del mínimo');
  });

  it('recepción no ve la gestión de ítems', async () => {
    await setup('Recepcionista');
    expect(root().textContent).not.toContain('Ítems de dotación');
  });

  it('muestra y repone las existencias de una habitación', async () => {
    await setup('Recepcionista');
    (root().querySelector('[aria-label="Reponer la habitación 101"]') as HTMLButtonElement).click();
    http.expectOne(`${url}/rooms/r1`).flush(stock(3, false));
    await render();
    expect(root().textContent).toContain('Agua 600 ml');

    const input = root().querySelector(
      '[aria-label="Nueva existencia de Toallas"]',
    ) as HTMLInputElement;
    input.value = '5';
    (
      root().querySelector('[aria-label="Guardar existencia de Toallas"]') as HTMLButtonElement
    ).click();
    const put = http.expectOne({ method: 'PUT', url: `${url}/rooms/r1/i2` });
    expect(put.request.body).toEqual({ quantity: 5 });
    put.flush({ item: toallas, quantity: 5, low: false });
    http.expectOne(`${url}/rooms/r1`).flush(stock(3, false));
    http.expectOne(`${url}/alerts`).flush([]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('Toallas: 5');
  });

  it('no envía cantidades inválidas', async () => {
    await setup('Recepcionista');
    (root().querySelector('[aria-label="Reponer la habitación 101"]') as HTMLButtonElement).click();
    http.expectOne(`${url}/rooms/r1`).flush(stock(3, false));
    await render();
    const input = root().querySelector(
      '[aria-label="Nueva existencia de Toallas"]',
    ) as HTMLInputElement;
    input.value = '-3';
    (
      root().querySelector('[aria-label="Guardar existencia de Toallas"]') as HTMLButtonElement
    ).click();
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('entre 0 y 999');
  });

  it('busca la reserva y carga un consumo del minibar', async () => {
    await setup('Recepcionista');
    type('code', 'bah-abc234');
    button('Buscar')?.click();
    http.expectOne(`${API_URL}/reservations/code/bah-abc234`).flush(reservation());
    http.expectOne(`${API_URL}/reservations/res1/consumptions`).flush({
      reservationId: 'res1',
      items: [],
      total: 0,
    });
    await render();
    expect(root().textContent).toContain('Ana Pérez');
    expect(root().textContent).toContain('no tiene consumos');

    type('itemId', 'i1');
    type('quantity', '2');
    button('Cargar consumo')?.click();
    const post = http.expectOne({
      method: 'POST',
      url: `${API_URL}/reservations/res1/consumptions`,
    });
    expect(post.request.body).toEqual({ itemId: 'i1', quantity: 2 });
    post.flush({
      consumption: {
        id: 'c1',
        item: { id: 'i1', name: 'Agua 600 ml' },
        quantity: 2,
        unitPrice: 6000,
        total: 12000,
        createdAt: '2027-02-10T20:00:00Z',
      },
      remaining: 1,
      lowStock: true,
    });
    http.expectOne(`${API_URL}/reservations/res1/consumptions`).flush({
      reservationId: 'res1',
      items: [
        {
          id: 'c1',
          item: { id: 'i1', name: 'Agua 600 ml' },
          quantity: 2,
          unitPrice: 6000,
          total: 12000,
          createdAt: '2027-02-10T20:00:00Z',
        },
      ],
      total: 12000,
    });
    http.expectOne(`${url}/alerts`).flush([alert]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('hay que reponer');
    expect(root().textContent).toContain('Total consumos');
  });

  it('no deja cargar consumos si la reserva no está En curso', async () => {
    await setup('Recepcionista');
    type('code', 'BAH-ABC234');
    button('Buscar')?.click();
    http.expectOne(`${API_URL}/reservations/code/BAH-ABC234`).flush(reservation('Confirmada'));
    http.expectOne(`${API_URL}/reservations/res1/consumptions`).flush({
      reservationId: 'res1',
      items: [],
      total: 0,
    });
    await render();
    expect(button('Cargar consumo')).toBeUndefined();
    expect(root().textContent).toContain('Esta reserva está Confirmada');
  });

  it('muestra el error si la reserva no existe', async () => {
    await setup('Recepcionista');
    type('code', 'BAH-NOPE22');
    button('Buscar')?.click();
    http
      .expectOne(`${API_URL}/reservations/code/BAH-NOPE22`)
      .flush({ message: 'Reserva no encontrada' }, { status: 404, statusText: 'Not Found' });
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('Reserva no encontrada');
  });

  it('el administrador crea ítems', async () => {
    await setup('Administrador');
    expect(root().textContent).toContain('Ítems de dotación');
    type('name', ' Jugo ');
    type('unitPrice', '5000');
    type('minStock', '2');
    button('Crear ítem')?.click();
    const create = http.expectOne({ method: 'POST', url });
    expect(create.request.body).toEqual({
      name: 'Jugo',
      category: 'Minibar',
      unitPrice: 5000,
      minStock: 2,
    });
    create.flush({ id: 'i9', name: 'Jugo' });
    http.expectOne(url).flush([agua, toallas]);
    http.expectOne(`${url}/alerts`).flush([]);
    await render();
    expect(root().querySelector('[role="status"]')?.textContent).toContain('Ítem Jugo creado');
  });
});
