import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { PanelService } from './panel.service';

describe('PanelService', () => {
  let service: PanelService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PanelService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide la ocupación del mes indicado', () => {
    service.occupancy('2027-02').subscribe();
    const req = http.expectOne(`${API_URL}/dashboard/occupancy?month=2027-02`);
    expect(req.request.method).toBe('GET');
    req.flush({ month: '2027-02', days: [] });
  });

  it('pide los ingresos del año indicado', () => {
    service.revenue(2027).subscribe();
    http.expectOne(`${API_URL}/dashboard/revenue?year=2027`).flush({ year: 2027, months: [] });
  });

  it('pide las reservas por estado', () => {
    service.byStatus().subscribe();
    http.expectOne(`${API_URL}/dashboard/reservations-by-status`).flush([]);
  });
});
