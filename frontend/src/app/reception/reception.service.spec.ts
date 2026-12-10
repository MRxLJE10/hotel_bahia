import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { Reservation } from '../reservations/reservation.models';
import { isArrivalDue, isDepartureDue } from './reception.models';
import { ReceptionService } from './reception.service';

describe('ReceptionService', () => {
  let service: ReceptionService;
  let http: HttpTestingController;
  const url = `${API_URL}/reservations`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReceptionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('hace check-in y check-out', () => {
    service.checkIn('res1').subscribe();
    http.expectOne({ method: 'PATCH', url: `${url}/res1/check-in` }).flush({});
    service.checkOut('res1').subscribe();
    http.expectOne({ method: 'PATCH', url: `${url}/res1/check-out` }).flush({});
  });

  it('consulta opciones, cambia de habitación y lista el historial', () => {
    service.roomOptions('res1').subscribe();
    http.expectOne(`${url}/res1/room-options`).flush([]);

    service.changeRoom('res1', 'r2', 'Ruido').subscribe();
    const withReason = http.expectOne({ method: 'PATCH', url: `${url}/res1/change-room` });
    expect(withReason.request.body).toEqual({ roomId: 'r2', reason: 'Ruido' });
    withReason.flush({});

    service.changeRoom('res1', 'r3').subscribe();
    const noReason = http.expectOne({ method: 'PATCH', url: `${url}/res1/change-room` });
    expect(noReason.request.body).toEqual({ roomId: 'r3' });
    noReason.flush({});

    service.roomChanges('res1').subscribe();
    http.expectOne(`${url}/res1/room-changes`).flush([]);
  });

  it('descarga la cuenta en PDF como archivo', () => {
    let size = 0;
    service.accountPdf('res1').subscribe((blob) => (size = blob.size));
    const req = http.expectOne(`${url}/res1/account/pdf`);
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['%PDF-1.3'], { type: 'application/pdf' }));
    expect(size).toBe(8);
  });
});

describe('reglas de recepción', () => {
  const stay = { checkIn: '2027-02-10', checkOut: '2027-02-12' } as Reservation;

  it('la llegada se atiende desde el día de entrada hasta antes de la salida', () => {
    expect(isArrivalDue(stay, '2027-02-09')).toBe(false);
    expect(isArrivalDue(stay, '2027-02-10')).toBe(true);
    expect(isArrivalDue(stay, '2027-02-12')).toBe(false);
  });

  it('marca la salida del día', () => {
    expect(isDepartureDue(stay, '2027-02-11')).toBe(false);
    expect(isDepartureDue(stay, '2027-02-12')).toBe(true);
  });
});
