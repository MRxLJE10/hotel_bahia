import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { SeasonsService } from './seasons.service';

describe('SeasonsService', () => {
  let service: SeasonsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SeasonsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista las temporadas', () => {
    service.list().subscribe();
    http.expectOne(`${API_URL}/seasons`).flush([]);
  });

  it('crea, edita y elimina una temporada', () => {
    const data = {
      name: 'Julio',
      startDate: '2027-07-01',
      endDate: '2027-07-10',
      surchargePercent: 20,
    };
    service.create(data).subscribe();
    http.expectOne({ method: 'POST', url: `${API_URL}/seasons` }).flush({});

    service.update('s1', { surchargePercent: 25 }).subscribe();
    http.expectOne({ method: 'PATCH', url: `${API_URL}/seasons/s1` }).flush({});

    service.remove('s1').subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/seasons/s1` }).flush(null);
  });
});
