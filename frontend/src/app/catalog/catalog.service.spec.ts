import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { CatalogItem } from './catalog.models';
import { CatalogService } from './catalog.service';

const item: CatalogItem = {
  id: '1',
  name: 'Sencilla',
  capacity: 1,
  rate: 150000,
  amenities: [],
  imageUrls: [],
  availableRooms: 5,
};

describe('CatalogService', () => {
  let service: CatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta el catálogo sin filtros', () => {
    let result: CatalogItem[] | undefined;
    service.search({}).subscribe((items) => (result = items));
    const req = http.expectOne(`${API_URL}/catalog`);
    expect(req.request.method).toBe('GET');
    req.flush([item]);
    expect(result).toEqual([item]);
  });

  it('envía solo los filtros que tienen valor', () => {
    service.search({ guests: 2, type: 'Doble', minPrice: undefined }).subscribe();
    const req = http.expectOne((r) => r.url === `${API_URL}/catalog`);
    expect(req.request.params.get('guests')).toBe('2');
    expect(req.request.params.get('type')).toBe('Doble');
    expect(req.request.params.has('minPrice')).toBe(false);
    req.flush([]);
  });
});