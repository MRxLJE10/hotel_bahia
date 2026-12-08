import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { canCancel } from './reservation.models';
import { ReservationsService } from './reservations.service';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let http: HttpTestingController;
  const url = `${API_URL}/reservations`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReservationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea una reserva', () => {
    const data = { roomId: 'r1', checkIn: '2027-02-01', checkOut: '2027-02-03', guests: 2 };
    service.create(data).subscribe();
    const req = http.expectOne(url);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(data);
    req.flush({});
  });

  it('lista con y sin filtro de estado', () => {
    service.list().subscribe();
    expect(http.expectOne(url).request.params.keys()).toEqual([]);
    service.list('Pendiente').subscribe();
    expect(http.expectOne((r) => r.url === url).request.params.get('status')).toBe('Pendiente');
  });

  it('confirma, cancela y busca por código', () => {
    service.confirm('id1').subscribe();
    expect(http.expectOne(`${url}/id1/confirm`).request.method).toBe('PATCH');
    service.cancel('id1').subscribe();
    expect(http.expectOne(`${url}/id1/cancel`).request.method).toBe('PATCH');
    service.findByCode(' BAH-ABC234 ').subscribe();
    http.expectOne(`${url}/code/BAH-ABC234`);
  });

  it('solo se cancela antes del check-in', () => {
    expect(canCancel('Pendiente')).toBe(true);
    expect(canCancel('Confirmada')).toBe(true);
    expect(canCancel('En curso')).toBe(false);
    expect(canCancel('Cancelada')).toBe(false);
  });
});
