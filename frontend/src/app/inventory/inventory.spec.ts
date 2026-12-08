import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { Role } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { authResponse } from '../testing';
import { Inventory } from './inventory';
import { Room, RoomType } from './inventory.models';

const doble: RoomType = {
  id: 't1',
  name: 'Doble',
  capacity: 2,
  rate: 220000,
  amenities: ['Wi-Fi', 'TV'],
  imageUrls: [],
};

function room(overrides: Partial<Room> = {}): Room {
  return {
    id: 'r1',
    number: '201',
    roomTypeId: 't1',
    roomType: doble,
    status: 'Disponible',
    ...overrides,
  };
}

describe('Inventory', () => {
  let fixture: ComponentFixture<Inventory>;
  let http: HttpTestingController;
  const typesUrl = `${API_URL}/room-types`;
  const roomsUrl = `${API_URL}/rooms`;

  async function setup(role: Role, rooms: Room[] = [room()]) {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Inventory],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.co', 'x').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush(authResponse(role));
    fixture = TestBed.createComponent(Inventory);
    fixture.detectChanges();
    http.expectOne(typesUrl).flush([doble]);
    http.expectOne(roomsUrl).flush(rooms);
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
  const input = (name: string) =>
    root().querySelector(`[formControlName="${name}"]`) as HTMLInputElement | HTMLSelectElement;
  const type = (name: string, value: string) => {
    const el = input(name);
    el.value = value;
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input'));
  };

  it('recepción ve tipos y habitaciones sin poder cambiarlos', async () => {
    await setup('Recepcionista');
    expect(root().textContent).toContain('Doble');
    expect(root().textContent).toContain('201');
    expect(root().textContent).toContain('Solo el administrador puede hacer cambios');
    expect(root().querySelector('form')).toBeNull();
    expect(button('Eliminar')).toBeUndefined();
  });

  it('el administrador crea un tipo de habitación', async () => {
    await setup('Administrador');
    type('name', ' Suite ');
    type('capacity', '3');
    type('rate', '480000');
    type('amenities', 'Jacuzzi, Wi-Fi');
    type('imageUrls', 'https://img.co/suite.jpg');
    button('Crear tipo')!.click();

    const req = http.expectOne({ method: 'POST', url: typesUrl });
    expect(req.request.body).toEqual({
      name: 'Suite',
      capacity: 3,
      rate: 480000,
      amenities: ['Jacuzzi', 'Wi-Fi'],
      imageUrls: ['https://img.co/suite.jpg'],
    });
    req.flush({ id: 't2' });
    http.expectOne(typesUrl).flush([doble]);
    http.expectOne(roomsUrl).flush([room()]);
    await render();
    expect(root().textContent).toContain('Tipo Suite creado.');
  });

  it('no envía un tipo sin nombre', async () => {
    await setup('Administrador');
    button('Crear tipo')!.click();
    await render();
    expect(root().textContent).toContain('Escribe el nombre.');
  });

  it('edita un tipo existente', async () => {
    await setup('Administrador');
    button('Editar')!.click();
    await render();
    expect((input('name') as HTMLInputElement).value).toBe('Doble');
    type('rate', '250000');
    button('Guardar cambios')!.click();

    const req = http.expectOne({ method: 'PATCH', url: `${typesUrl}/t1` });
    expect(req.request.body.rate).toBe(250000);
    expect(req.request.body.amenities).toEqual(['Wi-Fi', 'TV']);
    req.flush(doble);
    http.expectOne(typesUrl).flush([doble]);
    http.expectOne(roomsUrl).flush([room()]);
    await render();
    expect(root().textContent).toContain('Tipo Doble actualizado.');
    expect(button('Crear tipo')).toBeDefined();
  });

  it('muestra el error del backend al eliminar un tipo con habitaciones', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await setup('Administrador', []);
    button('Eliminar')!.click();
    http
      .expectOne({ method: 'DELETE', url: `${typesUrl}/t1` })
      .flush(
        { message: 'No se puede eliminar: el tipo tiene habitaciones' },
        { status: 409, statusText: 'Conflict' },
      );
    await render();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain(
      'el tipo tiene habitaciones',
    );
  });

  it('el administrador crea una habitación', async () => {
    await setup('Administrador');
    type('number', '501');
    type('roomTypeId', 't1');
    button('Crear habitación')!.click();

    const req = http.expectOne({ method: 'POST', url: roomsUrl });
    expect(req.request.body).toEqual({ number: '501', roomTypeId: 't1', status: 'Disponible' });
    req.flush(room({ id: 'r2', number: '501' }));
    http.expectOne(roomsUrl).flush([room(), room({ id: 'r2', number: '501' })]);
    await render();
    expect(root().textContent).toContain('Habitación 501 creada.');
  });

  it('pone una habitación en mantenimiento', async () => {
    await setup('Administrador');
    const select = root().querySelector(
      '[aria-label="Estado de la habitación 201"]',
    ) as HTMLSelectElement;
    select.value = 'En mantenimiento';
    select.dispatchEvent(new Event('change'));

    const req = http.expectOne({ method: 'PATCH', url: `${roomsUrl}/r1` });
    expect(req.request.body).toEqual({ status: 'En mantenimiento' });
    req.flush(room({ status: 'En mantenimiento' }));
    http.expectOne(roomsUrl).flush([room({ status: 'En mantenimiento' })]);
    await render();
    expect(root().textContent).toContain('Habitación 201: En mantenimiento.');
  });

  it('si el cambio de estado falla, el selector vuelve al estado guardado', async () => {
    await setup('Administrador');
    const select = root().querySelector(
      '[aria-label="Estado de la habitación 201"]',
    ) as HTMLSelectElement;
    select.value = 'Ocupada';
    select.dispatchEvent(new Event('change'));
    http
      .expectOne({ method: 'PATCH', url: `${roomsUrl}/r1` })
      .flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    await render();
    expect(select.value).toBe('Disponible');
    expect(root().textContent).toContain('Sin permiso');
  });

  it('filtra las habitaciones por estado y tipo', async () => {
    await setup('Recepcionista');
    const [status, kind] = [...root().querySelectorAll('.filters select')] as HTMLSelectElement[];
    status.value = 'En limpieza';
    status.dispatchEvent(new Event('change'));
    const byStatus = http.expectOne((r) => r.url === roomsUrl);
    expect(byStatus.request.params.get('status')).toBe('En limpieza');
    byStatus.flush([]);

    kind.value = 't1';
    kind.dispatchEvent(new Event('change'));
    const byType = http.expectOne((r) => r.url === roomsUrl);
    expect(byType.request.params.get('roomTypeId')).toBe('t1');
    byType.flush([]);
    await render();
    expect(root().textContent).toContain('No hay habitaciones con esos filtros.');
  });

  it('elimina una habitación tras confirmar', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await setup('Administrador');
    const buttons = [...root().querySelectorAll('button')].filter(
      (b) => b.textContent?.trim() === 'Eliminar',
    );
    buttons[1].click();
    http.expectOne({ method: 'DELETE', url: `${roomsUrl}/r1` }).flush(null);
    http.expectOne(roomsUrl).flush([]);
    await render();
    expect(root().textContent).toContain('Habitación 201 eliminada.');
  });
});
