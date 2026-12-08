import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { splitList } from './inventory.models';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InventoryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista, crea, edita y elimina tipos de habitación', () => {
    service.listTypes().subscribe();
    http.expectOne({ method: 'GET', url: `${API_URL}/room-types` }).flush([]);

    const data = { name: 'Suite', capacity: 2, rate: 500000, amenities: [], imageUrls: [] };
    service.createType(data).subscribe();
    const create = http.expectOne({ method: 'POST', url: `${API_URL}/room-types` });
    expect(create.request.body).toEqual(data);
    create.flush({ id: 't1', ...data });

    service.updateType('t1', { rate: 550000 }).subscribe();
    const update = http.expectOne({ method: 'PATCH', url: `${API_URL}/room-types/t1` });
    expect(update.request.body).toEqual({ rate: 550000 });
    update.flush({});

    service.removeType('t1').subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/room-types/t1` }).flush(null);
  });

  it('lista habitaciones con y sin filtros', () => {
    service.listRooms().subscribe();
    http.expectOne(`${API_URL}/rooms`).flush([]);

    service.listRooms({ status: 'En mantenimiento', roomTypeId: 't1' }).subscribe();
    const req = http.expectOne((r) => r.url === `${API_URL}/rooms`);
    expect(req.request.params.get('status')).toBe('En mantenimiento');
    expect(req.request.params.get('roomTypeId')).toBe('t1');
    req.flush([]);
  });

  it('crea, cambia el estado y elimina habitaciones', () => {
    const data = { number: '501', roomTypeId: 't1', status: 'Disponible' as const };
    service.createRoom(data).subscribe();
    const create = http.expectOne({ method: 'POST', url: `${API_URL}/rooms` });
    expect(create.request.body).toEqual(data);
    create.flush({ id: 'r1', ...data });

    service.updateRoom('r1', { status: 'En limpieza' }).subscribe();
    const update = http.expectOne({ method: 'PATCH', url: `${API_URL}/rooms/r1` });
    expect(update.request.body).toEqual({ status: 'En limpieza' });
    update.flush({});

    service.removeRoom('r1').subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/rooms/r1` }).flush(null);
  });
});

describe('splitList', () => {
  it('separa por comas y descarta vacíos', () => {
    expect(splitList(' Wi-Fi, TV,  , Minibar ')).toEqual(['Wi-Fi', 'TV', 'Minibar']);
  });

  it('acepta otro separador', () => {
    expect(splitList('https://a.co/1.jpg\n\nhttps://a.co/2.jpg ', /\s+/)).toEqual([
      'https://a.co/1.jpg',
      'https://a.co/2.jpg',
    ]);
  });
});
