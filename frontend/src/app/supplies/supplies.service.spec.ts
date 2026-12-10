import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { SuppliesService } from './supplies.service';

describe('SuppliesService', () => {
  let service: SuppliesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SuppliesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista, crea y edita ítems de dotación', () => {
    service.listItems().subscribe();
    http.expectOne({ method: 'GET', url: `${API_URL}/supplies` }).flush([]);

    const data = { name: 'Jugo', category: 'Minibar' as const, unitPrice: 5000, minStock: 2 };
    service.createItem(data).subscribe();
    const create = http.expectOne({ method: 'POST', url: `${API_URL}/supplies` });
    expect(create.request.body).toEqual(data);
    create.flush({ id: 'i1', ...data });

    service.updateItem('i1', { unitPrice: 5500 }).subscribe();
    const update = http.expectOne({ method: 'PATCH', url: `${API_URL}/supplies/i1` });
    expect(update.request.body).toEqual({ unitPrice: 5500 });
    update.flush({});
  });

  it('consulta alertas y existencias, y repone', () => {
    service.alerts().subscribe();
    http.expectOne(`${API_URL}/supplies/alerts`).flush([]);

    service.roomStock('r1').subscribe();
    http.expectOne(`${API_URL}/supplies/rooms/r1`).flush([]);

    service.setStock('r1', 'i1', 4).subscribe();
    const put = http.expectOne({ method: 'PUT', url: `${API_URL}/supplies/rooms/r1/i1` });
    expect(put.request.body).toEqual({ quantity: 4 });
    put.flush({});
  });

  it('lista y registra consumos de una reserva', () => {
    service.consumptions('res1').subscribe();
    http.expectOne(`${API_URL}/reservations/res1/consumptions`).flush({ items: [], total: 0 });

    service.addConsumption('res1', 'i1', 2).subscribe();
    const post = http.expectOne({
      method: 'POST',
      url: `${API_URL}/reservations/res1/consumptions`,
    });
    expect(post.request.body).toEqual({ itemId: 'i1', quantity: 2 });
    post.flush({});
  });
});
