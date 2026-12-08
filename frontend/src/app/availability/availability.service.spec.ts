import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { AvailabilityService } from './availability.service';

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AvailabilityService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envía solo los filtros con valor', () => {
    service
      .freeRooms({ checkIn: '2027-02-01', checkOut: '2027-02-03', guests: 2, type: undefined })
      .subscribe();
    const req = http.expectOne((r) => r.url === `${API_URL}/availability`);
    expect(req.request.params.keys().sort()).toEqual(['checkIn', 'checkOut', 'guests']);
    req.flush({});
  });

  it('pide el calendario del mes', () => {
    service.calendar('2027-06').subscribe();
    const req = http.expectOne((r) => r.url === `${API_URL}/availability/calendar`);
    expect(req.request.params.get('month')).toBe('2027-06');
    req.flush({});
  });
});
